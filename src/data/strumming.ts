// Strings run from low E to high E. A muted string has no fret or finger.
export const shapes = {
  G:  { frets: [3,2,0,0,0,3], fingers: [2,1,0,0,0,3] },
  D:  { frets: [-1,-1,0,2,3,2], fingers: [0,0,0,1,3,2] },
  Em: { frets: [0,2,2,0,0,0], fingers: [0,2,3,0,0,0] },
  C:  { frets: [-1,3,2,0,1,0], fingers: [0,3,2,0,1,0] },
  Am: { frets: [-1,0,2,2,1,0], fingers: [0,0,2,3,1,0] },
  Dm: { frets: [-1,-1,0,2,3,1], fingers: [0,0,0,2,3,1] },
  G7: { frets: [3,2,0,0,0,1], fingers: [3,2,0,0,0,1] },
  E:  { frets: [0,2,2,1,0,0], fingers: [0,2,3,1,0,0] },
  A:  { frets: [-1,0,2,2,2,0], fingers: [0,0,1,2,3,0] },
  B7: { frets: [-1,2,1,2,0,2], fingers: [0,2,1,3,0,4] },
  F:  { frets: [1,3,3,2,1,1], fingers: [1,3,4,2,1,1] },
};
export type Chord = keyof typeof shapes;
export const progressions: Chord[][] = [
  ['G','D','Em','C'], ['C','Am','Dm','G7'], ['E','A','B7','E'], ['Am','F','C','G'],
];
export const patterns = [
  { name:'Un rasgueo por compás', strokes:'↓·······' },
  { name:'Negras', strokes:'↓·↓·↓·↓·' },
  { name:'Corcheas', strokes:'↓↑↓↑↓↑↓↑' },
  { name:'Síncopa', strokes:'↓·↓↑·↑↓↑' },
];
