# Database Field Radar

`field-radar-database.csv` adalah "database" yang dipakai oleh menu **Field Radar**
(dan otomatis oleh **Smart Route Optimization**). File ini dibaca langsung oleh
browser lewat `fetch()` — tidak perlu backend/server tambahan.

## Format kolom

| Kolom  | Wajib | Keterangan |
|--------|-------|------------|
| `nama` | ya | Nama tempat (UMKM / Balai RT-RW / Sekolah) |
| `type` | tidak (default `umkm`) | salah satu: `umkm`, `balai`, `sekolah` |
| `lat`  | ya | Koordinat latitude (contoh: `-6.1712`) |
| `lng`  | ya | Koordinat longitude (contoh: `106.7899`) |
| `alamat` | ya | Alamat lengkap |
| `telp` | tidak | Nomor telepon (tanpa `+`, contoh `628111234501`). Kosongkan jika tidak ada — target tanpa nomor otomatis nonaktif di fitur Quick Blast |
| `status` | tidak (default `belum`) | salah satu: `belum`, `proses`, `sudah` |

## Cara mengganti dengan data Anda sendiri

1. Buka file Excel/CSV yang Anda miliki (nama tempat; lat; lng; alamat; no. telepon).
2. Susun ulang kolomnya persis seperti tabel di atas (urutan kolom bebas, tapi
   nama header harus sama persis: `nama,type,lat,lng,alamat,telp,status`).
3. Simpan sebagai **CSV (Comma delimited) (*.csv)**, lalu timpa file
   `field-radar-database.csv` ini dengan file Anda (nama file harus tetap sama).
4. Jika kolom `type` atau `status` tidak Anda punya, boleh dikosongkan —
   sistem otomatis memakai `umkm` dan `belum`.

## Perilaku sistem

- Jika file ini gagal dimuat atau kosong, sistem otomatis mencoba memuat data
  sementara dari OpenStreetMap (Overpass API), lalu jika itu juga gagal,
  menampilkan beberapa data cadangan bawaan agar tampilan tidak kosong.
- Lokasi yang ditambahkan lewat form **"Tambah Lokasi Manual"** di aplikasi
  **tidak** ditulis ke file CSV ini — lokasi tersebut disimpan ke **database
  Supabase bersama** (lihat bagian di bawah), sehingga muncul di semua
  browser/perangkat, bukan hanya di perangkat yang menambahkannya.

## Database bersama (Supabase) — Field Radar manual & Riwayat ODS

Sebelumnya lokasi manual Field Radar dan riwayat pengajuan ODS disimpan di
`localStorage`, yang tersimpan **hanya di browser/perangkat itu sendiri** —
karena itu datanya "hilang" saat dibuka dari browser/HP lain. Sekarang
keduanya disimpan di **Supabase** (database Postgres gratis dengan REST API),
jadi semua perangkat membaca & menulis ke tabel yang sama.

**Setup sekali saja:**
1. Buat akun & project gratis di https://supabase.com.
2. Buka **SQL Editor** di dashboard project Anda, tempel & jalankan isi file
   `data/supabase-schema.sql` (ada di folder ini) — ini membuat tabel
   `field_radar_manual_targets` dan `ods_submissions` beserta izin aksesnya.
3. Buka **Project Settings -> API**, salin **Project URL** dan **anon public
   key**.
4. Buka `js/supabase-client.js`, isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`
   dengan nilai dari langkah 3.
5. Deploy ulang (atau refresh jika sudah live). Selesai — data akan otomatis
   tersinkron ke semua browser/perangkat, termasuk update realtime tanpa
   perlu refresh manual.

Selama `SUPABASE_URL`/`SUPABASE_ANON_KEY` belum diisi, aplikasi otomatis
memakai `localStorage` sebagai cadangan (akan muncul pita peringatan merah di
bawah layar) — supaya demo tetap jalan, tapi datanya tetap per-perangkat
sampai Supabase dikonfigurasi.

**Export ke Excel** pada ODS tetap tersedia seperti sebelumnya, kini
mengambil data dari tabel `ods_submissions` di Supabase.

