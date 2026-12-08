import './env.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { db, seedIfEmpty, jakartaDate } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

const rawPort = process.env.PORT ?? '3001';
const PORT = Number(rawPort);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error(`PORT tidak valid: "${rawPort}". Isi dengan angka 1-65535 di .env.`);
  process.exit(1);
}

seedIfEmpty();

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TIME_ZONE = 'Asia/Jakarta';

function jakartaNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: jakartaDate(date),
    time: `${get('hour')}:${get('minute')}:${get('second')}`,
    timeShort: `${get('hour')}:${get('minute')}`,
  };
}

function fail(status, code, message, extra = {}) {
  return { status, body: { error: { code, message, ...extra } } };
}

function employeeById(id) {
  return db
    .prepare(
      `SELECT e.id, e.name, e.position, e.active, s.id AS siteId, s.name AS siteName,
              s.city, s.shift_start AS shiftStart, s.shift_end AS shiftEnd
         FROM employees e JOIN sites s ON s.id = e.site_id
        WHERE e.id = ?`
    )
    .get(id);
}

const ATTENDANCE_SELECT = `
  SELECT a.id, a.employee_id AS employeeId, e.name AS employeeName, e.position,
         s.id AS siteId, s.name AS siteName, s.shift_start AS shiftStart, s.shift_end AS shiftEnd,
         a.work_date AS date, a.check_in_at AS checkInAt, a.check_out_at AS checkOutAt
    FROM attendance a
    JOIN employees e ON e.id = a.employee_id
    JOIN sites s ON s.id = e.site_id
`;

function serialize(row) {
  if (!row) return null;
  const LATE_TOLERANCE_MINUTES = 10;
  const toMinutes = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const late =
    row.checkInAt != null &&
    toMinutes(jakartaNow(new Date(row.checkInAt)).timeShort) >
      toMinutes(row.shiftStart) + LATE_TOLERANCE_MINUTES;
  const durationMinutes =
    row.checkInAt && row.checkOutAt
      ? Math.max(0, Math.round((new Date(row.checkOutAt) - new Date(row.checkInAt)) / 60000))
      : null;

  return {
    ...row,
    checkInAt: row.checkInAt ?? null,
    checkOutAt: row.checkOutAt ?? null,
    late,
    durationMinutes,
  };
}

function isValidDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/* ------------------------------------------------------------------ */
/* Read endpoints                                                      */
/* ------------------------------------------------------------------ */

app.get('/api/time', (req, res) => {
  res.json({ now: new Date().toISOString(), ...jakartaNow() });
});

app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1 AS ok').get();
    res.json({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      ...jakartaNow(),
    });
  } catch {
    res.status(503).json({ status: 'error', message: 'Database tidak dapat diakses.' });
  }
});

app.get('/api/meta', (req, res) => {
  const sites = db
    .prepare(
      `SELECT s.id, s.name, s.city, s.shift_start AS shiftStart, s.shift_end AS shiftEnd,
              (SELECT COUNT(*) FROM employees e WHERE e.site_id = s.id AND e.active = 1) AS employeeCount
         FROM sites s ORDER BY s.name`
    )
    .all();
  const employees = db
    .prepare(
      `SELECT e.id, e.name, e.position, s.id AS siteId, s.name AS siteName
         FROM employees e JOIN sites s ON s.id = e.site_id
        WHERE e.active = 1 ORDER BY e.name`
    )
    .all();

  res.json({ sites, employees, now: new Date().toISOString(), ...jakartaNow() });
});

app.get('/api/employees', (req, res) => {
  res.json({
    employees: db
      .prepare(
        `SELECT e.id, e.name, e.position, s.id AS siteId, s.name AS siteName
           FROM employees e JOIN sites s ON s.id = e.site_id
          WHERE e.active = 1 ORDER BY s.name, e.name`
      )
      .all(),
  });
});

app.get('/api/attendance/today', (req, res) => {
  const employeeId = String(req.query.employeeId ?? '');
  const employee = employeeById(employeeId);
  if (!employee) return res.status(404).json({ error: { code: 'EMPLOYEE_NOT_FOUND', message: 'Karyawan tidak ditemukan.' } });

  const row = db
    .prepare(`${ATTENDANCE_SELECT} WHERE a.employee_id = ? AND a.work_date = ?`)
    .get(employeeId, jakartaDate());

  res.json({ employee, record: serialize(row) });
});

app.get('/api/attendance', (req, res) => {
  const from = isValidDate(req.query.from) ? req.query.from : jakartaDate();
  const to = isValidDate(req.query.to) ? req.query.to : from;
  const site = String(req.query.site ?? 'all');
  const employeeId = req.query.employeeId ? String(req.query.employeeId) : null;

  if (from > to) {
    return res.status(400).json({
      error: { code: 'INVALID_RANGE', message: 'Tanggal awal tidak boleh melewati tanggal akhir.' },
    });
  }

  const where = ['a.work_date BETWEEN @from AND @to'];
  const params = { from, to, limit: Math.min(Number(req.query.limit) || 300, 500) };
  if (site !== 'all') {
    where.push('s.id = @site');
    params.site = site;
  }
  if (employeeId) {
    where.push('a.employee_id = @employeeId');
    params.employeeId = employeeId;
  }

  const rows = db
    .prepare(`${ATTENDANCE_SELECT} WHERE ${where.join(' AND ')} ORDER BY a.work_date DESC, a.check_in_at ASC LIMIT @limit`)
    .all(params)
    .map(serialize);

  const totalMinutes = rows.reduce((sum, row) => sum + (row.durationMinutes ?? 0), 0);
  const completed = rows.filter((row) => row.checkOutAt).length;

  res.json({
    range: { from, to },
    summary: {
      total: rows.length,
      completed,
      open: rows.length - completed,
      late: rows.filter((row) => row.late).length,
      averageMinutes: completed ? Math.round(totalMinutes / completed) : 0,
      totalMinutes,
    },
    records: rows,
  });
});

/* ------------------------------------------------------------------ */
/* Write endpoints                                                     */
/* ------------------------------------------------------------------ */

app.post('/api/attendance/check-in', (req, res) => {
  const employeeId = String(req.body?.employeeId ?? '');
  const employee = employeeById(employeeId);
  if (!employee) {
    return res.status(404).json({ error: { code: 'EMPLOYEE_NOT_FOUND', message: 'Karyawan tidak ditemukan.' } });
  }

  const now = new Date();
  const today = jakartaDate(now);
  const existing = db
    .prepare('SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?')
    .get(employeeId, today);

  if (existing?.check_in_at) {
    return res.status(409).json({
      error: {
        code: 'ALREADY_CHECKED_IN',
        message: `${employee.name} sudah absen masuk hari ini pukul ${jakartaNow(new Date(existing.check_in_at)).timeShort} WIB.`,
        record: serialize(db.prepare(`${ATTENDANCE_SELECT} WHERE a.id = ?`).get(existing.id)),
      },
    });
  }

  db.prepare(
    `INSERT INTO attendance (employee_id, work_date, check_in_at) VALUES (?, ?, ?)
     ON CONFLICT(employee_id, work_date) DO UPDATE SET check_in_at = excluded.check_in_at`
  ).run(employeeId, today, now.toISOString());

  const record = db
    .prepare(`${ATTENDANCE_SELECT} WHERE a.employee_id = ? AND a.work_date = ?`)
    .get(employeeId, today);

  res.status(201).json({
    message: `Absen masuk ${employee.name} tercatat pukul ${jakartaNow(now).timeShort} WIB.`,
    employee,
    record: serialize(record),
  });
});

app.post('/api/attendance/check-out', (req, res) => {
  const employeeId = String(req.body?.employeeId ?? '');
  const employee = employeeById(employeeId);
  if (!employee) {
    return res.status(404).json({ error: { code: 'EMPLOYEE_NOT_FOUND', message: 'Karyawan tidak ditemukan.' } });
  }

  const now = new Date();
  const today = jakartaDate(now);
  const existing = db
    .prepare('SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?')
    .get(employeeId, today);

  if (!existing?.check_in_at) {
    return res.status(409).json({
      error: {
        code: 'NOT_CHECKED_IN',
        message: `${employee.name} belum absen masuk hari ini. Absen pulang tidak dapat dilakukan.`,
      },
    });
  }

  if (existing.check_out_at) {
    return res.status(409).json({
      error: {
        code: 'ALREADY_CHECKED_OUT',
        message: `${employee.name} sudah absen pulang hari ini pukul ${jakartaNow(new Date(existing.check_out_at)).timeShort} WIB.`,
        record: serialize(db.prepare(`${ATTENDANCE_SELECT} WHERE a.id = ?`).get(existing.id)),
      },
    });
  }

  db.prepare('UPDATE attendance SET check_out_at = ? WHERE id = ?').run(now.toISOString(), existing.id);

  const record = db.prepare(`${ATTENDANCE_SELECT} WHERE a.id = ?`).get(existing.id);

  res.json({
    message: `Absen pulang ${employee.name} tercatat pukul ${jakartaNow(now).timeShort} WIB.`,
    employee,
    record: serialize(record),
  });
});

/* ------------------------------------------------------------------ */
/* Static build (production)                                           */
/* ------------------------------------------------------------------ */

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile('index.html', { root: distDir }));
}

app.use('/api', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' } });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Presensi OS API berjalan di http://localhost:${PORT}`);
  // PM2 (wait_ready) menunggu sinyal ini sebelum menandai proses online.
  if (process.send) process.send('ready');
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} diterima, menutup server.`);

  const forceExit = setTimeout(() => process.exit(1), 8000);
  forceExit.unref();

  server.close(() => {
    try {
      db.close();
    } catch {
      // abaikan, proses tetap keluar
    }
    clearTimeout(forceExit);
    process.exit(0);
  });

  if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => shutdown(signal));
}