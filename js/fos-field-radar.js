/* =========================================================================
   FIELD RADAR
   Data source priority:
     1) data/field-radar-database.csv  (your exported database — see data/README.md)
     2) manual entries added in-app, persisted in Supabase (shared database —
        see js/supabase-client.js) so every browser/device sees the same data
     3) OpenStreetMap Overpass API (only used if the CSV database is missing/empty)
     4) small built-in fallback list (last resort, so the demo never breaks)
   ========================================================================= */

let dbTargets=[];        // loaded from data/field-radar-database.csv
let manualTargets=[];    // loaded from Supabase (or localStorage fallback) in initTargets()
let targets=[];          // combined + rendered list

function rebuildTargets(){
  targets = [...dbTargets, ...manualTargets].map(t=>({...t, status:t.status||'belum'}));
}

/* ---------- CSV database loader ---------- */
function parseCsvRows(rows){
  let id=1;
  return rows
    .filter(r=>r.nama && r.lat && r.lng)
    .map(r=>({
      id:id++,
      type:(r.type||'umkm').trim().toLowerCase(),
      name:r.nama.trim(),
      lat:parseFloat(r.lat),
      lng:parseFloat(r.lng),
      alamat:r.alamat||'Alamat belum terdata',
      telp:r.telp ? String(r.telp).trim() : null,
      status:(r.status||'belum').trim().toLowerCase(),
    }));
}
async function loadCsvDatabase(){
  const res = await fetch('data/field-radar-database.csv');
  if(!res.ok) throw new Error('csv not found');
  const text = await res.text();
  const parsed = Papa.parse(text, { header:true, skipEmptyLines:true });
  const rows = parseCsvRows(parsed.data);
  if(rows.length===0) throw new Error('csv empty');
  return rows;
}

/* ---------- Overpass fallback (only used if CSV database unavailable) ---------- */
const balaiFallback=[
  {name:'Balai RW 05 Tanjung Duren Selatan', lat:-6.1712, lng:106.7899, alamat:'Jl. Tanjung Duren Selatan, Jakarta Barat', telp:null},
  {name:'Posyandu Melati Grogol Utara', lat:-6.1598, lng:106.7955, alamat:'Jl. Kyai Tapa, Grogol Utara, Jakarta Barat', telp:null},
  {name:'Balai RT 03/RW 02 Kebon Jeruk', lat:-6.1889, lng:106.7688, alamat:'Jl. Kebon Jeruk Raya, Jakarta Barat', telp:null},
  {name:'Posyandu Anggrek Tomang', lat:-6.1783, lng:106.7972, alamat:'Jl. Tomang Raya, Jakarta Barat', telp:null},
];
async function loadOverpassTargets(){
  const q = `[out:json][timeout:25];(
    node["amenity"="school"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
    node["shop"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
    node["amenity"~"^(cafe|restaurant|fast_food|marketplace)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
    node["amenity"~"^(community_centre|social_facility|townhall)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  );out body 120;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {method:'POST', body:q});
  if(!res.ok) throw new Error('overpass failed');
  const data = await res.json();
  const schools=[], umkm=[], balai=[];
  data.elements.forEach(el=>{
    if(!el.tags) return;
    const t=el.tags;
    const name = t.name || null;
    if(!name) return;
    const addrParts=[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' No.');
    const alamat = addrParts ? addrParts+', Jakarta Barat' : 'Alamat belum terdata di OpenStreetMap';
    const telp = t.phone || t['contact:phone'] || null;
    const item = {name, alamat, telp, lat:el.lat, lng:el.lon};
    if(t.amenity==='school') schools.push(item);
    else if(['community_centre','social_facility','townhall'].includes(t.amenity)) balai.push(item);
    else umkm.push(item);
  });
  let id=1;
  const build=(arr,type,limit)=>arr.slice(0,limit).map(x=>({id:id++, type, status:'belum', ...x}));
  const result=[
    ...build(schools,'sekolah',18),
    ...build(umkm,'umkm',35),
    ...build(balai,'balai',8),
    ...balaiFallback.map(x=>({id:id++, type:'balai', status:'belum', ...x})),
  ];
  if(result.length<5) throw new Error('too few results');
  return result;
}

async function initTargets(){
  const statusEl=document.getElementById('loadStatus');
  try{
    dbTargets = await loadCsvDatabase();
    statusEl.textContent = `(${dbTargets.length} lokasi dari database)`;
  }catch(e){
    try{
      dbTargets = await loadOverpassTargets();
      statusEl.textContent = `(database kosong — memuat ${dbTargets.length} lokasi sementara dari OpenStreetMap)`;
    }catch(e2){
      statusEl.textContent = '(database & OpenStreetMap tidak tersedia, menampilkan data cadangan)';
      dbTargets = [
        {id:1,type:'sekolah',name:'SDN Grogol Utara 01',alamat:'Jl. Kyai Tapa, Jakarta Barat',telp:null,lat:-6.1631,lng:106.7930,status:'belum'},
        {id:2,type:'umkm',name:'Warung Makan Sederhana',alamat:'Jl. Latumeten, Jakarta Barat',telp:'628111234501',lat:-6.1602,lng:106.7889,status:'proses'},
        {id:3,type:'umkm',name:'Toko Kelontong Barokah',alamat:'Jl. Tanjung Duren Raya, Jakarta Barat',telp:'628111234502',lat:-6.1723,lng:106.7912,status:'sudah'},
        ...balaiFallback.map((x,i)=>({id:4+i, type:'balai', status:'belum', ...x})),
      ];
    }
  }
  manualTargets = await FieldRadarDB.loadManual();
  rebuildTargets();
  renderRadarMarkers();
  renderNearby();
  populateDestSelect(); // defined in fos-route.js, called here since targets just loaded
  document.getElementById('smartRouteBtn').disabled=false;

  // Live sync: kalau ada rekan tim menambah lokasi dari perangkat lain,
  // peta ini otomatis ikut update tanpa perlu refresh manual.
  FieldRadarDB.subscribe(async ()=>{
    manualTargets = await FieldRadarDB.loadManual();
    rebuildTargets();
    renderRadarMarkers();
    renderNearby();
    populateDestSelect();
  });
}

/* ---------- Field Radar map ---------- */
const radarMap = L.map('radarMap').setView(OFFICE, 15);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(radarMap);
L.marker(OFFICE).addTo(radarMap).bindPopup('<b>Gedung Patrajasa</b><br/>Kantor Outbranch, Jakarta Barat');
const radiusCircle = L.circle(OFFICE,{radius:1000,color:'#F5941E',fillOpacity:0.08}).addTo(radarMap);
let targetMarkers={};
let gpsMarker=null;

function iconFor(type,status){
  const fill=typeMeta[type]?typeMeta[type].color:'#667085';
  const ring=statusMeta[status]?statusMeta[status].color:'#DC2626';
  return L.divIcon({
    className:'',
    html:`<div style="width:16px;height:16px;border-radius:50%;background:${fill};border:3px solid ${ring};box-shadow:0 0 0 1px rgba(0,0,0,0.15)"></div>`,
    iconSize:[16,16]
  });
}
function renderRadarMarkers(){
  Object.values(targetMarkers).forEach(m=>radarMap.removeLayer(m));
  targetMarkers={};
  const activeTypes=[...document.querySelectorAll('.typeFilter:checked')].map(c=>c.value);
  targets.filter(t=>activeTypes.includes(t.type)).forEach(t=>{
    const m=L.marker([t.lat,t.lng],{icon:iconFor(t.type,t.status)}).addTo(radarMap)
      .bindPopup(`<b>${t.name}</b><br/>${typeMeta[t.type]?typeMeta[t.type].label:t.type}<br/>Status: ${statusMeta[t.status]?statusMeta[t.status].label:t.status}<br/>Alamat: ${t.alamat}<br/>Telp: ${t.telp||'tidak tersedia'}`);
    targetMarkers[t.id]=m;
  });
}
document.querySelectorAll('.typeFilter').forEach(cb=>cb.addEventListener('change', ()=>{renderRadarMarkers(); renderNearby();}));

/* ---------- GPS "Ikuti Lokasi Saya" ---------- */
function currentOrigin(){
  return GeoService.isActive() && GeoService.getLast() ? GeoService.getLast() : OFFICE;
}
function updateGpsMarker(pos, err){
  const hint=document.getElementById('gpsHint');
  if(err){ hint.textContent = err; return; }
  if(!pos) return;
  if(!gpsMarker){
    gpsMarker = L.marker(pos,{icon:L.divIcon({className:'', html:'<div class="gps-dot"></div>', iconSize:[16,16]})}).addTo(radarMap).bindPopup('Posisi Anda (GPS)');
  }else{
    gpsMarker.setLatLng(pos);
  }
  radarMap.panTo(pos);
  radiusCircle.setLatLng(pos);
  document.getElementById('nearbyOrigin').textContent='basis: GPS Anda';
  renderNearby();
}
GeoService.subscribe(updateGpsMarker);
document.getElementById('gpsToggleBtn').addEventListener('click', function(){
  if(GeoService.isActive()){
    GeoService.stop();
    if(gpsMarker){ radarMap.removeLayer(gpsMarker); gpsMarker=null; }
    radiusCircle.setLatLng(OFFICE);
    document.getElementById('nearbyOrigin').textContent='basis: kantor';
    document.getElementById('gpsHint').textContent='Warna isi ikon = jenis lokasi, warna cincin luar = status kunjungan.';
    this.classList.remove('bg-[var(--navy)]','text-white');
    renderNearby();
  }else{
    GeoService.start();
    this.classList.add('bg-[var(--navy)]','text-white');
    document.getElementById('gpsHint').textContent='Mencari lokasi GPS perangkat...';
  }
});

/* ---------- Nearby target ---------- */
function renderNearby(){
  const radius=+document.getElementById('radiusSlider').value;
  const origin=currentOrigin();
  radiusCircle.setRadius(radius);
  const activeTypes=[...document.querySelectorAll('.typeFilter:checked')].map(c=>c.value);
  const nearby=targets.filter(t=>activeTypes.includes(t.type) && haversine(origin,[t.lat,t.lng])<=radius);
  const list=document.getElementById('nearbyList');
  if(targets.length===0){ list.innerHTML='<p class="text-xs text-[#98A2B3]">Memuat data...</p>'; return; }
  if(nearby.length===0){ list.innerHTML='<p class="text-xs text-[#98A2B3]">Tidak ada target dalam radius ini.</p>'; return; }
  list.innerHTML=nearby.map(t=>`
    <label class="flex items-start gap-2 border border-[#EEF0F5] rounded-lg p-2 ${t.telp?'':'opacity-50'}">
      <input type="checkbox" class="nearbyCheck mt-1" value="${t.id}" ${t.telp?'':'disabled'}>
      <span>
        <span class="font-semibold text-[#101828]">${t.name}</span>
        <span class="status-dot status-${t.status}"></span>
        <span class="block text-[11px] text-[#8A93A6]">${typeMeta[t.type]?typeMeta[t.type].label:t.type} · ${Math.round(haversine(origin,[t.lat,t.lng]))} m ${t.telp?'':'· nomor tidak tersedia'}</span>
      </span>
    </label>`).join('');
}
document.getElementById('radiusSlider').addEventListener('input', e=>{
  document.getElementById('radiusVal').textContent=e.target.value; renderNearby();
});

/* ---------- Manual add location ---------- */
document.getElementById('manualAddToggle').addEventListener('click', ()=>{
  document.getElementById('manualAddForm').classList.toggle('hidden');
});
document.getElementById('maUseGps').addEventListener('click', ()=>{
  const pos=GeoService.getLast();
  if(!pos){ alert('Aktifkan "Ikuti Lokasi Saya" pada peta terlebih dahulu agar GPS terbaca.'); return; }
  document.getElementById('maLat').value=pos[0].toFixed(6);
  document.getElementById('maLng').value=pos[1].toFixed(6);
});
document.getElementById('maSubmit').addEventListener('click', async ()=>{
  const nama=document.getElementById('maNama').value.trim();
  const lat=parseFloat(document.getElementById('maLat').value);
  const lng=parseFloat(document.getElementById('maLng').value);
  const alamat=document.getElementById('maAlamat').value.trim();
  if(!nama || isNaN(lat) || isNaN(lng) || !alamat){
    alert('Nama, koordinat (lat & lng), dan alamat wajib diisi.');
    return;
  }
  const btn=document.getElementById('maSubmit');
  btn.disabled=true; btn.textContent='Menyimpan...';
  const entryInput={
    type:document.getElementById('maType').value,
    name:nama, lat, lng, alamat,
    telp:document.getElementById('maTelp').value.trim()||null,
    status:document.getElementById('maStatus').value,
  };
  const saved = await FieldRadarDB.addManual(entryInput);
  btn.disabled=false; btn.textContent='Simpan Lokasi';
  if(!saved) return; // error sudah ditampilkan oleh FieldRadarDB.addManual
  manualTargets.push(saved);
  rebuildTargets();
  renderRadarMarkers();
  renderNearby();
  populateDestSelect();
  ['maNama','maLat','maLng','maAlamat','maTelp'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('manualAddForm').classList.add('hidden');
});

/* ---------- Quick Blast (nearby OR searchable across whole database) ---------- */
let blastMode='nearby';
document.querySelectorAll('[data-blast-mode]').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('[data-blast-mode]').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    blastMode=btn.dataset.blastMode;
    document.getElementById('blastSearch').classList.toggle('hidden', blastMode!=='all');
    document.getElementById('blastList').classList.toggle('hidden', blastMode!=='all');
    document.getElementById('blastList').classList.toggle('flex', blastMode==='all');
    document.getElementById('nearbyList').closest('.card').style.opacity = blastMode==='all' ? '0.4' : '1';
    if(blastMode==='all') renderBlastSearch();
  });
});
function renderBlastSearch(){
  const q=document.getElementById('blastSearch').value.trim().toLowerCase();
  const filtered = targets.filter(t=> !q || t.name.toLowerCase().includes(q) || (t.alamat||'').toLowerCase().includes(q));
  const list=document.getElementById('blastList');
  if(filtered.length===0){ list.innerHTML='<p class="text-xs text-[#98A2B3]">Tidak ditemukan.</p>'; return; }
  list.innerHTML=filtered.slice(0,60).map(t=>`
    <label class="flex items-start gap-2 border border-[#EEF0F5] rounded-lg p-2 ${t.telp?'':'opacity-50'}">
      <input type="checkbox" class="blastAllCheck mt-1" value="${t.id}" ${t.telp?'':'disabled'}>
      <span>
        <span class="font-semibold text-[#101828]">${t.name}</span>
        <span class="block text-[11px] text-[#8A93A6]">${typeMeta[t.type]?typeMeta[t.type].label:t.type} · ${t.alamat} ${t.telp?'':'· nomor tidak tersedia'}</span>
      </span>
    </label>`).join('');
}
document.getElementById('blastSearch').addEventListener('input', renderBlastSearch);
document.getElementById('quickBlastBtn').addEventListener('click', ()=>{
  const selector = blastMode==='all' ? '.blastAllCheck:checked' : '.nearbyCheck:checked';
  const ids=[...document.querySelectorAll(selector)].map(c=>c.value);
  if(ids.length===0){ alert('Pilih minimal satu target (dengan nomor telepon) terlebih dahulu.'); return; }
  const msg=document.getElementById('blastTemplate').value;
  ids.forEach(id=>{
    const t=targets.find(x=>String(x.id)===String(id));
    if(t && t.telp) window.open(`https://wa.me/${t.telp}?text=${encodeURIComponent(msg)}`,'_blank');
  });
});

document.getElementById('smartRouteBtn') && (document.getElementById('smartRouteBtn').disabled=true);
initTargets();
