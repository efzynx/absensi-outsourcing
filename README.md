# Presensi OS

Aplikasi absensi sederhana untuk karyawan outsourcing (OS). Karyawan terdaftar per **site penempatan**, melakukan **absen masuk/pulang** dengan validasi di server, lalu rekapnya dapat difilter **per tanggal dan site**.

Dibuat untuk tugas praktik rekrutmen. Data karyawan bersifat fiktif.

## Konfigurasi

```bash
cp .env.example .env
```

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `PORT` | `3001` | Port HTTP API sekaligus halaman produksi. Proxy Vite ikut menyesuaikan. |
| `DATA_DIR` | `./data` | Folder file SQLite. |

Nilai dari shell menang atas `.env`, dan `.env` menang atas default. Setelah mengubah `PORT`, jalankan ulang server; kalau `npm run dev` sedang hidup, hentikan dan mulai lagi.

## Menjalankan

```bash
npm install
npm run dev          # API memakai PORT dari .env, Vite di :5173
```

Buka <http://localhost:5173>.

Mode produksi (satu port, frontend + API):

```bash
npm run build
npm start            # http://localhost:3001, atau PORT yang diisi di .env
```

Reset data (2 site, 8 karyawan, riwayat demo 2 hari):

```bash
npm run reset && npm run dev
```

Butuh Node.js 22.5+ (diuji pada Node 22.23). SQLite memakai modul bawaan `node:sqlite`, jadi tidak ada dependensi native yang perlu dikompilasi.

## Menjalankan dengan PM2

PM2 menjalankan hasil build, jadi build dulu:

```bash
npm ci
npm run build
npm i -g pm2            # sekali per mesin
pm2 start ecosystem.config.cjs
```

Perintah harian:

```bash
npm run pm2:status      # cek status
npm run pm2:logs        # 80 baris log terakhir
npm run pm2:restart     # jalankan setelah rebuild
npm run pm2:stop        # hentikan sementara
npm run pm2:delete      # hapus dari daftar PM2
```

Agar hidup lagi setelah reboot:

```bash
pm2 save
pm2 startup             # jalankan perintah yang dicetak PM2
```

Satu instance saja karena SQLite hanya punya satu penulis. `NODE_ENV` diatur di `ecosystem.config.cjs`; **port dibaca dari `.env`**, jadi ubah `PORT` di sana lalu `npm run pm2:restart`. Log ada di `logs/`. Server mengirim sinyal `ready` saat siap (dipakai `wait_ready`) dan menutup server + database dengan rapi saat `SIGINT`/`SIGTERM`.

Health check: `curl localhost:3001/api/health` (sesuaikan dengan `PORT`).

## Fitur

| Kebutuhan | Implementasi |
| --- | --- |
| Data karyawan | 8 karyawan fiktif di 2 site (Karawang & Cikarang), masing-masing dengan ID unik, nama, jabatan, dan site. Halaman **Karyawan** menampilkan data master per site. |
| Absen masuk & pulang | Pilih karyawan → tombol **Absen masuk** / **Absen pulang**. Tanggal dan waktu diambil dari jam server (Asia/Jakarta), bukan jam perangkat. |
| Validasi absensi | Satu absen masuk dan satu absen pulang per karyawan per hari. Absen pulang ditolak jika belum absen masuk. Divalidasi di server (`409 Conflict`) sekaligus dinonaktifkan di UI. |
| Riwayat & rekap | Tabel nama, site, tanggal, jam masuk, jam pulang, durasi, dan status. Filter rentang tanggal + site, preset cepat, ringkasan, ekspor CSV. |
| Responsif | Mobile-first: bottom navigation di ponsel, tabel berubah menjadi kartu bertumpuk lewat container query, target sentuh ≥ 48px untuk aksi utama, mode siang/malam. |
| Tampilan | Panel industrial: bar nama mesin, label mono huruf kapital, pita hazard, dan kartu absen bergaya punch card. Catatan panjang disembunyikan di tombol **i** (popover native), bukan paragraf yang menumpuk di layar. |

## Aturan validasi

Ditegakkan di `POST /api/attendance/check-in` dan `/check-out` (sumber kebenaran), bukan hanya di antarmuka:

- `ALREADY_CHECKED_IN` — absen masuk kedua pada hari (WIB) yang sama.
- `NOT_CHECKED_IN` — absen pulang sebelum absen masuk.
- `ALREADY_CHECKED_OUT` — absen pulang kedua pada hari yang sama.
- Karyawan tidak dikenal → `404 EMPLOYEE_NOT_FOUND`.

Unik per `(employee_id, work_date)` di SQLite sebagai pengaman terakhir.

Status pada rekap: **Hadir** (absen lengkap), **Terlambat** (masuk lebih dari 10 menit setelah jam shift site), **Belum pulang** (sudah masuk, belum absen pulang).

## Teknologi

- **Backend:** Node.js + Express 5 + SQLite (`node:sqlite`), data tersimpan di `data/presensi.db`.
- **Frontend:** React 19 + TypeScript + Vite, CSS murni dengan design token industrial (tanpa framework CSS). Token dan aturan tampilan ada di [DESIGN.md](DESIGN.md).
- **API:**

```text
GET  /api/health
GET  /api/meta
GET  /api/employees
GET  /api/attendance/today?employeeId=OS-2401
GET  /api/attendance?from=2026-12-01&to=2026-12-08&site=SITE-KRW
POST /api/attendance/check-in   { "employeeId": "OS-2401" }
POST /api/attendance/check-out  { "employeeId": "OS-2401" }
```

## Struktur

```text
server/               Express API, skema SQLite, seed, reset
src/views/            Halaman Absen, Riwayat, Karyawan
src/components/       Ikon SVG, toast, tombol i + popover catatan
src/lib/format.ts     Format tanggal/jam WIB
ecosystem.config.cjs  Konfigurasi PM2
.env.example          Contoh konfigurasi port dan folder data
logs/                 Log proses PM2 (tidak masuk repo)
```

## Catatan pengujian

Riwayat contoh sengaja diisi untuk dua hari sebelumnya agar rekap langsung terlihat, sedangkan **hari ini dibiarkan kosong** supaya alur absen bisa diuji dari nol. Jalankan `npm run reset` untuk mengembalikan kondisi awal.