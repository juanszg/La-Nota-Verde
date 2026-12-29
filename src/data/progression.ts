import { figureLengths, meters, rhythmForLength } from './score';
export { meters };
import { shapes, type Chord } from './strumming';
import { pitches } from '../scripts/chords';

export const families = [
  { label:'Mayores', suffix:'', low:[0,2,2,1,0,0], high:[-1,0,2,2,2,0] },
  { label:'Menores', suffix:'m', low:[0,2,2,0,0,0], high:[-1,0,2,2,1,0] },
  { label:'Séptima', suffix:'7', low:[0,2,0,1,0,0], high:[-1,0,2,0,2,0] },
  { label:'Menor 7', suffix:'m7', low:[0,2,0,0,0,0], high:[-1,0,2,0,1,0] },
  { label:'Mayor 7', suffix:'maj7', low:[0,2,1,1,0,-1], high:[-1,0,2,1,2,0] },
];
export const chordBank = families.map(family => pitches.map((pitch, root) => {
  const name = pitch + family.suffix;
  const low = (root - 4 + 12) % 12;
  const high = (root - 9 + 12) % 12;
  const shape = shapes[name as Chord];
  const frets = shape?.frets ?? (low < high ? family.low : family.high)
    .map(fret => fret < 0 ? -1 : fret + Math.min(low, high));
  return { name, frets };
}));
export const silence = { name:'Silencio', frets:[] };
export const durations = [
  { label:'Un compás', length:0 },
  { label:'Redonda', length:32 },
  { label:'Blanca con puntillo', length:24 },
  { label:'Blanca', length:16 },
  { label:'Negra con puntillo', length:12 },
  { label:'Negra', length:8 },
  { label:'Corchea', length:4 },
  { label:'Semicorchea', length:2 },
  { label:'Fusa', length:1 },
];
export type Slot = { name:string; length:number };
export const slotCount = 10;
export function chordFor(name: string) {
  return name === silence.name ? silence : chordBank.flat().find(chord => chord.name === name);
}

// Units are thirty-second notes. Split sustained chords at barlines, tying each string.
export function writeProgression(slots: (Slot | null)[], meter: typeof meters[number], tempo: number) {
  const bars: string[][] = [[]];
  const timeline: { index:number; start:number; length:number; frets:number[] }[] = [];
  let cursor = 0;
  function write(length: number, frets: number[], name = '') {
    while (length > 0) {
      if (cursor && cursor % meter.length === 0) bars.push([]);
      const space = meter.length - cursor % meter.length;
      const available = Math.min(length, space);
      const figure = figureLengths.find(value => value <= available)!;
      const notes = frets.flatMap((fret, i) => fret < 0 ? [] : [(name ? fret : '-') + '.' + (6 - i)]);
      const symbol = notes.length ? '(' + notes.join(' ') + ')' : 'r';
      const { duration, modifier } = rhythmForLength(figure);
      const effects = [name && frets.length ? 'ch "' + name + '"' : '', modifier === 'Puntillo' ? 'd' : ''].filter(Boolean);
      bars[bars.length - 1].push(symbol + '.' + duration + (effects.length ? ' {' + effects.join(' ') + '}' : ''));
      cursor += figure;
      length -= figure;
      name = '';
    }
  }
  slots.forEach((slot, index) => {
    if (!slot) return;
    const chord = chordFor(slot.name)!;
    const length = slot.length || meter.length;
    timeline.push({ index, start:cursor, length, frets:chord.frets });
    write(length, chord.frets, chord.name);
  });
  const total = cursor;
  if (cursor % meter.length) write(meter.length - cursor % meter.length, []);
  const tex = [
    '\\tempo ' + tempo, '\\ts ' + meter.label.replace('/', ' '),
    '\\track "Guitarra"', '\\staff { score tabs }', '\\tuning (E4 B3 G3 D3 A2 E2)',
    bars.map(bar => bar.join(' ')).join(' | '),
  ].join('\n');
  return { tex, timeline, total, bars:bars.length };
}
