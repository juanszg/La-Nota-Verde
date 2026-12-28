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
