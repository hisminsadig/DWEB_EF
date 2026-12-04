const icons = {
  heart: <>
    <path d="M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 0 0-7.1 7.1l1.3 1.3L12 21l7.1-7 1.3-1.3a5 5 0 0 0 0-7.1Z" />
    <path d="M4.5 12.5h3.2l1.6-3.4 3 6.5 1.7-3.1h5.5" />
  </>,
  oxygen: <>
    <path d="M12 3.2s5.6 5.3 5.6 10.1a5.6 5.6 0 0 1-11.2 0C6.4 8.5 12 3.2 12 3.2Z" />
    <path d="M9.3 13.8a2.7 2.7 0 0 0 2.7 2.7" />
  </>,
  temperature: <>
    <path d="M14 14.7V5a2 2 0 0 0-4 0v9.7a4 4 0 1 0 4 0Z" />
    <path d="M12 9.2v6.3" />
  </>,
  sleep: <>
    <path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6Z" />
    <path d="M16.5 4.5v2.2M15.4 5.6h2.2" />
  </>,
}

export default function MetricIcon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {icons[name] || icons.heart}
  </svg>
}
