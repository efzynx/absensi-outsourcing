import type { ReactNode } from 'react';
import { IconInfo, IconX } from './Icons';

type Props = {
  id: string;
  label: string;
  title: string;
  children: ReactNode;
};

/**
 * Tombol "i" dengan panel catatan.
 * Memakai Popover API (popover + popovertarget): tutup dengan Esc, klik di luar,
 * atau tombol silang — tanpa JavaScript tambahan.
 */
export function InfoNote({ id, label, title, children }: Props) {
  return (
    <>
      <button
        type="button"
        className="info-button"
        aria-label={label}
        title={label}
        {...({ popovertarget: id } as Record<string, string>)}
      >
        <IconInfo size={15} />
      </button>
      <div id={id} popover="auto" className="note-pop" aria-labelledby={`${id}-title`}>
        <div className="note-pop__head">
          <p className="note-pop__title" id={`${id}-title`}>
            {title}
          </p>
          <button
            type="button"
            className="note-pop__close"
            aria-label="Tutup catatan"
            {...({ popovertarget: id, popovertargetaction: 'hide' } as Record<string, string>)}
          >
            <IconX size={14} />
          </button>
        </div>
        <div className="note-pop__body">{children}</div>
      </div>
    </>
  );
}