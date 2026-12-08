import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const dbFile = path.join(dataDir, 'presensi.db');

// SQLite bawaan Node.js (node:sqlite) — tanpa dependensi native, tidak perlu kompilasi.
export const db = new DatabaseSync(dbFile);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    city         TEXT NOT NULL,
    shift_start  TEXT NOT NULL,
    shift_end    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS employees (
    id        TEXT PRIMARY KEY,
    name      TEXT NOT NULL,
    site_id   TEXT NOT NULL REFERENCES sites(id),
    position  TEXT NOT NULL,
    active    INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id   TEXT NOT NULL REFERENCES employees(id),
    work_date     TEXT NOT NULL,
    check_in_at   TEXT,
    check_out_at  TEXT,
    UNIQUE (employee_id, work_date)
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(work_date);
`);

const SEED_SITES = [
  { id: 'SITE-KRW', name: 'Site Karawang', city: 'Karawang', shift_start: '08:00', shift_end: '17:00' },
  { id: 'SITE-CKR', name: 'Site Cikarang', city: 'Cikarang', shift_start: '07:30', shift_end: '16:30' },
];

const SEED_EMPLOYEES = [
  { id: 'OS-2401', name: 'Rizky Ramadhan', site_id: 'SITE-KRW', position: 'Operator Produksi' },
  { id: 'OS-2402', name: 'Siti Nurhaliza', site_id: 'SITE-KRW', position: 'Quality Control' },
  { id: 'OS-2403', name: 'Bayu Prasetyo', site_id: 'SITE-KRW', position: 'Staff Gudang' },
  { id: 'OS-2404', name: 'Dewi Anggraini', site_id: 'SITE-KRW', position: 'Admin Site' },
  { id: 'OS-2405', name: 'Fajar Hidayat', site_id: 'SITE-CKR', position: 'Operator Mesin' },
  { id: 'OS-2406', name: 'Nabila Putri', site_id: 'SITE-CKR', position: 'Packing' },
  { id: 'OS-2407', name: 'Agus Setiawan', site_id: 'SITE-CKR', position: 'Teknisi Maintenance' },
  { id: 'OS-2408', name: 'Lestari Wulandari', site_id: 'SITE-CKR', position: 'Checker' },
];

/** Isi data awal: 2 site, 8 karyawan, dan riwayat 2 hari kerja untuk demo rekap. */
export function seedIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM employees').get();
  if (count > 0) return;

  const insertSite = db.prepare(
    'INSERT INTO sites (id, name, city, shift_start, shift_end) VALUES (@id, @name, @city, @shift_start, @shift_end)'
  );
  const insertEmployee = db.prepare(
    'INSERT INTO employees (id, name, site_id, position) VALUES (@id, @name, @site_id, @position)'
  );
  const insertAttendance = db.prepare(
    `INSERT INTO attendance (employee_id, work_date, check_in_at, check_out_at)
     VALUES (@employee_id, @work_date, @check_in_at, @check_out_at)`
  );

  db.exec('BEGIN');
  try {
    SEED_SITES.forEach((site) => insertSite.run(site));
    SEED_EMPLOYEES.forEach((employee) => insertEmployee.run(employee));

    // Riwayat contoh: dua hari ke belakang. Hari ini sengaja dibiarkan kosong.
    const historyDays = [2, 1];
    const times = [
      ['07:52', '17:04'],
      ['08:11', '17:12'],
      ['07:45', '16:58'],
      ['08:03', '17:01'],
      ['07:21', '16:34'],
      ['07:38', '16:40'],
      ['07:29', '16:31'],
      ['07:47', '16:52'],
    ];

    historyDays.forEach((offset, dayIndex) => {
      const workDate = jakartaDate(new Date(Date.now() - offset * 86400000));
      SEED_EMPLOYEES.forEach((employee, index) => {
        if (dayIndex === 1 && index >= 6) return; // satu hari belum lengkap
        const [inTime, outTime] = times[index];
        insertAttendance.run({
          employee_id: employee.id,
          work_date: workDate,
          check_in_at: jakartaIso(workDate, inTime),
          check_out_at: jakartaIso(workDate, outTime),
        });
      });
    });

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Tanggal kalender Asia/Jakarta dalam format YYYY-MM-DD. */
export function jakartaDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Ubah tanggal + jam lokal Jakarta menjadi ISO UTC. */
export function jakartaIso(workDate, time) {
  return new Date(`${workDate}T${time}:00+07:00`).toISOString();
}