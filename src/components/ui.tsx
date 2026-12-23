import { useEffect, useRef, type ReactNode } from 'react';

export type IconName =
  | 'chat' | 'library' | 'bookmark' | 'bookmarkFilled' | 'chart' | 'settings' | 'sparkles' | 'upload' | 'download' | 'list'
  | 'mic' | 'send' | 'copy' | 'play' | 'close' | 'bolt' | 'check' | 'wave' | 'sun' | 'moon' | 'search' | 'plus' | 'flame'
  | 'trophy' | 'target' | 'refresh' | 'grid' | 'clock' | 'star' | 'chevron' | 'home' | 'headphones' | 'speaker' | 'translate'
  | 'pause' | 'back' | 'trash' | 'swap';

export function Icon({ name }: { name: IconName }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (name) {
    case 'chat': return <svg viewBox="0 0 24 24" {...stroke}><path d="M7 10h10M7 14h6" /><path d="M5 19l1.5-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-6 3Z" /></svg>;
    case 'library': return <svg viewBox="0 0 24 24" {...stroke}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></svg>;
    case 'bookmark': return <svg viewBox="0 0 24 24" {...stroke}><path d="M6 4h12v16l-6-4-6 4V4Z" /></svg>;
    case 'bookmarkFilled': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4V4Z" /></svg>;
    case 'chart': return <svg viewBox="0 0 24 24" {...stroke}><path d="M3 3v18h18" /><path d="M7 14l4-4 3 3 5-7" /></svg>;
    case 'settings': return <svg viewBox="0 0 24 24" {...stroke}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.04-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8.9 1.7 1.7 0 0 0 4.31 7l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" /></svg>;
    case 'sparkles': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 1.8 4.7L18.5 9l-4.7 1.3L12 15l-1.8-4.7L5.5 9l4.7-1.3L12 3Z" /><path d="m18.5 14 1 2.5L22 17.5l-2.5 1L18.5 21l-1-2.5L15 17.5l2.5-1 1-2.5Z" /></svg>;
    case 'upload': return <svg viewBox="0 0 24 24" {...stroke}><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M20 16.5v2.5A2 2 0 0 1 18 21H6a2 2 0 0 1-2-2v-2.5" /></svg>;
    case 'download': return <svg viewBox="0 0 24 24" {...stroke}><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M20 19.5V17a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2.5" /></svg>;
    case 'list': return <svg viewBox="0 0 24 24" {...stroke}><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></svg>;
    case 'mic': return <svg viewBox="0 0 24 24" {...stroke}><path d="M12 15a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" /><path d="M19 11a7 7 0 0 1-14 0" /><path d="M12 19v3" /></svg>;
    case 'send': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l1.8 6.5L15 12l-9.8 1.9-1.8 6.5Z" /></svg>;
    case 'copy': return <svg viewBox="0 0 24 24" {...stroke}><rect x="9" y="9" width="10" height="10" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>;
    case 'play': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 5 11 7-11 7V5Z" /></svg>;
    case 'close': return <svg viewBox="0 0 24 24" {...stroke}><path d="M18 6 6 18M6 6l12 12" /></svg>;
    case 'bolt': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>;
    case 'check': return <svg viewBox="0 0 24 24" {...stroke}><path d="m20 6-11 11-5-5" /></svg>;
    case 'wave': return <svg viewBox="0 0 24 24" {...stroke}><path d="M2 12c2 0 2-6 4-6s2 12 4 12 2-12 4-12 2 6 4 6 2-6 4-6" /></svg>;
    case 'sun': return <svg viewBox="0 0 24 24" {...stroke}><circle cx="12" cy="12" r="4" /><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>;
    case 'moon': return <svg viewBox="0 0 24 24" {...stroke}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>;
    case 'search': return <svg viewBox="0 0 24 24" {...stroke}><circle cx="11" cy="11" r="7" /><path d="m20 20-3-3" /></svg>;
    case 'plus': return <svg viewBox="0 0 24 24" {...stroke}><path d="M12 5v14M5 12h14" /></svg>;
    case 'flame': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3-1 5-2.5 6.5C8 10 7 11.5 7 14a5 5 0 0 0 10 0c0-2-1-3.7-2.3-5.2C13 7 13.5 4.5 12 2Zm0 17a3 3 0 0 1-3-3c0-1 .5-2 1.5-2.8.3 1 1 1.6 1.8 1.8 1-.4 1.5-1.3 1.3-2.4 1 .8 1.4 2 1.4 3.4a3 3 0 0 1-3 3Z" /></svg>;
    case 'trophy': return <svg viewBox="0 0 24 24" {...stroke}><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M16 5h3v2a3 3 0 0 1-3 3M8 5H5v2a3 3 0 0 0 3 3M12 13v4M9 21h6M10 17h4" /></svg>;
    case 'target': return <svg viewBox="0 0 24 24" {...stroke}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg>;
    case 'refresh': return <svg viewBox="0 0 24 24" {...stroke}><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" /></svg>;
    case 'swap': return <svg viewBox="0 0 24 24" {...stroke}><path d="M4 9h15l-4-4M20 15H5l4 4" /></svg>;
    case 'grid': return <svg viewBox="0 0 24 24" {...stroke}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
    case 'clock': return <svg viewBox="0 0 24 24" {...stroke}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'star': return <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.2l1-5.8L3.5 9.2l5.9-.9L12 3Z" /></svg>;
    case 'chevron': return <svg viewBox="0 0 24 24" {...stroke}><path d="m9 6 6 6-6 6" /></svg>;
    case 'home': return <svg viewBox="0 0 24 24" {...stroke}><path d="m4 11 8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8Z" /><path d="M10 20.5V14h4v6.5" /></svg>;
    case 'headphones': return <svg viewBox="0 0 24 24" {...stroke}><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><path d="M4 15.5A1.5 1.5 0 0 1 5.5 14H7v6H5.500A1.5 1.5 0 0 1 4 18.500v-3ZM20 15.500A1.5 1.5 0 0 0 18.5 14H17v6h1.500a1.5 1.5 0 0 0 1.5-1.500v-3Z" /></svg>;
    case 'speaker': return <svg viewBox="0 0 24 24" {...stroke}><path d="M5 9.500h3L12.5 6v12L8 14.500H5v-5Z" /><path d="M16 9a4.2 4.2 0 0 1 0 6M18.5 6.500a8 8 0 0 1 0 11" /></svg>;
    case 'translate': return <svg viewBox="0 0 24 24" {...stroke}><path d="M4 6h9M8.5 4v2M11 6c-.8 3.5-3.2 6.2-6.5 7.500M6 9c1 2 3 3.7 5.5 4.5" /><path d="m12.5 20 4-9 4 9M14 17h5" /></svg>;
    case 'pause': return <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg>;
    case 'back': return <svg viewBox="0 0 24 24" {...stroke}><path d="m15 6-6 6 6 6" /></svg>;
    case 'trash': return <svg viewBox="0 0 24 24" {...stroke}><path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7" /></svg>;
    default: return null;
  }
}

export function Ring({ value, color = 'var(--brand)', stroke = 9 }: { value: number; color?: string; stroke?: number }) {
  const radius = (100 - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const share = Math.max(0, Math.min(100, value)) / 100;
  return (
    <svg className="ring-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
      <circle
        cx="50" cy="50" r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={length} strokeDashoffset={length * (1 - share)} transform="rotate(-90 50 50)" className="ring-value"
      />
    </svg>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-ic"><Icon name={icon} /></div>
      <div className="empty-title">{title}</div>
      {children ? <div className="empty-desc">{children}</div> : null}
      {action ? <div className="empty-actions">{action}</div> : null}
    </div>
  );
}

export function ToggleRow({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="toggle-row">
      <div>
        <div className="t-label">{label}</div>
        {description ? <div className="t-desc">{description}</div> : null}
      </div>
      <button type="button" className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)} role="switch" aria-checked={checked} aria-label={label}>
        <i />
      </button>
    </div>
  );
}

/** Closers of the open dialogs, newest last, so Escape and the phone's back gesture close one at a time. */
const openDialogs: Array<() => void> = [];
export function closeTopDialog(): boolean {
  const close = openDialogs.at(-1);
  close?.();
  return Boolean(close);
}

export function Dialog({ title, onClose, side = false, wide = false, children }: { title: string; onClose: () => void; side?: boolean; wide?: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const closer = () => close.current();
    openDialogs.push(closer);
    panel.current?.focus();
    return () => {
      openDialogs.splice(openDialogs.indexOf(closer), 1);
      before?.focus?.();
    };
  }, []);
  return (
    <div className={`dialog-layer ${side ? 'side' : ''}`} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={panel} className={`dialog ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="btn-icon plain" onClick={onClose} aria-label="닫기"><Icon name="close" /></button>
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </div>
  );
}

/** A Japanese line with its reading under it; other languages show the line alone. */
export function Line({ text, reading, meaningKo }: { text: string; reading?: string; meaningKo?: string }) {
  return (
    <span className="line">
      <span className="line-text">{text}</span>
      {reading && reading !== text ? <span className="line-reading">{reading}</span> : null}
      {meaningKo ? <span className="line-ko">{meaningKo}</span> : null}
    </span>
  );
}
