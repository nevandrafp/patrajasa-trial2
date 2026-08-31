/* =========================================================================
   COMMON: icons, navigation, shared constants & GPS service
   Loaded first — every other js/*.js file relies on globals defined here.
   ========================================================================= */

/* ---------- icons ---------- */
lucide.createIcons();

/* ---------- navigation ---------- */
document.querySelectorAll('[data-page]').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('[data-page]').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    ['dashboard','fos','ods'].forEach(p=>{
      document.getElementById('page-'+p).classList.toggle('hidden', p!==btn.dataset.page);
    });
    if(btn.dataset.page==='fos'){
      setTimeout(()=>{
        radarMap.invalidateSize();
        realtimeMap.invalidateSize();
        routeMap.invalidateSize();
      },50);
    }
  });
});
document.getElementById('toggleSidebar').addEventListener('click', ()=>{
  const sb=document.getElementById('sidebar');
  sb.style.display = sb.style.display==='none' ? 'block' : 'none';
});
document.querySelectorAll('.subtab').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.subtab').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    ['radar','realtime','route'].forEach(s=>{
      document.getElementById('fos-'+s).classList.toggle('hidden', s!==btn.dataset.sub);
    });
    setTimeout(()=>{
      radarMap.invalidateSize();
      realtimeMap.invalidateSize();
      routeMap.invalidateSize();
    },50);
  });
});

/* ---------- shared constants ---------- */
const BBOX = { south:-6.195, west:106.72, north:-6.14, east:106.82 }; // Grogol Petamburan - Tanjung Duren - Kebon Jeruk
const OFFICE = [-6.1652, 106.7911]; // Gedung Patrajasa (kantor outbranch, Jakarta Barat) — fallback start point
const OSRM = 'https://router.project-osrm.org';
const typeMeta = {
  umkm:   { color:'#1D4ED8', label:'UMKM' },
  balai:  { color:'#7C3AED', label:'Balai RT/RW (Posyandu)' },
  sekolah:{ color:'#EA580C', label:'Sekolah' },
};
const statusMeta = {
  belum:  { color:'#DC2626', label:'Belum' },
  proses: { color:'#F5941E', label:'Proses' },
  sudah:  { color:'#16A34A', label:'Sudah' },
};

function haversine(a,b){
  const R=6371000, toRad=d=>d*Math.PI/180;
  const dLat=toRad(b[0]-a[0]), dLng=toRad(b[1]-a[1]);
  const s=Math.sin(dLat/2)**2 + Math.cos(toRad(a[0]))*Math.cos(toRad(b[0]))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.sqrt(s));
}

/* ---------- shared GPS service ----------
   Field Radar and Smart Route Optimization both need "follow the device's
   real GPS location". Rather than each module opening its own
   watchPosition, common.js owns a single watcher and modules subscribe. */
const GeoService = (()=>{
  let watchId=null;
  let lastPos=null; // [lat,lng]
  const listeners=new Set();

  function start(){
    if(watchId!==null) return;
    if(!navigator.geolocation){ notifyError('Perangkat/browser tidak mendukung geolocation.'); return; }
    watchId = navigator.geolocation.watchPosition(
      pos=>{
        lastPos=[pos.coords.latitude, pos.coords.longitude];
        listeners.forEach(fn=>fn(lastPos));
      },
      err=>{ notifyError('Tidak dapat mengakses lokasi GPS: '+err.message); },
      { enableHighAccuracy:true, maximumAge:5000, timeout:15000 }
    );
  }
  function stop(){
    if(watchId!==null){ navigator.geolocation.clearWatch(watchId); watchId=null; }
  }
  function notifyError(msg){
    listeners.forEach(fn=>fn(null, msg));
  }
  return {
    start, stop,
    isActive:()=>watchId!==null,
    getLast:()=>lastPos,
    subscribe:(fn)=>{ listeners.add(fn); return ()=>listeners.delete(fn); },
  };
})();
window.GeoService = GeoService;
