const paths = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zm4 4h4',
  chevron: 'm9 6 6 6-6 6', down: 'm6 9 6 6 6-6', plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M18 6 6 18',
  export: 'M12 15V4m0 0-4 4m4-4 4 4M5 14v6h14v-6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', pause: 'M7 5v14M17 5v14', play: 'm7 5 12 7-12 7z',
  edit: 'M4 20h4L19 9l-4-4L4 16zm10-14 4 4', trash: 'M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13',
  wallet: 'M4 7h16v12H4zm0 0 12-3v3m0 6h.1',
  briefcase: 'M4 8h16v11H4zm5 0V5h6v3', split: 'M6 4v5c0 4 12 3 12 7v4M18 4v5c0 4-12 3-12 7v4', upload: 'M12 16V5m0 0-4 4m4-4 4 4M5 19h14',
  plane: 'm3 13 18-9-6 17-3-7z', pulse: 'M3 12h4l2-6 4 12 2-6h6', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 21c0-8 14-8 14 0',
};
export const Icon = ({ n, size = 18 }: { n: keyof typeof paths; size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[n]} /></svg>;
