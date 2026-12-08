import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const envPath = path.join(projectRoot, '.env');

// Muat .env lebih dulu, sebelum modul lain membaca process.env.
// Nilai yang sudah ada di environment shell tidak ditimpa oleh file ini.
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}