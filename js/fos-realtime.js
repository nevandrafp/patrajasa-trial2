/* =========================================================================
   REALTIME LOCATION MONITORING
   Team positions are snapped to & animated along real roads via OSRM.
   This remains a simulation (random destinations) — wire it up to your
   real device/GPS ping backend to replace randomPointInBbox().
   ========================================================================= */
const realtimeMap = L.map('realtimeMap').setView(OFFICE, 15);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(realtimeMap);
const team=[
  {id:1,name:'Andi Pratama',status:'On Field'},
  {id:2,name:'Bunga Sari',status:'On Field'},
  {id:3,name:'Citra Dewi',status:'Idle'},
];
const teamIcon=L.divIcon({className:'', html:'<div style="width:16px;height:16px;border-radius:50%;background:#16A34A;border:2px solid white;box-shadow:0 0 0 1px #16A34A"></div>', iconSize:[16,16]});
function randomPointInBbox(){
  return [BBOX.south + Math.random()*(BBOX.north-BBOX.south), BBOX.west + Math.random()*(BBOX.east-BBOX.west)];
}
async function snapToRoad(pt){
  try{
    const res=await fetch(`${OSRM}/nearest/v1/driving/${pt[1]},${pt[0]}`);
    const data=await res.json();
    const c=data.waypoints[0].location; // [lng,lat]
    return [c[1],c[0]];
  }catch(e){ return pt; }
}
async function routeBetween(a,b){
  const res=await fetch(`${OSRM}/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`);
  const data=await res.json();
  if(data.code!=='Ok') throw new Error('no route');
  return data.routes[0].geometry.coordinates.map(c=>[c[1],c[0]]);
}
async function agentLoop(m){
  let pos = await snapToRoad(randomPointInBbox());
  m.marker.setLatLng(pos);
  while(true){
    const dest = await snapToRoad(randomPointInBbox());
    let path;
    try{ path = await routeBetween(pos, dest); }catch(e){ path=[pos,dest]; }
    for(const step of path){
      m.marker.setLatLng(step);
      pos=step;
      await new Promise(r=>setTimeout(r, 700));
    }
    await new Promise(r=>setTimeout(r, 1500)); // pause at destination
  }
}
team.forEach(m=>{
  m.marker = L.marker(OFFICE,{icon:teamIcon}).addTo(realtimeMap).bindPopup(`<b>${m.name}</b><br/>${m.status}`);
  setTimeout(()=>agentLoop(m), Math.random()*1500);
});
function renderTeamList(){
  document.getElementById('teamList').innerHTML=team.map(m=>`
    <div class="flex items-center justify-between border border-[#EEF0F5] rounded-lg p-3">
      <div><div class="font-semibold text-[#101828]">${m.name}</div><div class="text-[11px] text-[#8A93A6]">Bergerak mengikuti ruas jalan (live)</div></div>
      <span class="pill" style="background:${m.status==='On Field'?'#DCFCE7':'#FEF9C3'};color:${m.status==='On Field'?'#15803D':'#A16207'}">${m.status}</span>
    </div>`).join('');
}
renderTeamList();
