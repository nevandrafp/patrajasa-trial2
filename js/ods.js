/* =========================================================================
   OUTBRANCH DELIVERY SYSTEM (ODS) WIZARD
   ========================================================================= */

/* Replace with the real Livin by Mandiri Universal Link / App Link domain
   once available — this is what the generated QR encodes. A proper
   https:// Universal Link (Android App Links / iOS Universal Links)
   registered to the Livin app is what makes "scan → opens app directly"
   work; a bare custom scheme (livin://) only opens the app if the phone
   already has no browser intercepting the scan. */
const LIVIN_DEEPLINK_BASE = 'https://livin.bankmandiri.co.id/app/session/';

const DOC_TYPES=[
  {key:'ktp',  label:'KTP',            overlay:'assets/overlay/overlay_ktp.png'},
  {key:'kk',   label:'Kartu Keluarga', overlay:'assets/overlay/overlay_kk.png'},
  {key:'akta', label:'Akta Kelahiran', overlay:'assets/overlay/overlay_akta.png'},
];

let odsData={product:null, faceVerified:false, signature:null, docs:{}};
let camStreams={}; // per-doc camera streams for step 2, keyed by doc key
let faceStream=null;

/* ---------- build the 3 document upload cards (Step 2) ---------- */
function buildDocGrid(){
  const grid=document.getElementById('docUploadGrid');
  grid.innerHTML = DOC_TYPES.map(d=>`
    <div class="border border-[#E3E6EE] rounded-xl p-3">
      <div class="text-xs text-[#667085] mb-2">${d.label} *</div>
      <div class="flex gap-1 mb-2 text-[11px]">
        <button class="mini-tab active flex-1 rounded-lg py-1 doc-mode-btn" data-doc="${d.key}" data-mode="upload">Upload File</button>
        <button class="mini-tab flex-1 rounded-lg py-1 doc-mode-btn" data-doc="${d.key}" data-mode="camera">Ambil Kamera</button>
      </div>
      <div class="doc-upload-panel" data-doc="${d.key}" data-mode="upload">
        <input type="file" accept="image/*" class="doc-file-input" data-doc="${d.key}" />
      </div>
      <div class="doc-upload-panel hidden" data-doc="${d.key}" data-mode="camera">
        <div class="relative bg-[#101828] rounded-lg overflow-hidden flex items-center justify-center" style="aspect-ratio:4/3">
          <video class="doc-cam-video w-full h-full object-cover hidden" data-doc="${d.key}" autoplay playsinline muted></video>
          <canvas class="doc-cam-canvas w-full h-full object-cover hidden" data-doc="${d.key}"></canvas>
          <div class="doc-cam-placeholder text-[#98A2B3] text-[11px]">Kamera belum aktif</div>
          <div class="cam-overlay-frame"><img src="${d.overlay}" alt="Panduan ${d.label}" onerror="this.style.display='none'"/></div>
        </div>
        <div class="flex gap-2 mt-2">
          <button type="button" class="doc-cam-start text-[11px] border border-[#E3E6EE] rounded-lg px-2 py-1 flex-1" data-doc="${d.key}">Aktifkan Kamera</button>
          <button type="button" class="doc-cam-capture text-[11px] bg-[var(--navy)] text-white rounded-lg px-2 py-1 flex-1" data-doc="${d.key}" disabled>Ambil Foto</button>
        </div>
      </div>
      <img class="doc-thumb hidden mt-2 rounded-lg border border-[#E3E6EE] w-full object-cover" style="max-height:90px" data-doc="${d.key}" />
      <p class="text-[10px] text-[#16A34A] doc-status hidden mt-1" data-doc="${d.key}"><i data-lucide="check-circle-2" class="w-3 h-3 inline"></i> Dokumen tersimpan</p>
    </div>`).join('');
  lucide.createIcons();
  wireDocGridEvents();
}

function wireDocGridEvents(){
  document.querySelectorAll('.doc-mode-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const doc=btn.dataset.doc, mode=btn.dataset.mode;
      document.querySelectorAll(`.doc-mode-btn[data-doc="${doc}"]`).forEach(b=>b.classList.toggle('active', b===btn));
      document.querySelectorAll(`.doc-upload-panel[data-doc="${doc}"]`).forEach(p=>p.classList.toggle('hidden', p.dataset.mode!==mode));
      if(mode!=='camera') stopDocCamera(doc);
    });
  });
  document.querySelectorAll('.doc-file-input').forEach(inp=>{
    inp.addEventListener('change', ()=>{
      const doc=inp.dataset.doc, file=inp.files[0];
      if(!file) return;
      const reader=new FileReader();
      reader.onload=()=>{ setDocResult(doc, reader.result); };
      reader.readAsDataURL(file);
    });
  });
  document.querySelectorAll('.doc-cam-start').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const doc=btn.dataset.doc;
      try{
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
        camStreams[doc]=stream;
        const video=document.querySelector(`.doc-cam-video[data-doc="${doc}"]`);
        video.srcObject=stream; video.classList.remove('hidden');
        document.querySelector(`.doc-cam-placeholder[data-doc="${doc}"]`)?.classList.add('hidden');
        document.querySelector(`.doc-cam-capture[data-doc="${doc}"]`).disabled=false;
      }catch(e){
        alert('Tidak dapat mengakses kamera. Periksa izin browser.');
      }
    });
  });
  document.querySelectorAll('.doc-cam-capture').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const doc=btn.dataset.doc;
      const video=document.querySelector(`.doc-cam-video[data-doc="${doc}"]`);
      const canvas=document.querySelector(`.doc-cam-canvas[data-doc="${doc}"]`);
      canvas.width=video.videoWidth; canvas.height=video.videoHeight;
      canvas.getContext('2d').drawImage(video,0,0);
      setDocResult(doc, canvas.toDataURL('image/jpeg',0.9));
      stopDocCamera(doc);
    });
  });
}
function stopDocCamera(doc){
  if(camStreams[doc]){ camStreams[doc].getTracks().forEach(t=>t.stop()); delete camStreams[doc]; }
  const video=document.querySelector(`.doc-cam-video[data-doc="${doc}"]`);
  if(video){ video.classList.add('hidden'); video.srcObject=null; }
}
function setDocResult(doc, dataUrl){
  odsData.docs[doc]=dataUrl;
  const thumb=document.querySelector(`.doc-thumb[data-doc="${doc}"]`);
  thumb.src=dataUrl; thumb.classList.remove('hidden');
  document.querySelector(`.doc-status[data-doc="${doc}"]`).classList.remove('hidden');
}
buildDocGrid();

/* ---------- wizard navigation + validation ---------- */
function showOdsStep(n){
  document.querySelectorAll('.ods-step').forEach(s=>s.classList.toggle('hidden', +s.dataset.step!==n));
  document.querySelectorAll('.step-dot').forEach(d=>d.classList.toggle('active', +d.dataset.step<=n));
  if(n===5){ buildQr(); }
  if(n!==3 && faceStream){ faceStream.getTracks().forEach(t=>t.stop()); faceStream=null; }
}
function requiredFilled(ids){
  return ids.every(id=>{
    const el=document.getElementById(id);
    const ok=el.value.trim()!=='';
    el.classList.toggle('field-invalid', !ok);
    return ok;
  });
}
function validateStep(n){
  if(n===1){
    const ok=!!odsData.product;
    document.getElementById('prodError').classList.toggle('hidden', ok);
    return ok;
  }
  if(n===2){
    const fieldsOk=requiredFilled(['ndNama','ndNik','ndKk','ndTempatLahir','ndTglLahir','ndTelp','ndEmail','ndAlamat']);
    const docsOk=DOC_TYPES.every(d=>!!odsData.docs[d.key]);
    const ok=fieldsOk && docsOk;
    document.getElementById('dataError').classList.toggle('hidden', ok);
    return ok;
  }
  if(n===3){
    const ok=!!odsData.faceVerified;
    document.getElementById('faceError').classList.toggle('hidden', ok);
    return ok;
  }
  if(n===4){
    const ok=!!odsData.signature;
    document.getElementById('sigError').classList.toggle('hidden', ok);
    return ok;
  }
  return true;
}
document.querySelectorAll('.ods-next').forEach(btn=>btn.addEventListener('click', ()=>{
  const cur=+btn.closest('.ods-step').dataset.step;
  if(!validateStep(cur)) return;
  showOdsStep(cur+1);
}));
document.querySelectorAll('.ods-back').forEach(btn=>btn.addEventListener('click', ()=>{
  const cur=+btn.closest('.ods-step').dataset.step;
  showOdsStep(cur-1);
}));
document.querySelectorAll('.prod-card').forEach(card=>card.addEventListener('click', ()=>{
  document.querySelectorAll('.prod-card').forEach(c=>c.classList.remove('border-[var(--navy)]'));
  card.classList.add('border-[var(--navy)]');
  odsData.product=card.dataset.prod;
  document.getElementById('prodError').classList.add('hidden');
}));

/* ---------- Step 3: face verification (with overlay guide) ---------- */
document.getElementById('startCamBtn').addEventListener('click', async ()=>{
  try{
    faceStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}});
    const video=document.getElementById('camVideo');
    video.srcObject=faceStream; video.classList.remove('hidden');
    document.getElementById('camPlaceholder').classList.add('hidden');
    document.getElementById('faceOverlayFrame').classList.remove('hidden');
    document.getElementById('captureBtn').disabled=false;
    document.getElementById('camStatus').textContent='Kamera aktif. Posisikan wajah mengikuti panduan lalu tekan Ambil Foto.';
  }catch(e){
    document.getElementById('camStatus').textContent='Tidak dapat mengakses kamera. Periksa izin browser.';
  }
});
document.getElementById('captureBtn').addEventListener('click', ()=>{
  const video=document.getElementById('camVideo'), canvas=document.getElementById('camCanvas');
  canvas.width=video.videoWidth; canvas.height=video.videoHeight;
  canvas.getContext('2d').drawImage(video,0,0);
  video.classList.add('hidden'); canvas.classList.remove('hidden');
  document.getElementById('faceOverlayFrame').classList.add('hidden');
  if(faceStream){ faceStream.getTracks().forEach(t=>t.stop()); faceStream=null; }
  document.getElementById('camStatus').textContent='Foto verifikasi wajah tersimpan.';
  document.getElementById('faceError').classList.add('hidden');
  odsData.faceVerified=true;
});

/* ---------- Step 4: digital signature pad ---------- */
const sigCanvas=document.getElementById('signaturePad');
const sigCtx=sigCanvas.getContext('2d');
sigCtx.lineWidth=2.2; sigCtx.lineCap='round'; sigCtx.strokeStyle='#0B1B45';
let sigDrawing=false, sigHasStrokes=false;
function sigPos(e){
  const rect=sigCanvas.getBoundingClientRect();
  const scaleX=sigCanvas.width/rect.width, scaleY=sigCanvas.height/rect.height;
  return [(e.clientX-rect.left)*scaleX, (e.clientY-rect.top)*scaleY];
}
sigCanvas.addEventListener('pointerdown', e=>{
  sigDrawing=true; sigHasStrokes=true;
  const [x,y]=sigPos(e); sigCtx.beginPath(); sigCtx.moveTo(x,y);
  sigCanvas.setPointerCapture(e.pointerId);
});
sigCanvas.addEventListener('pointermove', e=>{
  if(!sigDrawing) return;
  const [x,y]=sigPos(e); sigCtx.lineTo(x,y); sigCtx.stroke();
});
['pointerup','pointerleave','pointercancel'].forEach(ev=>sigCanvas.addEventListener(ev, ()=>{ sigDrawing=false; }));
document.getElementById('sigClearBtn').addEventListener('click', ()=>{
  sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height);
  sigHasStrokes=false; odsData.signature=null;
  document.getElementById('sigStatus').textContent='';
});
document.getElementById('sigConfirmBtn').addEventListener('click', ()=>{
  if(!sigHasStrokes){ document.getElementById('sigStatus').textContent='Belum ada tanda tangan pada area di atas.'; return; }
  odsData.signature=sigCanvas.toDataURL('image/png');
  document.getElementById('sigStatus').textContent='Tanda tangan dikonfirmasi.';
  document.getElementById('sigError').classList.add('hidden');
});

/* ---------- Step 5: QR (deep-link to Livin) ---------- */
let currentSessionId=null;
function buildQr(){
  const holder=document.getElementById('qrcode');
  holder.innerHTML='';
  currentSessionId='OBS-'+Math.random().toString(36).slice(2,10).toUpperCase();
  new QRCode(holder,{ text:`${LIVIN_DEEPLINK_BASE}${currentSessionId}`, width:160, height:160 });
  document.getElementById('qrSessionId').textContent='Session ID: '+currentSessionId;
  document.getElementById('odsSummary').innerHTML = `
    <div><b>Produk:</b> ${odsData.product||'-'}</div>
    <div><b>Nama:</b> ${document.getElementById('ndNama').value||'-'}</div>
    <div><b>Verifikasi wajah:</b> ${odsData.faceVerified?'Berhasil':'Belum dilakukan'}</div>
    <div><b>Tanda tangan digital:</b> ${odsData.signature?'Tersimpan':'Belum ada'}</div>`;
}

/* ---------- Riwayat + Export to Excel ----------
   Riwayat pengajuan disimpan di Supabase (tabel ods_submissions) — lihat
   js/supabase-client.js — sehingga semua perangkat/browser melihat riwayat
   yang sama, bukan hanya milik browser masing-masing. */
let odsHistoryCache=[];
async function renderOdsHistory(){
  odsHistoryCache = await OdsDB.loadHistory();
  const tbody=document.querySelector('#odsHistoryTable tbody');
  document.getElementById('odsHistoryEmpty').classList.toggle('hidden', odsHistoryCache.length>0);
  tbody.innerHTML=odsHistoryCache.map(r=>`
    <tr class="border-t border-[#F0F2F6]">
      <td class="py-2 px-2 text-[#475467]">${r.sessionId}</td>
      <td class="py-2 px-2 text-[#475467]">${r.product}</td>
      <td class="py-2 px-2 font-semibold text-[#101828]">${r.nama}</td>
      <td class="py-2 px-2 text-[#475467]">${r.nik}</td>
      <td class="py-2 px-2 text-[#475467]">${r.telp}</td>
      <td class="py-2 px-2 text-[#475467]">${r.waktu}</td>
    </tr>`).join('');
}
document.getElementById('odsExportBtn').addEventListener('click', ()=>{
  if(odsHistoryCache.length===0){ alert('Belum ada data untuk diexport.'); return; }
  const ws=XLSX.utils.json_to_sheet(odsHistoryCache.map(r=>({
    'Session ID':r.sessionId, 'Produk':r.product, 'Nama':r.nama, 'NIK':r.nik,
    'No. KK':r.kk, 'Telepon':r.telp, 'Email':r.email, 'Alamat':r.alamat, 'Waktu':r.waktu,
  })));
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Riwayat ODS');
  XLSX.writeFile(wb, `riwayat-ods-${new Date().toISOString().slice(0,10)}.xlsx`);
});
renderOdsHistory();
OdsDB.subscribe(renderOdsHistory);

/* ---------- Finish ---------- */
document.getElementById('odsFinishBtn').addEventListener('click', async ()=>{
  const record={
    sessionId:currentSessionId,
    product:odsData.product,
    nama:document.getElementById('ndNama').value,
    nik:document.getElementById('ndNik').value,
    kk:document.getElementById('ndKk').value,
    telp:document.getElementById('ndTelp').value,
    email:document.getElementById('ndEmail').value,
    alamat:document.getElementById('ndAlamat').value,
    waktu:new Date().toLocaleString('id-ID'),
  };
  const btn=document.getElementById('odsFinishBtn');
  btn.disabled=true;
  await OdsDB.addSubmission(record);
  await renderOdsHistory();
  btn.disabled=false;
  alert('Proses pembukaan rekening selesai dan terkirim ke sistem BDS.');

  // reset wizard
  odsData={product:null, faceVerified:false, signature:null, docs:{}};
  document.querySelectorAll('.prod-card').forEach(c=>c.classList.remove('border-[var(--navy)]'));
  ['ndNama','ndNik','ndKk','ndTempatLahir','ndTglLahir','ndTelp','ndEmail','ndAlamat'].forEach(id=>{
    const el=document.getElementById(id); el.value=''; el.classList.remove('field-invalid');
  });
  buildDocGrid();
  document.getElementById('camVideo').classList.add('hidden');
  document.getElementById('camCanvas').classList.add('hidden');
  document.getElementById('camPlaceholder').classList.remove('hidden');
  document.getElementById('camStatus').textContent='';
  document.getElementById('captureBtn').disabled=true;
  sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height);
  sigHasStrokes=false;
  document.getElementById('sigStatus').textContent='';
  showOdsStep(1);
});
