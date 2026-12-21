// ไอคอนเส้น ใช้ currentColor
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  home: svg('<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>'),
  history: svg('<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>'),
  finance: svg('<path d="M3 7h18v12H3zM3 11h18M7 15h3"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
};
