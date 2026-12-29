export const storageKey = 'lnv-score-editor-v1';
export const figures = [
  { value: 1, name: 'Redonda', beats: '4 pulsos' },
  { value: 2, name: 'Blanca', beats: '2 pulsos' },
  { value: 4, name: 'Negra', beats: '1 pulso' },
  { value: 8, name: 'Corchea', beats: '½ pulso' },
  { value: 16, name: 'Semicorchea', beats: '¼ pulso' },
  { value: 32, name: 'Fusa', beats: '⅛ pulso' },
] as const;

export type Duration = typeof figures[number]['value'];

export function countWrittenChords(events: { kind: string; fromWriter?: boolean }[]): number {
  return events.filter(event => (event.kind === 'chord' && event.fromWriter !== false) || event.fromWriter === true).length;
}

export const progressionKey = storageKey + '-progresion';
export const progressionTransfer = 'lnv-progression-transfer';
export const meters = [
  { label:'4/4', length:32, pulse:8 },
  { label:'3/4', length:24, pulse:8 },
  { label:'2/4', length:16, pulse:8 },
  { label:'6/8', length:24, pulse:12 },
];

export const figureLengths = [32,24,16,12,8,4,2,1];

// The progression grid counts thirty-second notes, including dotted figures.
export function rhythmForLength(length: number) {
  const dotted = length === 24 || length === 12;
  return {
    duration: ((dotted ? 48 : 32) / length) as Duration,
    modifier: dotted ? 'Puntillo' as const : undefined,
  };
}
