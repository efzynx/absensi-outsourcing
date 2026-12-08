import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { MetaResponse } from './types';
import { Toast, useToast } from './components/Toast';
import { IconAlert, IconBuilding, IconHistory, IconLogIn, IconMoon, IconSun, IconUsers } from './components/Icons';
import { AttendanceView } from './views/AttendanceView';
import { HistoryView } from './views/HistoryView';
import { EmployeesView } from './views/EmployeesView';
import { jakartaClock } from './lib/format';

type TabId = 'absen' | 'riwayat' | 'karyawan';

const TABS: { id: TabId; label: string; icon: typeof IconLogIn }[] = [
  { id: 'absen', label: 'Absen', icon: IconLogIn },
  { id: 'riwayat', label: 'Riwayat', icon: IconHistory },
  { id: 'karyawan', label: 'Karyawan', icon: IconUsers },
];

function readTabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '');
  return TABS.some((tab) => tab.id === hash) ? (hash as TabId) : 'absen';
}

function readTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem('presensi.theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [tab, setTab] = useState<TabId>(readTabFromHash);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(readTheme);
  const [clockTick, setClockTick] = useState(() => new Date());
  const skew = useRef(0);
  const { toast, notify, dismiss } = useToast();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('presensi.theme', theme);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0d0f0b' : '#171914');
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => setTab(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadMeta = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.meta();
      const offset = Date.parse(data.now) - Date.now();
      skew.current = Number.isFinite(offset) ? offset : 0;
      setMeta(data);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data awal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const changeTab = (next: TabId) => {
    setTab(next);
    window.location.hash = next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const serverNow = new Date(clockTick.getTime() + skew.current);
  const clock = jakartaClock(serverNow);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Lewati ke konten utama
      </a>

      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
                <path
                  d="M16 4.5a11.5 11.5 0 1 0 11.5 11.5"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="m18.5 15.2 2.9 2.9 6.1-6.4"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M16 10.5V16l3.4 2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
            <div className="brand__text">
              <p className="brand__name">PRESENSI OS</p>
              <p className="brand__tagline">Absensi karyawan outsourcing</p>
            </div>
          </div>

          <nav className="tabs" aria-label="Navigasi utama">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="tabs__button"
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => changeTab(id)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="topbar__aside">
            <p className="topbar__clock" aria-hidden="true">
              <span className="topbar__clock-time">{clock.time}</span>
              <span className="topbar__clock-zone">WIB</span>
            </p>
            <button
              type="button"
              className="icon-button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Aktifkan mode siang' : 'Aktifkan mode malam'}
              title={theme === 'dark' ? 'Mode siang' : 'Mode malam'}
            >
              {theme === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="main">
        {loading && (
          <div className="state-panel" role="status">
            <span className="spinner" aria-hidden="true" />
            <p className="state-panel__title">Memuat data karyawan…</p>
            <p className="state-panel__text">Menyiapkan daftar site dan absensi hari ini.</p>
          </div>
        )}

        {!loading && loadError && (
          <div className="state-panel state-panel--error" role="alert">
            <span className="state-panel__icon">
              <IconAlert size={22} />
            </span>
            <p className="state-panel__title">Data belum bisa dimuat</p>
            <p className="state-panel__text">{loadError}</p>
            <button type="button" className="button button--primary" onClick={() => void loadMeta()}>
              Coba lagi
            </button>
          </div>
        )}

        {!loading && meta && tab === 'absen' && (
          <AttendanceView
            employees={meta.employees}
            sites={meta.sites}
            notify={notify}
            serverNow={serverNow}
          />
        )}

        {!loading && meta && tab === 'riwayat' && (
          <HistoryView sites={meta.sites} today={meta.date} notify={notify} />
        )}

        {!loading && meta && tab === 'karyawan' && (
          <EmployeesView employees={meta.employees} sites={meta.sites} />
        )}
      </main>

      <footer className="footer">
        <span className="footer__item">
          <IconBuilding size={14} /> {meta ? meta.sites.length : 2} site penempatan
        </span>
        <span className="footer__item">WIB · UTC+07:00</span>
        <span className="footer__item">Data contoh</span>
      </footer>

      <nav className="bottom-nav" aria-label="Navigasi utama ponsel">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="bottom-nav__button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => changeTab(id)}
          >
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  );
}