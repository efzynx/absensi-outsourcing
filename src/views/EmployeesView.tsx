import type { Employee, Site } from '../types';
import { initials } from '../lib/format';
import { IconBuilding, IconClock, IconMapPin, IconUsers } from '../components/Icons';
import { InfoNote } from '../components/InfoNote';

type Props = {
  employees: Employee[];
  sites: Site[];
};

export function EmployeesView({ employees, sites }: Props) {
  return (
    <div className="employees">
      <section className="page-intro">
        <div>
          <div className="page-intro__heading">
            <h1 className="page-intro__title">Karyawan outsourcing</h1>
            <InfoNote id="note-alur" label="Cara kerja aplikasi" title="Cara kerja">
              <ol>
                <li>
                  <strong>Pilih karyawan.</strong> Cari lewat nama atau ID, lalu tekan barisnya di tab
                  Absen.
                </li>
                <li>
                  <strong>Absen masuk.</strong> Tombol aktif kalau hari ini belum ada absen masuk.
                </li>
                <li>
                  <strong>Absen pulang.</strong> Baru bisa setelah absen masuk, dan sekali saja per hari.
                </li>
                <li>
                  <strong>Rekap.</strong> Filter riwayat per tanggal dan site, lalu unduh CSV.
                </li>
              </ol>
            </InfoNote>
          </div>
          <p className="page-intro__text">
            Satu ID dan satu site per karyawan. Absensi dicatat per karyawan per hari.
          </p>
        </div>
        <div className="page-intro__stats">
          <span className="pill">
            <IconUsers size={15} /> {employees.length} karyawan
          </span>
          <span className="pill">
            <IconBuilding size={15} /> {sites.length} site
          </span>
        </div>
      </section>

      <div className="site-grid">
        {sites.map((site) => {
          const members = employees.filter((employee) => employee.siteId === site.id);
          return (
            <section key={site.id} className="card site-card" aria-labelledby={`site-${site.id}`}>
              <div className="site-card__head">
                <div>
                  <h2 id={`site-${site.id}`} className="site-card__title">
                    {site.name}
                  </h2>
                  <p className="site-card__meta">
                    <IconMapPin size={14} /> {site.city}
                    <span aria-hidden="true">·</span>
                    <IconClock size={14} /> Shift {site.shiftStart}–{site.shiftEnd} WIB
                  </p>
                </div>
                <span className="site-card__count">{members.length} orang</span>
              </div>

              <ul className="employee-list">
                {members.map((employee) => (
                  <li key={employee.id} className="employee-row">
                    <span className="avatar avatar--sm" aria-hidden="true">
                      {initials(employee.name)}
                    </span>
                    <div className="employee-row__text">
                      <p className="employee-row__name">{employee.name}</p>
                      <p className="employee-row__role">{employee.position}</p>
                    </div>
                    <code className="employee-row__id">{employee.id}</code>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

    </div>
  );
}