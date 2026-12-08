import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { ApiError, type AttendanceRecord, type Employee, type Site } from '../types';
import { formatTime, initials, jakartaClock } from '../lib/format';
import type { ToastKind } from '../components/Toast';
import {
  IconCheckCircle,
  IconClock,
  IconLogIn,
  IconLogOut,
  IconMapPin,
  IconSearch,
} from '../components/Icons';
import { InfoNote } from '../components/InfoNote';

type Props = {
  employees: Employee[];
  sites: Site[];
  notify: (message: string, kind?: ToastKind) => void;
  serverNow: Date;
};

export function AttendanceView({ employees, sites, notify, serverNow }: Props) {
  const [query, setQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [loadingToday, setLoadingToday] = useState(false);
  const [busy, setBusy] = useState<'in' | 'out' | null>(null);
  const requestSeq = useRef(0);
  const statusRef = useRef<HTMLElement>(null);

  const selectEmployee = (employeeId: string) => {
    setSelectedId(employeeId);
    if (window.matchMedia('(max-width: 980px)').matches && statusRef.current) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => {
        statusRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }, 60);
    }
  };

  const selected = employees.find((employee) => employee.id === selectedId) ?? null;
  const selectedSite = sites.find((site) => site.id === selected?.siteId) ?? null;

  const loadToday = useCallback(async (employeeId: string) => {
    const seq = ++requestSeq.current;
    setLoadingToday(true);
    try {
      const data = await api.today(employeeId);
      if (seq === requestSeq.current) setRecord(data.record);
    } catch (error) {
      if (seq === requestSeq.current) {
        setRecord(null);
        notify(error instanceof Error ? error.message : 'Gagal memuat status absensi.', 'error');
      }
    } finally {
      if (seq === requestSeq.current) setLoadingToday(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!selectedId) {
      setRecord(null);
      return;
    }
    void loadToday(selectedId);
  }, [selectedId, loadToday]);

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const visible = employees.filter((employee) => {
      const matchSite = siteFilter === 'all' || employee.siteId === siteFilter;
      const matchTerm =
        !term ||
        employee.name.toLowerCase().includes(term) ||
        employee.id.toLowerCase().includes(term);
      return matchSite && matchTerm;
    });

    return sites
      .map((site) => ({
        site,
        members: visible.filter((employee) => employee.siteId === site.id),
      }))
      .filter((group) => group.members.length > 0);
  }, [employees, sites, query, siteFilter]);

  const clock = jakartaClock(serverNow);
  const hasIn = Boolean(record?.checkInAt);
  const hasOut = Boolean(record?.checkOutAt);
  const canCheckIn = Boolean(selected) && !hasIn && !busy && !loadingToday;
  const canCheckOut = Boolean(selected) && hasIn && !hasOut && !busy && !loadingToday;

  const submit = async (kind: 'in' | 'out') => {
    if (!selected) return;
    setBusy(kind);
    try {
      const response = kind === 'in' ? await api.checkIn(selected.id) : await api.checkOut(selected.id);
      setRecord(response.record);
      notify(response.message, 'success');
    } catch (error) {
      if (error instanceof ApiError) {
        notify(error.message, 'error');
        if (error.code !== 'NETWORK_ERROR') void loadToday(selected.id);
      } else {
        notify('Terjadi kesalahan tak terduga. Coba lagi.', 'error');
      }
    } finally {
      setBusy(null);
    }
  };

  const hint = !selected
    ? 'Pilih karyawan di daftar untuk mulai absen.'
    : hasOut
      ? 'Absensi hari ini lengkap dan tersimpan.'
      : hasIn
        ? 'Absen pulang belum tercatat.'
        : 'Waktu dicatat dari server, bukan jam perangkat.';

  return (
    <div className="attendance">
      <section className="card picker" aria-labelledby="picker-title">
        <div className="card__head">
          <div>
            <h2 id="picker-title" className="card__title">
              Pilih karyawan
            </h2>
            <p className="card__subtitle">
              {employees.length} karyawan · {sites.length} site
            </p>
          </div>
        </div>

        <search className="picker__filters" aria-label="Cari karyawan">
          <div className="search">
            <IconSearch size={18} className="search__icon" />
            <input
              type="search"
              name="q"
              className="search__input"
              placeholder="Cari nama atau ID karyawan"
              aria-label="Cari nama atau ID karyawan"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="chips" role="group" aria-label="Filter site">
            <button
              type="button"
              className="chip"
              aria-pressed={siteFilter === 'all'}
              onClick={() => setSiteFilter('all')}
            >
              Semua site
            </button>
            {sites.map((site) => (
              <button
                key={site.id}
                type="button"
                className="chip"
                aria-pressed={siteFilter === site.id}
                onClick={() => setSiteFilter(site.id)}
              >
                {site.name}
              </button>
            ))}
          </div>
        </search>

        <div className="picker__list">
          {groups.map(({ site, members }) => (
            <div key={site.id} className="picker__group" role="group" aria-label={site.name}>
              <p className="picker__group-label">
                <IconMapPin size={14} />
                {site.name}
                <span className="picker__group-count">{members.length}</span>
              </p>
              {members.map((employee) => {
                const active = employee.id === selectedId;
                return (
                  <button
                    key={employee.id}
                    type="button"
                    className={`employee-option${active ? ' is-selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => selectEmployee(employee.id)}
                  >
                    <span className="avatar" aria-hidden="true">
                      {initials(employee.name)}
                    </span>
                    <span className="employee-option__text">
                      <span className="employee-option__name">{employee.name}</span>
                      <span className="employee-option__meta">
                        {employee.id} <span aria-hidden="true">·</span> {employee.position}
                      </span>
                    </span>
                    <span className="employee-option__site">{employee.siteName}</span>
                  </button>
                );
              })}
            </div>
          ))}

          {groups.length === 0 && (
            <div className="empty-inline">
              <p className="empty-inline__title">Karyawan tidak ditemukan</p>
              <p className="empty-inline__text">Ubah kata kunci pencarian atau filter site.</p>
            </div>
          )}
        </div>
      </section>

      <section ref={statusRef} className="card status" aria-labelledby="status-title">
        <div className="card__head">
          <div>
            <h2 id="status-title" className="card__title">
              Kartu absen
            </h2>
            <p className="card__subtitle">{clock.date}</p>
          </div>
          <InfoNote id="note-aturan" label="Aturan pencatatan absensi" title="Aturan pencatatan">
            <ul>
              <li>
                <strong>Satu kali per hari.</strong> Tiap karyawan punya satu absen masuk dan satu absen
                pulang per tanggal WIB.
              </li>
              <li>
                <strong>Urutan wajib.</strong> Absen pulang ditolak kalau belum ada absen masuk hari itu.
              </li>
              <li>
                <strong>Jam server.</strong> Waktu diambil dari server, bukan jam ponsel atau komputer.
              </li>
              <li>
                <strong>Toleransi 10 menit.</strong> Masuk lebih lambat dari itu dihitung terlambat pada
                rekap.
              </li>
            </ul>
          </InfoNote>
        </div>

        <div className="status__clock">
          <div>
            <p className="status__clock-label">
              <span className="led" aria-hidden="true" /> Waktu server · WIB
            </p>
            <p className="status__clock-time">
              {clock.time}
              <span className="status__clock-seconds">:{clock.seconds}</span>
            </p>
          </div>
          <span className={`status__chip${hasOut ? ' is-done' : hasIn ? ' is-in' : ''}`}>
            {loadingToday ? (
              <>
                <IconClock size={15} /> Memeriksa
              </>
            ) : hasOut ? (
              <>
                <IconCheckCircle size={15} /> Selesai
              </>
            ) : hasIn ? (
              <>
                <IconClock size={15} /> Sudah masuk
              </>
            ) : (
              <>
                <IconClock size={15} /> Belum absen
              </>
            )}
          </span>
        </div>

        {selected ? (
          <div className="status__employee">
            <span className="avatar avatar--lg" aria-hidden="true">
              {initials(selected.name)}
            </span>
            <div className="status__employee-text">
              <p className="status__employee-name">{selected.name}</p>
              <p className="status__employee-meta">
                {selected.id} <span aria-hidden="true">·</span> {selected.position}
              </p>
            </div>
            <span className="site-badge">
              <IconMapPin size={14} />
              {selectedSite?.city ?? selected.siteName}
            </span>
          </div>
        ) : (
          <div className="status__placeholder">
            <span className="status__placeholder-icon">
              <IconLogIn size={22} />
            </span>
            <p>Belum ada karyawan terpilih</p>
            <span>Pilih satu nama pada daftar karyawan.</span>
          </div>
        )}

        <div className="status__shift">
          <span>Shift site</span>
          <strong>
            {selectedSite ? `${selectedSite.shiftStart}–${selectedSite.shiftEnd} WIB` : '—'}
          </strong>
          {record?.late && <span className="tag tag--warn">Terlambat</span>}
        </div>

        <ol className="timeline">
          <li className={`timeline__step${hasIn ? ' is-done' : ''}`}>
            <span className="timeline__marker" aria-hidden="true">
              {hasIn ? <IconCheckCircle size={16} /> : <span className="timeline__dot" />}
            </span>
            <span className="timeline__label">Absen masuk</span>
            <strong className="timeline__value">{loadingToday ? '…' : formatTime(record?.checkInAt ?? null)}</strong>
          </li>
          <li className={`timeline__step${hasOut ? ' is-done' : ''}`}>
            <span className="timeline__marker" aria-hidden="true">
              {hasOut ? <IconCheckCircle size={16} /> : <span className="timeline__dot" />}
            </span>
            <span className="timeline__label">Absen pulang</span>
            <strong className="timeline__value">{loadingToday ? '…' : formatTime(record?.checkOutAt ?? null)}</strong>
          </li>
          <li className="timeline__step timeline__step--duration">
            <span className="timeline__label">Durasi kerja</span>
            <strong className="timeline__value">
              {record?.durationMinutes != null
                ? `${Math.floor(record.durationMinutes / 60)}j ${String(record.durationMinutes % 60).padStart(2, '0')}m`
                : '—'}
            </strong>
          </li>
        </ol>

        <div className="status__actions">
          <button
            type="button"
            className={`button button--lg ${hasIn ? 'button--secondary' : 'button--primary'}`}
            onClick={() => void submit('in')}
            disabled={!canCheckIn}
            aria-describedby="absen-hint"
          >
            {busy === 'in' ? <span className="spinner spinner--sm" aria-hidden="true" /> : <IconLogIn size={20} />}
            {busy === 'in' ? 'Menyimpan…' : hasIn ? 'Sudah absen masuk' : 'Absen masuk'}
          </button>
          <button
            type="button"
            className={`button button--lg ${hasIn && !hasOut ? 'button--primary' : 'button--secondary'}`}
            onClick={() => void submit('out')}
            disabled={!canCheckOut}
            aria-describedby="absen-hint"
          >
            {busy === 'out' ? <span className="spinner spinner--sm" aria-hidden="true" /> : <IconLogOut size={20} />}
            {busy === 'out' ? 'Menyimpan…' : hasOut ? 'Sudah absen pulang' : 'Absen pulang'}
          </button>
        </div>

        <p className="status__hint" id="absen-hint">
          {hint}
        </p>

        <div className="status__foot">
          <span>Sumber waktu: server</span>
          <span>UTC+07:00</span>
        </div>
      </section>
    </div>
  );
}