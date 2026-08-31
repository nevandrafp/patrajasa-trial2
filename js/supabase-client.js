/* =========================================================================
   SUPABASE CLIENT — SHARED DATABASE (menggantikan localStorage)
   =========================================================================
   Kenapa datanya hilang di browser lain sebelumnya?
   localStorage tersimpan HANYA di browser/perangkat itu sendiri, tidak
   pernah dikirim ke server mana pun. Jadi data yang dimasukkan di laptop A
   tidak akan pernah muncul di laptop B / HP lain — itu bukan bug, memang
   begitu cara kerja localStorage.

   Perbaikannya: pakai Supabase (Postgres + REST API gratis) sebagai
   database bersama. Semua perangkat yang membuka website ini akan
   membaca & menulis ke tabel yang sama.

   CARA SETUP (sekali saja):
   1. Buat project gratis di https://supabase.com (Sign up > New Project).
   2. Buka menu "SQL Editor" di dashboard Supabase, lalu jalankan isi file
      data/supabase-schema.sql (sudah disediakan di folder ini) untuk
      membuat tabel field_radar_manual_targets dan ods_submissions.
   3. Buka menu "Project Settings" > "API". Salin "Project URL" dan
      "anon public" key, lalu tempelkan di dua konstanta di bawah ini.
   4. Deploy ulang / refresh — selesai, data akan otomatis tersinkron ke
      semua browser & perangkat.
   ========================================================================= */

const SUPABASE_URL = 'https://dcrlxxlnrxflrxblztqq.supabase.co/rest/v1/'; // <- ganti dengan Project URL Anda
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjcmx4eGxucnhmbHJ4Ymx6dHFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgxNTM0OTQsImV4cCI6MjEwMzcyOTQ5NH0.d4SVTxi58yJz6kwwClXSnn5SUQQK7AI_vbK0oDgBlsE';             // <- ganti dengan anon public key Anda

const supabaseConfigured = !SUPABASE_URL.includes('YOUR-PROJECT-REF') && !SUPABASE_ANON_KEY.includes('YOUR-ANON-PUBLIC-KEY');

let sb = null;
if (supabaseConfigured && window.supabase) {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
  console.warn('[Supabase] Belum dikonfigurasi — lihat js/supabase-client.js. Sementara memakai localStorage sebagai cadangan lokal (tidak tersinkron antar perangkat).');
}

function showDbBanner(msg){
  let el = document.getElementById('dbConfigBanner');
  if(!el){
    el = document.createElement('div');
    el.id = 'dbConfigBanner';
    el.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#B42318;color:#fff;font-size:12px;padding:8px 16px;text-align:center;';
    document.body.appendChild(el);
  }
  el.textContent = msg;
}
if(!supabaseConfigured){
  window.addEventListener('DOMContentLoaded', ()=>{
    showDbBanner('⚠ Database bersama belum dikonfigurasi (lihat js/supabase-client.js) — data hanya tersimpan lokal di browser ini.');
  });
}

/* ---------- Field Radar: manual targets (shared table) ---------- */
const FieldRadarDB = {
  async loadManual(){
    if(!sb) return JSON.parse(localStorage.getItem('fieldRadarManualTargets')||'[]');
    const { data, error } = await sb.from('field_radar_manual_targets').select('*').order('created_at', { ascending:true });
    if(error){ console.error(error); return []; }
    return data.map(r=>({ id:r.id, type:r.type, name:r.name, lat:r.lat, lng:r.lng, alamat:r.alamat, telp:r.telp, status:r.status }));
  },
  async addManual(entry){
    if(!sb){
      const list = JSON.parse(localStorage.getItem('fieldRadarManualTargets')||'[]');
      list.push(entry);
      localStorage.setItem('fieldRadarManualTargets', JSON.stringify(list));
      return entry;
    }
    const { data, error } = await sb.from('field_radar_manual_targets').insert({
      type: entry.type, name: entry.name, lat: entry.lat, lng: entry.lng,
      alamat: entry.alamat, telp: entry.telp, status: entry.status,
    }).select().single();
    if(error){ console.error(error); alert('Gagal menyimpan ke database: '+error.message); return null; }
    return { id:data.id, type:data.type, name:data.name, lat:data.lat, lng:data.lng, alamat:data.alamat, telp:data.telp, status:data.status };
  },
  async updateStatus(id, status){
    if(!sb){
      const list = JSON.parse(localStorage.getItem('fieldRadarManualTargets')||'[]');
      const t = list.find(x=>String(x.id)===String(id));
      if(t){ t.status=status; localStorage.setItem('fieldRadarManualTargets', JSON.stringify(list)); }
      return;
    }
    const { error } = await sb.from('field_radar_manual_targets').update({ status }).eq('id', id);
    if(error) console.error(error);
  },
  /* Live sync: memanggil callback setiap kali ada perubahan dari perangkat lain */
  subscribe(onChange){
    if(!sb) return;
    sb.channel('field_radar_manual_targets_changes')
      .on('postgres_changes', { event:'*', schema:'public', table:'field_radar_manual_targets' }, onChange)
      .subscribe();
  },
};

/* ---------- ODS: submission history (shared table) ---------- */
const OdsDB = {
  async loadHistory(){
    if(!sb) return JSON.parse(localStorage.getItem('odsSubmissions')||'[]');
    const { data, error } = await sb.from('ods_submissions').select('*').order('created_at', { ascending:false });
    if(error){ console.error(error); return []; }
    return data.map(r=>({ sessionId:r.session_id, product:r.product, nama:r.nama, nik:r.nik, kk:r.kk, telp:r.telp, email:r.email, alamat:r.alamat, waktu:r.waktu }));
  },
  async addSubmission(record){
    if(!sb){
      const rows = JSON.parse(localStorage.getItem('odsSubmissions')||'[]');
      rows.unshift(record);
      localStorage.setItem('odsSubmissions', JSON.stringify(rows));
      return;
    }
    const { error } = await sb.from('ods_submissions').insert({
      session_id: record.sessionId, product: record.product, nama: record.nama, nik: record.nik,
      kk: record.kk, telp: record.telp, email: record.email, alamat: record.alamat, waktu: record.waktu,
    });
    if(error){ console.error(error); alert('Gagal menyimpan ke database: '+error.message); }
  },
  subscribe(onChange){
    if(!sb) return;
    sb.channel('ods_submissions_changes')
      .on('postgres_changes', { event:'*', schema:'public', table:'ods_submissions' }, onChange)
      .subscribe();
  },
};
