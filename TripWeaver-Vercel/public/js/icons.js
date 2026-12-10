// Hand-drawn line icons on a 24px grid, plus colour weather symbols on a 48px grid.
import { raw } from './ui.js';

const P = {
  plan: '<path d="M4 7c3-3 5 3 8 0s5-3 8 0"/><path d="M4 12c3-3 5 3 8 0s5-3 8 0"/><path d="M4 17c3-3 5 3 8 0s5-3 8 0"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  plane: '<path d="M10.5 3.5c.6-.9 2.4-.9 3 0 .4.6.5 1.4.5 2.2V9l7 4.5v2L14 13.5V18l2.5 2v1.5L12 20.5l-4.5 1V20l2.5-2v-4.5L3 15.5v-2L10 9V5.7c0-.8.1-1.6.5-2.2z"/>',
  bed: '<path d="M3 18V6"/><path d="M3 14h18v4"/><path d="M21 14v-2.5A3.5 3.5 0 0 0 17.5 8H11v6"/><circle cx="7" cy="10.5" r="2"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="13.5" r=".8" fill="currentColor"/><circle cx="15" cy="13.5" r=".8" fill="currentColor"/>',
  cloudsun: '<path d="M8 16.5h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-.9A4 4 0 0 0 8 16.5z"/><path d="M5 5.5 4 4.5M9.5 3V2M2.5 9.5h-1"/>',
  suitcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="m9 21 2.5-6 2.5 2v4M10 9.5l3-1.5 2.5 3.5H18M13 8l-1.5 6.5M10 9.5 7.5 13"/>',
  car: '<path d="M4 16v-4l2-5h12l2 5v4"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/>',
  bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 21v-3M16 21v-3"/><circle cx="8.5" cy="14.5" r=".8" fill="currentColor"/><circle cx="15.5" cy="14.5" r=".8" fill="currentColor"/>',
  boat: '<path d="M3 17c2 2 4 2 6 0s4-2 6 0 4 2 6 0"/><path d="M5 14 4 10h16l-2 4M12 10V3l5 4h-5"/>',
  ship: '<path d="M3 18c2 2 4 2 6 0s4-2 6 0 4 2 6 0"/><path d="M4.5 15 3 11h18l-1.5 4M7 11V7h10v4M10 7V4h4v3"/>',
  alert: '<path d="M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"/><path d="M12 10v4M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkcircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  home: '<path d="M4 11 12 4l8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
  sparkle: '<path d="M12 3c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/><path d="M19 15c.3 1.7 1 2.4 2.7 2.7-1.7.3-2.4 1-2.7 2.7-.3-1.7-1-2.4-2.7-2.7 1.7-.3 2.4-1 2.7-2.7z"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  phone: '<path d="M5 4h4l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9S9.5 5.8 12 3z"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
  euro: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5a4 4 0 1 0 0 7M7 11h6M7 13.5h5"/>',
  hotel: '<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16M2 21h20M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2"/>',
  // activities
  aurora: '<path d="M3 20c1-6 3-11 5-14 1 4 1 8 0 14M10 20c.5-5 2-9.5 4-13 .8 4 .6 8.5-.5 13M16 20c.6-4 1.8-7.5 3.5-10 .5 3 .3 6.5-.5 10"/>',
  husky: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5.5 2.8-5.5 5 0 1.6 1.2 2.5 2.6 2.5 1.2 0 1.9-.6 2.9-.6s1.7.6 2.9.6c1.4 0 2.6-.9 2.6-2.5 0-2.2-2.5-5-5.5-5z"/>',
  whale: '<path d="M3 13c2 4 6 6 10 6 4.5 0 7-2.5 7-5.5 0-2-1-3-2.5-3S15 11 14 12c-1.5 1.5-4 1.5-6 0-1.5-1.2-3.5-1.5-5 1z"/><path d="M17.5 10.5c0-2 1-3.5 3-4-1 1.5-1 2.5-1 3.5"/><circle cx="8" cy="14.5" r=".8" fill="currentColor"/>',
  hike: '<path d="m2 20 7-11 4 6 3-4 6 9z"/><path d="M13 9V3l4 1.5L13 6"/>',
  ski: '<path d="M4 19 20 9M6 21 21 12"/><path d="M8 4l3 9M14 3l1 8"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"/>',
  reindeer: '<path d="M9 21v-4l-2-3c0-2 1.5-3 3-3h4c1.5 0 3 1 3 3l-2 3v4"/><path d="M9 11 6 8V4M6 8 4 6M15 11l3-3V4M18 8l2-2M10 6V4M14 6V4"/>',
  snowmobile: '<path d="M3 18h13l5-3"/><path d="M5 18v-3l3-4h6l3 4H5M10 11V8h3"/><path d="M2 21h17"/>',
  crab: '<path d="M8 13c0-2.2 1.8-4 4-4s4 1.8 4 4-1.8 4-4 4-4-1.8-4-4z"/><path d="M8 12 4 9l1-4M16 12l4-3-1-4M8 15l-4 2M16 15l4 2M9 17l-2 3M15 17l2 3"/>',
  kayak: '<path d="M2 15c4 2 16 2 20 0-4-2-16-2-20 0z"/><path d="M5 20 19 6M17 4l3 3M7 22l-3-3"/>',
  museum: '<path d="M3 9 12 4l9 5M4 9h16M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',
  city: '<path d="M3 21V10l5-3v14M8 21V4h8v17M16 21V9l5 3v9M2 21h20M11 8h2M11 12h2M11 16h2"/>',
  cablecar: '<path d="M2 5l20-2M12 4v5"/><rect x="6" y="9" width="12" height="10" rx="3"/><path d="M6 13h12M10 9v4M14 9v4"/>',
  dinner: '<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5a2 2 0 0 0 2 2M9 3v5a2 2 0 0 1-2 2M17 21V3c-2 1.5-3 4-3 7v3h3"/>',
  lunch: '<path d="M3 12h18a9 9 0 0 1-18 0zM8 8c0-1.5 1-2 1-3.5M12 8c0-1.5 1-2 1-3.5M16 8c0-1.5 1-2 1-3.5"/>',
  cafe: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3c0 1.5 1 2 1 3.5M12 3c0 1.5 1 2 1 3.5"/>',
  bar: '<path d="M6 4h12l-1.5 6a4.5 4.5 0 0 1-9 0zM12 15v5M8.5 20h7"/>',
  sauna: '<path d="M3 21h18M5 21v-6h14v6M8 11c0-1.5 1.2-2 1.2-3.5S8 5.5 8 4M12 11c0-1.5 1.2-2 1.2-3.5S12 5.5 12 4M16 11c0-1.5 1.2-2 1.2-3.5S16 5.5 16 4"/>',
  spa: '<path d="M12 20c-4 0-8-2.5-8-7 3 0 6 1.5 8 4 2-2.5 5-4 8-4 0 4.5-4 7-8 7z"/><path d="M12 17c-1.5-2-2-4.2-2-6 0-2.2 1-4.4 2-6 1 1.6 2 3.8 2 6 0 1.8-.5 4-2 6z"/>',
  swim: '<path d="M2 17c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3.5 1.5 5 0 3.5-1.5 5 0M2 21c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3.5 1.5 5 0 3.5-1.5 5 0"/><circle cx="16" cy="6" r="2"/><path d="m6 14 4-5 3 2.5 3-2"/>',
  dive: '<path d="M3 9h18v3a3 3 0 0 1-3 3h-3l-1.5-2h-3L9 15H6a3 3 0 0 1-3-3z"/><path d="M19 9V4M7 19c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0"/>',
  wake: '<path d="M2 18c3 2 6 2 9 0s6-2 9 0M5 14l12-4"/><circle cx="12" cy="5" r="1.8"/><path d="M11 7l-1 4 3 1"/>',
  bowling: '<circle cx="9" cy="14" r="6"/><circle cx="7.5" cy="12" r=".8" fill="currentColor"/><circle cx="10" cy="11.5" r=".8" fill="currentColor"/><path d="M17 3c-1.2 0-2 1-2 2.3 0 1 .5 1.6.5 2.4-.3.8-1.5 2-1.5 4.3 0 3.5 1.5 9 3 9s3-5.5 3-9c0-2.3-1.2-3.5-1.5-4.3 0-.8.5-1.4.5-2.4C19 4 18.2 3 17 3z"/>',
  fish: '<path d="M3 12c3-4 7-5.5 11-5.5 3 0 5.5 2 7 5.5-1.5 3.5-4 5.5-7 5.5-4 0-8-1.5-11-5.5zM3 12l-1-4M3 12l-1 4"/><circle cx="16" cy="11" r=".8" fill="currentColor"/>',
  bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="m6 16 4-7h6l2 7M10 9 8.5 6H6M14 6h2.5l-2.5 3"/>',
  climb: '<path d="M2 21 10 7l3 5 3-3 6 12z"/><path d="M10 7 8 3M13 12l-2 2"/>',
  raft: '<path d="M2 17c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3.5 1.5 5 0 3.5-1.5 5 0"/><path d="M4 13h16l-2 2.5H6zM9 13V9M15 13V9M7 9h10"/>',
  glacier: '<path d="m2 20 5-9 3 4 4-10 8 15z"/><path d="m11.5 11 1 2 1.5-1M5.5 15 7 13"/>',
  glass: '<path d="M7 3h10v4a5 5 0 0 1-10 0zM12 12v8M8 21h8"/>',
  bag: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  church: '<path d="M12 2v4M10 4h4M6 21v-8l6-5 6 5v8M3 21h18M10 21v-4a2 2 0 0 1 4 0v4"/>',
  binoculars: '<circle cx="6.5" cy="15.5" r="3.5"/><circle cx="17.5" cy="15.5" r="3.5"/><path d="M10 15.5h4M5 12l2-7h3l1 7M19 12l-2-7h-3l-1 7"/>',
  igloo: '<path d="M3 19a9 9 0 0 1 18 0zM3 19h18M9 19v-3a3 3 0 0 1 6 0v3M6 13h12M9 9.5l1 3.5M15 9.5l-1 3.5"/>',
  beach: '<path d="M4 20h16M12 20 15 9"/><path d="M5 10a10 7 0 0 1 17 3z"/>',
  golf: '<path d="M8 21V3l9 4-9 4"/><path d="M4 21h12"/>',
  zoo: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5.5 2.8-5.5 5 0 1.6 1.2 2.5 2.6 2.5 1.2 0 1.9-.6 2.9-.6s1.7.6 2.9.6c1.4 0 2.6-.9 2.6-2.5 0-2.2-2.5-5-5.5-5z"/>',
  rest: '<path d="M3 18V8M3 14h18v4M7 11h4"/><path d="M14 6h4l-4 4h4"/>',
  checkin: '<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16M2 21h20M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2"/>',
  air: '<path d="M10.5 3.5c.6-.9 2.4-.9 3 0 .4.6.5 1.4.5 2.2V9l7 4.5v2L14 13.5V18l2.5 2v1.5L12 20.5l-4.5 1V20l2.5-2v-4.5L3 15.5v-2L10 9V5.7c0-.8.1-1.6.5-2.2z"/>',
  rail: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M9 21l1.5-4M15 21l-1.5-4"/>',
  water: '<path d="M3 17c2 2 4 2 6 0s4-2 6 0 4 2 6 0"/><path d="M5 14 4 10h16l-2 4M12 10V3l5 4h-5"/>',
  tram: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 3h6M12 3v3M9 21l1-3M15 21l-1-3M6 12h12"/>'
};
Object.assign(P, {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 14.5h2M6 6l9-3 1.5 3"/>',
  list: '<path d="m4 6 1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>',
  wave: '<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 11 3.5 3.5 0 0 0 7 18z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>',
  mobile: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  chat: '<path d="M5 18.5 3.5 21l.5-4A8 8 0 1 1 8 19.6a8 8 0 0 1-3-1.1z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>'
});
P.metro = P.tram; P.coach = P.bus; P.foot = P.walk; P.drive = P.car; P.transit = P.train; P.unknown = P.map;

export function icon(name, cls = 'icon') {
  const body = P[name] || P.pin;
  return raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`);
}

// ---- weather symbols (colour) ----
const C = { sun: '#f2b14c', sunCore: '#f7c56b', moon: '#9fb3d6', cloud: '#c3cfd9', cloudDark: '#9aa9b6', rain: '#2a78d6', snow: '#6f8fc4', bolt: '#e6a100', fog: '#9aa9b6' };
const sunG = (cx, cy, r) => `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.sun}"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${cx + Math.cos(a) * (r + 3)}" y1="${cy + Math.sin(a) * (r + 3)}" x2="${cx + Math.cos(a) * (r + 6.5)}" y2="${cy + Math.sin(a) * (r + 6.5)}" stroke="${C.sun}" stroke-width="2.6" stroke-linecap="round"/>`; }).join('')}</g>`;
const moonG = (cx, cy, r) => `<path d="M${cx + r * 0.3} ${cy - r}a${r} ${r} 0 1 0 ${r * 0.8} ${r * 1.55}A${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.3} ${cy - r}z" fill="${C.moon}"/>`;
const horizonSun = (cx, cy, r) => `<g><path d="M${cx - r} ${cy}a${r} ${r} 0 0 1 ${2 * r} 0z" fill="${C.sun}"/><line x1="${cx - r - 6}" y1="${cy + 1.5}" x2="${cx + r + 6}" y2="${cy + 1.5}" stroke="${C.cloudDark}" stroke-width="2.4" stroke-linecap="round"/></g>`;
const cloudG = (x, y, s = 1, fill = C.cloud) => `<path transform="translate(${x} ${y}) scale(${s})" d="M10 26h20a7 7 0 0 0 .8-13.95A10 10 0 0 0 11.4 13 6.5 6.5 0 0 0 10 26z" fill="${fill}"/>`;
const drops = (n, y = 35) => Array.from({ length: n }, (_, i) => { const x = 24 - (n - 1) * 4.5 + i * 9; return `<path d="M${x} ${y}l-2.2 5" stroke="${C.rain}" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
const flakes = (n, y = 38) => Array.from({ length: n }, (_, i) => { const x = 24 - (n - 1) * 4.5 + i * 9; return `<circle cx="${x}" cy="${y + (i % 2) * 3}" r="2.1" fill="${C.snow}"/>`; }).join('');

export function wx(sym, cls = 'wx-ico') {
  const ic = sym?.icon || 'cloud';
  const v = sym?.variant || 'day';
  const celest = (x, y, r) => v === 'night' ? moonG(x, y, r) : v === 'polartwilight' ? horizonSun(x, y + 4, r) : sunG(x, y, r);
  let g = '';
  switch (ic) {
    case 'clear': g = v === 'night' ? moonG(24, 24, 11) : v === 'polartwilight' ? horizonSun(24, 30, 11) : sunG(24, 24, 9); break;
    case 'fair': g = celest(18, 17, 7) + cloudG(10, 14, 0.85); break;
    case 'partly': g = celest(16, 15, 7) + cloudG(8, 12, 1.05); break;
    case 'cloud': g = cloudG(2, 4, 0.75, C.cloudDark) + cloudG(6, 10, 1.05); break;
    case 'fog': g = cloudG(6, 4, 1) + `<path d="M8 36h32M12 41h24" stroke="${C.fog}" stroke-width="2.6" stroke-linecap="round"/>`; break;
    case 'rain-light': g = cloudG(6, 4, 1.05) + drops(2); break;
    case 'rain': g = cloudG(6, 4, 1.05, C.cloudDark) + drops(3); break;
    case 'rain-heavy': g = cloudG(6, 4, 1.05, '#7f8f9d') + drops(4); break;
    case 'sleet': g = cloudG(6, 4, 1.05) + `<path d="M19 35l-2.2 5" stroke="${C.rain}" stroke-width="2.6" stroke-linecap="round"/><circle cx="29" cy="39" r="2.1" fill="${C.snow}"/>`; break;
    case 'snow-light': g = cloudG(6, 4, 1.05) + flakes(2); break;
    case 'snow': g = cloudG(6, 4, 1.05, C.cloudDark) + flakes(3); break;
    case 'snow-heavy': g = cloudG(6, 4, 1.05, '#7f8f9d') + flakes(4); break;
    case 'thunder': g = cloudG(6, 4, 1.05, '#7f8f9d') + `<path d="M25 30l-5 8h5l-3 7 8-10h-5l3-5z" fill="${C.bolt}"/>`; break;
    case 'climate': g = `<rect x="9" y="10" width="30" height="29" rx="5" fill="none" stroke="${C.cloudDark}" stroke-width="2.4"/><path d="M9 18h30M17 7v6M31 7v6" stroke="${C.cloudDark}" stroke-width="2.4" stroke-linecap="round"/><path d="M15 32c3-6 6-6 9-2s6 3 9-3" fill="none" stroke="${C.sun}" stroke-width="2.6" stroke-linecap="round"/>`; break;
    default: g = cloudG(6, 10, 1.05);
  }
  return raw(`<svg class="${cls}" viewBox="0 0 48 48" role="img" aria-label="${(sym?.label || 'weather').replace(/"/g, '')}">${g}</svg>`);
}
