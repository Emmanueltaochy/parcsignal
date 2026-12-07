/** Pictos des bannières (SVG en trait, couleur héritée via currentColor). */
const s = (body: string, vb = "0 0 48 48") =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  calendar: s(
    `<rect x="6" y="10" width="36" height="32" rx="4"/><path d="M6 19h36M15 5v9M33 5v9"/><path d="M13 26h4M22 26h4M31 26h4M13 34h4M22 34h4M31 34h4" stroke-width="3.6"/>`,
  ),
  gauge: s(`<path d="M8 34a17 17 0 1 1 32 0"/><path d="M24 30l8-11"/><circle cx="24" cy="31" r="3"/><path d="M12 22l3 2M24 13v4M36 22l-3 2"/>`),
  engine: s(
    `<path d="M10 18h6l3-4h10l3 4h4v6h4v-4h3v14h-3v-4h-4v6h-5l-4 4H16l-3-5h-3z"/><path d="M4 22v10M4 27h6"/>`,
  ),
  gearbox: s(`<circle cx="12" cy="10" r="3"/><circle cx="24" cy="10" r="3"/><circle cx="36" cy="10" r="3"/><circle cx="12" cy="38" r="3"/><circle cx="24" cy="38" r="3"/><path d="M12 13v22M24 13v22M36 13v11H12"/>`),
  fuel: s(`<rect x="8" y="8" width="20" height="34" rx="3"/><path d="M8 20h20M28 16l7 5v15a3 3 0 0 0 6 0V18l-5-6"/><path d="M5 42h26"/>`),
  seat: s(`<path d="M18 6c4 0 5 3 4 7l-3 13h12c3 0 4 2 4 4v2"/><path d="M14 16l-3 15c-1 4 1 7 5 7h17"/><path d="M33 34l4 8"/>`),
  check: s(`<circle cx="24" cy="24" r="18"/><path d="M15 24l6 6 12-13" stroke-width="4"/>`),
  euro: s(`<circle cx="24" cy="24" r="18"/><path d="M31 16a10 10 0 1 0 0 16M12 21h14M12 27h14"/>`),
  pin: s(`<path d="M24 44s14-13 14-24a14 14 0 0 0-28 0c0 11 14 24 14 24z"/><circle cx="24" cy="20" r="5"/>`),
  phone: s(`<path d="M14 6l6 9-4 4c2 5 6 9 11 11l4-4 9 6-3 7c-15 1-30-14-29-29z"/>`),
  clock: s(`<circle cx="24" cy="24" r="18"/><path d="M24 13v12l8 5"/>`),
};

export type IconName = keyof typeof ICONS;
