import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import type { HistoryResponse, Site } from '../types';
import { formatDateShort, formatDuration, formatTime, initials, weekdayShort } from '../lib/format';
import type { ToastKind } from '../components/Toast';
import { InfoNote } from '../components/InfoNote';
import {
  IconAlert,
  IconCalendar,
  IconCheckCircle,
  IconDownload,
  IconInbox,
  IconMapPin,
  IconReset,
} from '../components/Icons';

type Props = {
  sites: Site[];
  today: string;
  notify: (message: string, kind?: ToastKind) => void;
};

function shiftDays(date: string, days: number): string {
  const base = new Date(`${date}T12:00:00+07:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
}

export function HistoryView({ sites, today, notify }: Props) {
  const [from, setFrom] = useState(() => shiftDays(today, -6));
  const [to, setTo] = useState(today);
  const [site, setSite] = useState('all');
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const load = useCallback(async () => {
    if (from > to) {
      setError('Tanggal awal tidak boleh melewati tanggal akhir.');
      return;
    }
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    try {
      const response = await api.history({ from, to, site });
      if (seq === requestSeq.current) setData(response);
    } catch (requestError) {
      if (seq === requestSeq.current) {
        setError(requestError instanceof Error ? requestError.message : 'Gagal memuat riwayat absensi.');
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [from, to, site]);

  useEffect(() => {
    void load();
  }, [load]);

  const records = data?.records ?? [];
  const summary = data?.summary;

  const activePreset = useMemo(() => {
    if (from === today && to === today) return 'today';
    if (from === shiftDays(today, -6) && to === today) return 'week';
    if (from === shiftDays(today, -29) && to === today) return 'month';
    return null;
  }, [from, to, today]);

  const applyPreset = (preset: 'today' | 'week' | 'month') => {
    const span = preset === 'today' ? 0 : preset === 'week' ? -6 : -29;
    setFrom(shiftDays(today, span));
    setTo(today);
  };

  const resetFilters = () => {
    setFrom(shiftDays(today, -6));
    setTo(today);
    setSite('all');
  };

  const exportCsv = () => {
    if (!records.length) {
      notify('Tidak ada data untuk diunduh pada filter ini.', 'error');
      return;
    }
    const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = [
      ['ID Karyawan', 'Nama', 'Site', 'Tanggal', 'Jam Masuk', 'Jam Pulang', 'Durasi (menit)', 'Status'],
      ...records.map((record) => [
        record.employeeId,
        record.employeeName,
        record.siteName,
        record.date,
        formatTime(record.checkInAt),
        formatTime(record.checkOutAt),
        record.durationMinutes ?? '',
        !record.checkOutAt ? 'Belum pulang' : record.late ? 'Terlambat' : 'Hadir',
      ]),
    ];

    const csv = rows.map((row) => row.map(escape).join(';')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap-absensi_${from}_${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`${records.length} catatan absensi diunduh sebagai CSV.`, 'success');
  };

  return (
    <div className="history">
      <section className="card filters" aria-labelledby="filter-title">
        <div className="card__head card__head--row">
          <div>
            <h2 id="filter-title" className="card__title">
              Riwayat absensi
            </h2>
            <p className="card__subtitle">Per tanggal dan site penempatan</p>
          </div>
          <button type="button" className="button button--ghost" onClick={exportCsv}>
            <IconDownload size={17} />
            Unduh CSV
          </button>
        </div>

        <search className="filters__search" aria-label="Filter riwayat absensi">
          <div className="filters__row">
            <div className="field">
              <label htmlFor="filter-from">Dari tanggal</label>
              <input
                id="filter-from"
                name="from"
                type="date"
                value={from}
                max={to}
                onChange={(event) => setFrom(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-to">Sampai tanggal</label>
              <input
                id="filter-to"
                name="to"
                type="date"
                value={to}
                min={from}
                onChange={(event) => setTo(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-site">Site</label>
              <div className="select-wrap">
                <select id="filter-site" name="site" value={site} onChange={(event) => setSite(event.target.value)}>
                  <option value="all">Semua site</option>
                  {sites.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="filters__actions">
              <button type="button" className="button button--ghost" onClick={resetFilters}>
                <IconReset size={16} />
                Reset
              </button>
            </div>
          </div>

          <div className="chips" role="group" aria-label="Rentang tanggal cepat">
            <button type="button" className="chip" aria-pressed={activePreset === 'today'} onClick={() => applyPreset('today')}>
              Hari ini
            </button>
            <button type="button" className="chip" aria-pressed={activePreset === 'week'} onClick={() => applyPreset('week')}>
              7 hari terakhir
            </button>
            <button type="button" className="chip" aria-pressed={activePreset === 'month'} onClick={() => applyPreset('month')}>
              30 hari terakhir
            </button>
          </div>
        </search>
      </section>

      {summary && (
        <div className="stats" aria-label="Ringkasan absensi">
          <div className="stat">
            <p className="stat__label">Total kehadiran</p>
            <p className="stat__value">{summary.total}</p>
            <p className="stat__meta">catatan absensi</p>
          </div>
          <div className="stat">
            <p className="stat__label">Sudah pulang</p>
            <p className="stat__value">{summary.completed}</p>
            <p className="stat__meta">{summary.open} belum absen pulang</p>
          </div>
          <div className="stat">
            <p className="stat__label">Terlambat</p>
            <p className="stat__value">{summary.late}</p>
            <p className="stat__meta">lewat 10 menit dari jam shift</p>
          </div>
          <div className="stat">
            <p className="stat__label">Rata-rata durasi</p>
            <p className="stat__value">
              {summary.averageMinutes ? formatDuration(summary.averageMinutes) : '—'}
            </p>
            <p className="stat__meta">dari absensi lengkap</p>
          </div>
        </div>
      )}

      {error && (
        <div className="alert" role="alert">
          <IconAlert size={18} />
          <p>{error}</p>
        </div>
      )}

      <section className={`card table-card${loading ? ' is-loading' : ''}`} aria-labelledby="table-title">
        <div className="card__head card__head--row">
          <div>
            <h2 id="table-title" className="card__title">
              Rekap kehadiran
            </h2>
            <p className="card__subtitle">
              {formatDateShort(from)} – {formatDateShort(to)}
              {site !== 'all' && ` · ${sites.find((item) => item.id === site)?.name}`}
            </p>
          </div>
          <div className="card__head-tools">
            <span className="table-card__count">{records.length} catatan</span>
            <InfoNote id="note-status" label="Arti status pada rekap" title="Arti status">
              <ul>
                <li>
                  <strong>Hadir.</strong> Absen masuk dan pulang lengkap, masuk dalam toleransi shift.
                </li>
                <li>
                  <strong>Terlambat.</strong> Absen masuk lebih dari 10 menit setelah jam shift site.
                </li>
                <li>
                  <strong>Belum pulang.</strong> Sudah absen masuk, absen pulang belum tercatat.
                </li>
              </ul>
              <p className="note-pop__foot">Durasi kerja dihitung dari selisih jam masuk dan jam pulang.</p>
            </InfoNote>
          </div>
        </div>

        {records.length === 0 && !loading ? (
          <div className="empty-block">
            <span className="empty-block__icon">
              <IconInbox size={26} />
            </span>
            <p className="empty-block__title">Belum ada absensi pada filter ini</p>
            <p className="empty-block__text">
              Ubah rentang tanggal atau site. Baris muncul setelah ada absen masuk.
            </p>
          </div>
        ) : (
          <div className="table-wrap" role="region" aria-label="Tabel rekap absensi" tabIndex={0}>
            <table className="table">
              <caption className="sr-only">
                Rekap absensi karyawan periode {formatDateShort(from)} sampai {formatDateShort(to)}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Karyawan</th>
                  <th scope="col">Site</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Masuk</th>
                  <th scope="col">Pulang</th>
                  <th scope="col">Durasi</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const status = !record.checkOutAt ? 'open' : record.late ? 'late' : 'ok';
                  return (
                    <tr key={record.id}>
                      <th scope="row" data-label="Karyawan">
                        <span className="table__person">
                          <span className="avatar avatar--sm" aria-hidden="true">
                            {initials(record.employeeName)}
                          </span>
                          <span>
                            <span className="table__name">{record.employeeName}</span>
                            <span className="table__id">{record.employeeId}</span>
                          </span>
                        </span>
                      </th>
                      <td data-label="Site">
                        <span className="site-cell">
                          <IconMapPin size={14} />
                          {record.siteName}
                        </span>
                      </td>
                      <td data-label="Tanggal">
                        <span className="date-cell">
                          <IconCalendar size={14} />
                          {formatDateShort(record.date)}
                          <span className="date-cell__day" aria-hidden="true">{weekdayShort(record.date)}</span>
                        </span>
                      </td>
                      <td data-label="Masuk" className="cell--time">
                        {formatTime(record.checkInAt)}
                      </td>
                      <td data-label="Pulang" className="cell--time">
                        {formatTime(record.checkOutAt)}
                      </td>
                      <td data-label="Durasi" className="cell--time">
                        {formatDuration(record.durationMinutes)}
                      </td>
                      <td data-label="Status">
                        <span className={`tag tag--${status === 'ok' ? 'ok' : status === 'late' ? 'warn' : 'muted'}`}>
                          {status === 'ok' ? (
                            <IconCheckCircle size={13} />
                          ) : status === 'late' ? (
                            <IconAlert size={13} />
                          ) : (
                            <IconClockGlyph />
                          )}
                          {status === 'ok' ? 'Hadir' : status === 'late' ? 'Terlambat' : 'Belum pulang'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function IconClockGlyph() {
  return (
    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.2l3.2 1.9" strokeLinecap="round" />
    </svg>
  );
}