import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const dbFile = path.join(dataDir, 'presensi.db');

let removed = 0;
for (const suffix of ['', '-wal', '-shm']) {
  const file = `${dbFile}${suffix}`;
  if (fs.existsSync(file)) {
    fs.rmSync(file);
    removed += 1;
  }
}

console.log(
  removed
    ? `Database direset: ${path.relative(path.join(__dirname, '..'), dbFile)} dihapus.`
    : 'Database belum ada, tidak ada yang dihapus.'
);
console.log('Data awal (2 site, 8 karyawan, riwayat demo) dibuat ulang saat server dinyalakan.');