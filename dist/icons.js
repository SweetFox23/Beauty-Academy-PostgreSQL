const paths = {
  play: '<rect x="3" y="2" width="18" height="20" rx="1"/><path d="m9 7 7 5-7 5z"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-9 3v6m-2-2 2 2 2-2"/>',
  heart: '<path d="M12 21 3 12C-2 6 5 0 12 6c7-6 14 0 9 6Z"/>',
  star: '<path d="m12 1 3.3 7 7.7 1-5.6 5.4 1.4 7.6-6.8-3.7-6.8 3.7 1.4-7.6L1 9l7.7-1z"/>',
  cap: '<path d="m1 8 11-7 11 7-11 7Zm4 3v8q7 7 14 0v-8m4-3v13"/>',
  diamond: '<path d="M1 8 6 1h12l5 7-11 15Zm0 0h22M6 1l6 22 6-22"/>',
  users:
    '<circle cx="9" cy="6" r="4"/><path d="M1 21v-3a8 8 0 0 1 16 0v3Zm15-19a4 4 0 0 1 0 8m3 2a7 7 0 0 1 4 6v3h-4"/>',
  trophy:
    '<path d="M6 2h12v8a6 6 0 0 1-12 0Zm0 3H1v4a5 5 0 0 0 6 5m11-9h5v4a5 5 0 0 1-6 5m-5 2v7m-6 0h12"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 5.5V12l5 3"/>',
  fullscreen: '<path d="M2 8V2h6m8 0h6v6m0 8v6h-6m-8 0H2v-6"/>',
  volume:
    '<path d="M3 8h4l5-5v18l-5-5H3Zm13-2a8 8 0 0 1 0 12m3-15a12 12 0 0 1 0 18"/>',
  mute: '<path d="M3 8h4l5-5v18l-5-5H3Zm13 1 6 6m0-6-6 6"/>',
  plane:
    '<path fill="currentColor" stroke="none" d="m1 10 21-8-4 20-6-5-3 3v-5L19 5 7 13z"/>',
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>',
  vk: '<path fill="currentColor" stroke="none" d="M1 4h4c.6 5 3.5 8 4 8V4h4v8c1-1 3.5-4 4-8h5c0 3-2 6-4 8 2 1.5 4 4.5 4 7h-5c-.7-2.4-2.2-4.1-4-5v5h-1C5 19 1 13 1 4Z"/>',
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
