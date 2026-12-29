import { figures, type Duration } from './score';

export const modifiers = ['Normal', 'Puntillo', 'Tresillo', 'Quintillo'] as const;
export type Modifier = typeof modifiers[number];
export type Figure = { duration: Duration; modifier?: Modifier; sextuplet?: boolean };
export const patterns = {
  Tresillo: [{duration:8, modifier:'Tresillo'}, {duration:8, modifier:'Tresillo'}, {duration:8, modifier:'Tresillo'}],
  Seisillo: Array.from({ length: 6 }, () => ({duration:16, sextuplet:true})),
  '4 semicorcheas': [{duration:16}, {duration:16}, {duration:16}, {duration:16}],
  Galopa: [{duration:8}, {duration:16}, {duration:16}],
  'Galopa inversa': [{duration:16}, {duration:16}, {duration:8}],
  'Síncopa': [{duration:16}, {duration:8}, {duration:16}],
  'Con puntillo': [{duration:8, modifier:'Puntillo'}, {duration:16}],
  Lombardo: [{duration:16}, {duration:8, modifier:'Puntillo'}],
} satisfies Record<string, Figure[]>;
export type Pattern = keyof typeof patterns;
export type Rhythm = Figure & { pattern?: Pattern };

// Integer units keep triplets, quintuplets and dotted figures exact in a 4/4 bar.
export const pulse = 240;
export const barLength = pulse * 4;
export function units(figure: Rhythm): number {
  if (figure.pattern) return pulse;
  const base = barLength / figure.duration;
  if (figure.modifier === 'Puntillo') return base * 1.5;
  if (figure.modifier === 'Tresillo' || figure.sextuplet) return base * 2 / 3;
  if (figure.modifier === 'Quintillo') return base * 4 / 5;
  return base;
}

export function rhythmName(rhythm: Rhythm): string {
  if (rhythm.pattern) return rhythm.pattern;
  const name = figures.find(figure => figure.value === rhythm.duration)!.name.toLowerCase();
  return rhythm.modifier && rhythm.modifier !== 'Normal' ? name + ' · ' + rhythm.modifier.toLowerCase() : name;
}

export function readRhythm(value: Partial<Rhythm>): Rhythm {
  const duration = figures.find(figure => figure.value === Number(value.duration))?.value ?? 4;
  const modifier = modifiers.find(item => item === value.modifier);
  const pattern = value.pattern && Object.prototype.hasOwnProperty.call(patterns, value.pattern) ? value.pattern : undefined;
  return { duration, modifier, pattern };
}
