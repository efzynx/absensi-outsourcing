# DESIGN.md — Presensi OS

Sistem tampilan untuk aplikasi absensi karyawan outsourcing. Gaya: **panel industrial**, bukan dashboard SaaS. Acuan fisiknya papan nama mesin, kartu punch clock, dan panel kontrol di area pabrik.

## Dunia & cahaya

Dua mode dari satu dunia:

- **Mode siang (default):** baja galvanis terang, tinta hitam, aksen kuning keselamatan. Dipakai di kantor site yang terang.
- **Mode malam:** panel grafit, tinta gading, aksen amber. Dipakai untuk shift malam atau ruang kontrol redup.

Header selalu gelap di kedua mode supaya terbaca sebagai bar nama mesin, bukan bagian konten.

## Warna

| Token | Siang | Malam | Dipakai untuk |
| --- | --- | --- | --- |
| `--bg` | `#e7e7e0` | `#121410` | Latar halaman |
| `--panel` | `#f2f2ea` | `#1a1d17` | Permukaan panel |
| `--panel-2` | `#e9e9df` | `#20241c` | Header panel, baris tabel |
| `--ink` | `#14160f` | `#eceee2` | Teks utama |
| `--muted` | `#5f6459` | `#9aa08f` | Label, metadata |
| `--line` / `--line-strong` | `#b7baac` / `#8c9083` | `#34382d` / `#4d5344` | Garis panel dan tabel |
| `--field-border` | `#7e8275` | `#6b7261` | Batas kontrol (≥3:1) |
| `--accent` | `#e3a008` | `#ffb020` | Aksi utama, pita hazard, LED aktif |
| `--ok` / `--warn` / `--danger` | `#2a6b45` / `#7f5300` / `#9c2a1b` | `#7fc99b` / `#efb45c` / `#ef8b7b` | Status absensi |

Aksen hanya untuk hal yang memang perlu tindakan. Kuning keselamatan tidak dipakai sebagai dekorasi teks.

## Tipografi

- **Body:** system sans (`ui-sans-serif, system-ui, …`). Operate surface, tidak butuh display face khusus.
- **Data & label:** mono (`ui-monospace, …`) untuk jam, tanggal, ID, shift, dan label huruf kapital. Mono hanya untuk data/measurement, bukan paragraf.
- Label mikro: 0.6–0.72rem, `letter-spacing` 0.1–0.14em, uppercase, weight 600–800.
- Angka selalu `font-variant-numeric: tabular-nums` supaya jam tidak bergeser.

## Geometri

- Radius 3px. Sudut tajam adalah bagian dari bahasa panel.
- Garis 1px untuk pemisah; 3px untuk batas atas kartu absen dan bar header.
- Bayangan hanya offset + blur halus (`--shadow`); tanpa bayangan blok keras.
- Grid 28px dihapus: latar memakai warna rata + sheen vertikal tipis, bukan pola dekoratif.
- Pita hazard 6px (hitam–kuning, 45°) hanya di kartu absen, satu tempat saja.

## Komponen

- **Panel:** header berlabel kapital + isi; tanpa padding ganda.
- **Tombol:** persegi, uppercase, weight 800, tinggi 48–56px. Primer = kuning dengan teks hitam. Sekunder = garis tinta. Disabled = permukaan redup tanpa bayangan.
- **Chip filter:** deretan sakelar tersambung; aktif = tinta penuh.
- **Kartu absen:** pita hazard, bar nama, jam besar, baris punch bergaris putus, dua tombol aksi, footer sumber waktu.
- **Tabel:** header sticky, baris zebra tipis, garis rambut, label kolom kapital; di kontainer sempit berubah menjadi kartu lewat `@container (width < 700px)` dengan label `::before` dari `data-label`.
- **Status:** tag persegi berikon + teks, bukan pil warna saja.
- **Tombol i:** lingkaran 26–30px, membuka popover native (`popover` + `popovertarget`). Dipakai untuk aturan absensi, arti status, dan alur kerja. Tutup dengan Esc, klik luar, atau tombol silang.

## Gerak

Minimal dan satu arah: toast masuk 6px dalam 160ms, popover 4px dalam 140ms, spinner putar linear. Semua dinonaktifkan oleh `prefers-reduced-motion`.

## Aksesibilitas

- Teks body ≥4.5:1; batas kontrol ≥3:1; teks pada tombol kuning 8:1.
- Fokus terlihat 2px (`--focus`), termasuk pada input dan tombol i.
- Status tidak hanya warna: ada ikon dan teks (Hadir, Terlambat, Belum pulang).
- Selection dan caret memakai warna tinta/aksen; scrollbar ditipiskan dan diwarnai.
- Target sentuh ≥48px untuk aksi utama; chip 40px pada pointer kasar.

## Yang dihindari

- Kartu seragam berisi ikon + judul + teks sebagai struktur halaman.
- Gradient text, glass/blur dekoratif, border kiri berwarna tebal.
- Angka besar sebagai hero marketing; jam besar di sini alat kerja, bukan hiasan.
- Grid latar dekoratif dan bayangan blok keras.