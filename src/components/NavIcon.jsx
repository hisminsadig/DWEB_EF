const icons = {
  dashboard: <>
    <path d="M3.5 10.6 12 3.5l8.5 7.1" />
    <path d="M5.8 9.4V20a.9.9 0 0 0 .9.9h10.6a.9.9 0 0 0 .9-.9V9.4" />
    <path d="M9.6 20.9v-5.2h4.8v5.2" />
  </>,
  register: <>
    <rect x="5.5" y="4.5" width="13" height="16" rx="2.2" />
    <path d="M9 4.5V3.2h6v1.3" />
    <path d="M12 9.2v5.6M9.2 12h5.6" />
  </>,
  care: <>
    <path d="M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 0 0-7.1 7.1l1.3 1.3L12 21l7.1-7 1.3-1.3a5 5 0 0 0 0-7.1Z" />
    <path d="M4.6 12.5h3.1l1.6-3.4 3 6.5 1.7-3.1h5.5" />
  </>,
  history: <>
    <path d="M3.7 12a8.3 8.3 0 1 0 2.4-5.9" />
    <path d="M3.4 3.7V8h4.3" />
    <path d="M12 7.9V12l2.8 1.7" />
  </>,
  guidance: <>
    <path d="M12 3.2a6.8 6.8 0 0 0-4.2 12.1c.8.6 1.2 1.3 1.3 2.1h5.8c.1-.8.5-1.5 1.3-2.1A6.8 6.8 0 0 0 12 3.2Z" />
    <path d="M9.3 20.6h5.4M9.1 17.4h5.8M12 7.2v5M9.5 9.7h5" />
  </>,
  risks: <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.2v5.2M12 16.3h.01" />
    <path d="M4.9 8.2h14.2M4.9 15.8h14.2" />
  </>,
  crew: <>
    <circle cx="9.1" cy="8.4" r="3.1" />
    <path d="M3.5 19.6a5.6 5.6 0 0 1 11.2 0" />
    <path d="M16.4 6.1a3 3 0 0 1 0 5.8" />
    <path d="M17.8 14.7a5 5 0 0 1 3 4.5" />
  </>,
  users: <>
    <circle cx="10.1" cy="8.2" r="3.3" />
    <path d="M4.1 19.8a6 6 0 0 1 12 0" />
    <path d="m16.4 12.5 1.9 1.9 3.2-3.5" />
  </>,
  settings: <>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
  </>,
}

export default function NavIcon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {icons[name] || icons.dashboard}
  </svg>
}
