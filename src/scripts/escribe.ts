import { drawFretboard, drawPiano, octaved, pitches, recognizeChord, tuning } from './chords';
import { loadSamples, playSample, type Instrument } from './score-instruments';
import type * as alphaTab from '@coderline/alphatab';

import { countWrittenChords, figureLengths, meters, progressionKey, progressionTransfer, rhythmForLength, storageKey, type Duration } from '../data/score';
import { pulse, units, patterns, readRhythm, rhythmName, type Rhythm } from '../data/rhythm';
type Position = { string: number; fret: number };
type Entry = Rhythm & (
  | ({ kind: 'note'; fromWriter?: boolean } & Position)
  | { kind: 'chord'; notes: Position[]; fromWriter?: boolean }
  | { kind: 'rest' }
);
type WrittenEntry = Entry & { sourceIndex?: number; tie?: 'start' | 'stop' | 'continue'; remainder?: number };
type Project = { format: 'la-nota-verde-score'; version: 1; title: string; tempo: number; meter?: string; events: Entry[] };

const noteNames = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const stringNames: Record<number, string> = { 1:'1.ª Mi', 2:'2.ª Si', 3:'3.ª Sol', 4:'4.ª Re', 5:'5.ª La', 6:'6.ª Mi' };
const titleInput = document.querySelector<HTMLInputElement>('#score-title')!;
const progressionMode = new URLSearchParams(location.search).get('progresion') === '1';
const projectKey = progressionMode ? progressionKey : storageKey;
const tempoInput = document.querySelector<HTMLInputElement>('#score-tempo')!;
const list = document.querySelector<HTMLOListElement>('#note-list')!;
const notationButton = document.querySelector<HTMLButtonElement>('#sequence-notation')!;
const collapseButton = document.querySelector<HTMLButtonElement>('#toggle-measures')!;
const collapsedMeasures = new Set<number>();
const openDescriptions = new Set<number>();
let americanOnly = false;
const count = document.querySelector<HTMLElement>('#note-count')!;
const empty = document.querySelector<HTMLElement>('#empty-sequence')!;
const status = document.querySelector<HTMLElement>('#editor-status')!;
const paperTitle = document.querySelector<HTMLElement>('#paper-title')!;
const preview = document.querySelector<HTMLElement>('#score-preview')!;
const fileInput = document.querySelector<HTMLInputElement>('#score-file')!;
const playButtons = document.querySelectorAll<HTMLButtonElement>('[data-play-score]');
const stopButton = document.querySelector<HTMLButtonElement>('#stop-score')!;
const instrument = document.querySelector<HTMLSelectElement>('#score-instrument')!;
const goToEntry = document.querySelector<HTMLButtonElement>('#go-to-entry');
const playPosition = document.querySelector<HTMLElement>('#play-position')!;
const addNoteButton = document.querySelector<HTMLButtonElement>('#add-note')!;
const addRestButton = document.querySelector<HTMLButtonElement>('#add-rest')!;
const cancelEditButton = document.querySelector<HTMLButtonElement>('#cancel-edit')!;
const editHint = document.querySelector<HTMLElement>('#edit-hint')!;
const barWarning = document.querySelector<HTMLElement>('#bar-warning')!;
const insertAtEndButton = document.querySelector<HTMLButtonElement>('#insert-at-end')!;
const entryControls = document.querySelector<HTMLElement>('#note-entry-controls')!;
const chordLink = document.querySelector<HTMLElement>('#return-to-chord');
const editBoard = document.querySelector<HTMLElement>('#edit-board')!;
const editGrid = editBoard.querySelector<HTMLElement>('.writer-board-grid')!;
const total = document.querySelector<HTMLElement>('#rhythm-total')!;
const soundButton = document.querySelector<HTMLButtonElement>('#entry-sound')!;
const undoButton = document.querySelector<HTMLButtonElement>('#undo-entry')!;
const noteCard = document.querySelector<HTMLElement>('#nota')!;
const chordCard = document.querySelector<HTMLElement>('#acorde')!;
const fretInput = noteCard.querySelector<HTMLInputElement>('.fret')!;
const piano = chordCard.querySelector<HTMLElement>('#edit-piano')!;
const keys = piano.querySelector<HTMLElement>('.writer-keys')!;
const instruments = [...chordCard.querySelectorAll<HTMLButtonElement>('[data-instrument]')];
const pianoScroll = piano.querySelector<HTMLElement>('.writer-piano')!;
const pianoMessage = piano.querySelector<HTMLElement>('#piano-message')!;
const shifts = [...piano.querySelectorAll<HTMLButtonElement>('[data-shift]')];
let pianoSelected = false;

function updateNavigation(): void {
  shifts[0].disabled = pianoScroll.scrollLeft <= 1;
  shifts[1].disabled = pianoScroll.scrollLeft + pianoScroll.clientWidth >= pianoScroll.scrollWidth - 1;
}
pianoScroll.addEventListener('scroll', updateNavigation);
shifts.forEach(button => button.addEventListener('click', () => {
  pianoScroll.scrollBy({ left: Number(button.dataset.shift) * pianoScroll.clientWidth * .8 });
}));

function centerPiano(): void {
  const sounding = chordNotes().map(pitch);
  const middle = sounding.length ? (Math.min(...sounding) + Math.max(...sounding)) / 2 : 48;
  const key = keys.querySelector<HTMLElement>('[data-midi="' + Math.round(middle) + '"]')!;
  pianoScroll.scrollLeft = key.offsetLeft + key.offsetWidth / 2 - pianoScroll.clientWidth / 2;
  updateNavigation();
}
instruments.forEach(button => button.addEventListener('click', () => {
  pianoSelected = button.dataset.instrument === 'piano';
  instruments.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
  paintChord();
  if (pianoSelected) centerPiano();
}));
const quick = chordCard.querySelector<HTMLInputElement>('.quick')!;
const cells = [...chordCard.querySelectorAll<HTMLInputElement>('.tab input')];
const addChordButton = chordCard.querySelector<HTMLButtonElement>('.add')!;
const warning = document.querySelector<HTMLElement>('#edit-warning')!;
let activeString = 1;

const practices: Record<string, { title: string; tempo: number; events: Entry[] }> = {
  warmup: {
    title: 'Calentamiento cromático', tempo: 76,
    events: [6, 5, 4, 3, 2, 1].flatMap((string) => [1, 2, 3, 4].map((fret) => ({ kind: 'note' as const, string, fret, duration: 4 as const }))),
  },
  pentatonic: {
    title: 'Pentatónica de La menor', tempo: 82,
    events: [[5,0],[5,3],[4,0],[4,2],[3,0],[3,2],[2,1],[2,3],[1,0],[1,3],[1,5],[1,3],[1,0],[2,3],[2,1],[3,2],[3,0],[4,2],[4,0],[5,3],[5,0]]
      .map(([string, fret], index) => ({ kind: 'note' as const, string, fret, duration: index === 10 ? 2 as const : 4 as const })),
  },
  reading: {
    title: 'Lectura en Mi mayor', tempo: 72,
    events: [
      {kind:'note',string:1,fret:0,duration:4},{kind:'note',string:1,fret:2,duration:4},
      {kind:'note',string:1,fret:4,duration:2},{kind:'note',string:1,fret:5,duration:8},
      {kind:'note',string:1,fret:7,duration:8},{kind:'note',string:1,fret:9,duration:4},
      {kind:'note',string:1,fret:11,duration:2},{kind:'note',string:1,fret:12,duration:4},
      {kind:'rest',duration:4},{kind:'note',string:1,fret:11,duration:8},
      {kind:'note',string:1,fret:9,duration:8},{kind:'note',string:1,fret:7,duration:2},
      {kind:'note',string:1,fret:5,duration:4},{kind:'note',string:1,fret:4,duration:4},
      {kind:'note',string:1,fret:2,duration:2},{kind:'note',string:1,fret:0,duration:1},
    ],
  },
};

let project: Project = { format: 'la-nota-verde-score', version: 1, title: 'Mi primera idea', tempo: 88, events: [] };
const sequenceHistory: Entry[][] = [];
function rememberSequence(): void {
  openDescriptions.clear();
  sequenceHistory.push([...project.events]);
  if (sequenceHistory.length > 256) sequenceHistory.shift();
}
let activeScore: alphaTab.model.Score | null = null;
let writtenBars: WrittenEntry[][] = [];
let selectedEntry: number | null = null;
let pendingScroll = false;
let imported = false;
let editingIndex: number | null = null;
let insertionIndex: number | null = null;
let audio: AudioContext | null = null;
let renderTimer = 0;
type ScorePoint = { bar: number; beat: number };
type PlaybackStep = ScorePoint & { time: number };
type Playback = {
  context: AudioContext;
  outputs: Record<Instrument, GainNode>;
  frame: number;
  paused: boolean;
  step?: PlaybackStep;
  line?: number;
};
let startPoint: ScorePoint | null = null;
let playback: Playback | null = null;
const fontDirectory = new URL(import.meta.env.BASE_URL + 'font/', window.location.origin).toString();
let api: alphaTab.AlphaTabApi | undefined;
let notation: typeof alphaTab | undefined;
async function initScore(): Promise<void> {
  try {
    notation = await import('@coderline/alphatab');
    api = new notation.AlphaTabApi(preview, { core: { useWorkers: false, fontDirectory, enableLazyLoading: false, includeNoteBounds: true } });
    api.scoreLoaded.on((score) => {
      activeScore = score;
      if (!imported) status.textContent = 'Partitura y tablatura listas. Tus cambios quedan guardados en este navegador.';
    });
    api.postRenderFinished.on(() => {
      if (playback?.step || startPoint || selectedEntry !== null) highlightEntry();
    });
    api.error.on((error) => { status.textContent = 'No se pudo representar el archivo: ' + error.message; });
    api.tex(texFor(project, writtenBars));
  } catch {
    preview.textContent = 'No se pudo cargar la vista de la partitura. Puedes seguir editando y guardar tu proyecto.';
  }
}

function pitch(note: Position): number {
  return tuning[6 - note.string] + note.fret;
}
function nameOf(entry: Entry): string {
  if (entry.kind === 'rest') return 'Silencio';
  const notes = entry.kind === 'chord' ? entry.notes : [entry];
  return notes.map(note => {
    const midi = pitch(note);
    return noteNames[midi % 12] + (Math.floor(midi / 12) - 1);
  }).join(' · ');
}
function expand(entry: Entry): Entry[] {
  if (!entry.pattern) return [entry];
  return patterns[entry.pattern].map(figure => ({
    ...entry, pattern: undefined, modifier: undefined, ...figure,
  }));
}
function addRests(target: WrittenEntry[], remaining: number): void {
  if (!remaining) return;
  const rests: Rhythm[] = [];
  for (const duration of [1,2,4,8,16,32] as const) {
    rests.push({ duration });
    if (remaining % tick) rests.push({ duration, modifier:'Tresillo' }, { duration, modifier:'Quintillo' });
    else if (duration === 2 || duration === 4) rests.push({ duration, modifier:'Puntillo' });
  }
  rests.sort((a,b) => units(b) - units(a));
  for (const rhythm of rests) {
    while (remaining >= units(rhythm)) {
      target.push({ kind:'rest', ...rhythm });
      remaining -= units(rhythm);
    }
  }
  // A mixed tuplet can leave less than a triplet of a thirty-second note.
  if (remaining) target.push({kind:'rest', duration:32, remainder:remaining});
}
function signature(data = project) {
  return meters.find(item => item.label === data.meter) ?? meters[0];
}
const tick = pulse / 8;
function beatLength() {
  return signature().pulse * tick;
}
function capacity(data = project) {
  return signature(data).length * tick;
}
function canSplit(event: Rhythm, space: number) {
  return !event.pattern && units(event) % tick === 0 && space % tick === 0;
}
function measures(events: Entry[], data = project): WrittenEntry[][] {
  const output: WrittenEntry[][] = [];
  const size = capacity(data);
  let current: WrittenEntry[] = [];
  let left = size;
  function finish() {
    addRests(current, left);
    output.push(current);
    current = [];
    left = size;
  }
  for (const [sourceIndex, event] of events.entries()) {
    const length = units(event);
    if (length > left && current.length && (!data.meter || !canSplit(event, left))) finish();
    if (length <= left) {
      current.push(...expand(event).map(figure => ({ ...figure, sourceIndex })));
      left -= length;
    } else {
      // Keep one editable event even when the notation needs several tied figures.
      let remaining = length;
      while (remaining > 0) {
        const available = Math.min(left, remaining) / tick;
        const part = figureLengths.find(value => value <= available)!;
        const first = remaining === length;
        remaining -= part * tick;
        left -= part * tick;
        const tie = event.kind === 'rest' ? undefined : first ? 'start' : remaining ? 'continue' : 'stop';
        current.push({ ...event, sourceIndex, ...rhythmForLength(part), tie });
        if (!left) finish();
      }
    }
    if (!left) finish();
  }
  if (current.length || !output.length) finish();
  return output;
}
function chordLabel(entry: Entry): string | undefined {
  if (entry.kind !== 'chord') return;
  return recognizeChord(entry.notes.map(pitch)).names[0];
}

function sequenceName(entry: Entry): string {
  if (entry.kind === 'rest') return 'Silencio';
  const chord = chordLabel(entry);
  if (chord) {
    if (americanOnly) return chord;
    const spanish = chord.replace(/[A-G][♯♭]?/g, token => {
      const pc = pitches.indexOf(token);
      return pc < 0 ? token : noteNames[pc];
    });
    return spanish + ' - ' + chord;
  }
  const notes = entry.kind === 'chord' ? entry.notes : [entry];
  const classes = [...new Set(notes.map(note => pitch(note) % 12))];
  return classes.map(pc => americanOnly ? pitches[pc] : noteNames[pc] + ' - ' + pitches[pc]).join(' · ');
}

function tuplet(event: WrittenEntry): [number,number] | undefined {
  if (event.remainder) return [30, event.remainder];
  if (event.sextuplet) return [6,4];
  if (event.modifier === 'Tresillo') return [3,2];
  if (event.modifier === 'Quintillo') return [5,4];
}
function texBeat(event: WrittenEntry): string {
  const positions = event.kind === 'chord' ? event.notes : event.kind === 'note' ? [event] : [];
  const notes = positions.map(note => (event.tie && event.tie !== 'start' ? '-' : note.fret) + '.' + note.string);
  const symbol = notes.length > 1 ? '(' + notes.join(' ') + ')' : notes[0] ?? 'r';
  const effects: string[] = [];
  const chord = !event.tie || event.tie === 'start' ? chordLabel(event) : undefined;
  if (chord) effects.push('ch "' + chord + '"');
  if (event.modifier === 'Puntillo') effects.push('d');
  const ratio = tuplet(event);
  if (ratio) effects.push('tu ' + ratio.join(' '));
  return symbol + '.' + event.duration + (effects.length ? ' {' + effects.join(' ') + '}' : '');
}
function texFor(data: Project, written = measures(data.events, data)): string {
  const bars = written.map(bar => bar.map(texBeat).join(' '));
  const escapedTitle = (data.title || 'Sin título').replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', ' ');
  return [
    '\\title "' + escapedTitle + '"',
    '\\tempo ' + Math.min(220, Math.max(40, data.tempo || 88)),
    '\\ts ' + signature(data).label.replace('/', ' '),
    '\\track "Guitarra"',
    '\\staff { score tabs }',
    '\\tuning (E4 B3 G3 D3 A2 E2)',
    bars.join(' | '),
  ].join('\n');
}
function saveLocal(): void {
  try { localStorage.setItem(projectKey, JSON.stringify(project)); }
  catch { status.textContent = 'No se pudo guardar automáticamente; usa “Guardar proyecto” para descargar el archivo.'; }
}
function describe(event: Entry): string {
  if (event.kind === 'rest') return rhythmName(event) + ' · silencio';
  const notes = event.kind === 'chord' ? event.notes : [event];
  const positions = notes.map(note => stringNames[note.string] + ' traste ' + note.fret);
  return nameOf(event) + ' · ' + positions.join(' · ') + ' · ' + rhythmName(event);
}
function eventPositions(events: Entry[]): { measure: number; offset: number }[] {
  const size = capacity();
  let measure = 1;
  let offset = 0;
  return events.map((event) => {
    const length = units(event);
    if (length > size - offset && offset > 0 && (!project.meter || !canSplit(event, size - offset))) { measure += 1; offset = 0; }
    const position = { measure, offset };
    offset += length;
    measure += Math.floor(offset / size);
    offset %= size;
    return position;
  });
}
function measureColor(measure: number): string {
  const hues = [142, 48, 25, 210];
  const hue = hues[(measure - 1) % hues.length];
  const cycle = Math.floor((measure - 1) / hues.length);
  const light = document.documentElement.dataset.theme === 'light'
    ? Math.max(27, 40 - cycle * 3)
    : Math.max(43, 68 - cycle * 7);
  return 'hsl(' + hue + ' 82% ' + light + '%)';
}
function positionLabel(position: { measure: number; offset: number }): string {
  const beatSize = beatLength();
  const beat = Math.floor(position.offset / beatSize) + 1;
  const fraction = position.offset % beatSize;
  const suffix = fraction === beatSize / 4 ? ' + ¼' : fraction === beatSize / 2 ? ' + ½'
    : fraction === beatSize * .75 ? ' + ¾' : fraction ? ' + ' + Number((fraction / beatSize).toFixed(3)) : '';
  return 'Compás ' + position.measure + ' · tiempo ' + beat + suffix;
}
function setRhythm(card: HTMLElement, rhythm: Rhythm): void {
  card.querySelectorAll<HTMLButtonElement>('[data-duration],[data-modifier],[data-pattern]').forEach(button => {
    const selected = button.dataset.pattern !== undefined
      ? button.dataset.pattern === (rhythm.pattern ?? '')
      : !rhythm.pattern && (button.dataset.duration === String(rhythm.duration) ||
          button.dataset.modifier === (rhythm.modifier ?? 'Normal'));
    button.setAttribute('aria-pressed', String(selected));
  });
  card.querySelector('summary span')!.textContent = rhythm.pattern ?? 'Una figura';
  if (card === noteCard) addRestButton.title = 'Silencio de ' + rhythmName({ ...rhythm, pattern:undefined });
  card.dataset.duration = String(rhythm.duration);
  card.dataset.modifier = rhythm.modifier ?? 'Normal';
  card.dataset.pattern = rhythm.pattern ?? '';
}
function rhythmOf(card: HTMLElement): Rhythm {
  return readRhythm({duration:Number(card.dataset.duration) as Duration,
    modifier:card.dataset.modifier as Rhythm['modifier'], pattern:card.dataset.pattern as Rhythm['pattern']});
}
function validFret(value: string): boolean {
  return /^\d{1,2}$/.test(value) && Number(value) <= 24;
}
function paintNote(): void {
  const valid = validFret(fretInput.value);
  const fret = Number(fretInput.value);
  fretInput.setAttribute('aria-invalid', String(!valid));
  noteCard.querySelector('.cifra')!.textContent = valid ? nameOf({kind:'note', string:activeString, fret, duration:4}) : '—';
  for (const button of noteCard.querySelectorAll<HTMLElement>('[data-string],[data-fret]')) {
    const pressed = button.dataset.string ? Number(button.dataset.string) === activeString : valid && Number(button.dataset.fret) === fret;
    button.setAttribute('aria-pressed', String(pressed));
  }
}
function chordNotes(): Position[] {
  return cells.flatMap((cell,i) => validFret(cell.value) ? [{string:i+1,fret:Number(cell.value)}] : []).reverse();
}
// Prefer a compact guitar position, ignoring open strings when measuring the stretch.
function assignStrings(notes: Position[], midi: number): Position[] | null {
  if (notes.length >= tuning.length) return null;
  const targets = [...notes.map(pitch), midi];
  const assigned: Position[] = [];
  let best: Position[] | null = null;
  let bestCost = Infinity;
  function search(index: number, moves: number, totalFrets: number): void {
    if (index === targets.length) {
      const pressed = assigned.map(note => note.fret).filter(fret => fret > 0);
      const span = pressed.length ? Math.max(...pressed) - Math.min(...pressed) : 0;
      const cost = Math.max(0, span - 4) * 1000 + moves * 150 + totalFrets;
      if (cost < bestCost) {
        bestCost = cost;
        best = [...assigned];
      }
      return;
    }
    for (let i = 0; i < tuning.length; i++) {
      const fret = targets[index] - tuning[i];
      const string = 6 - i;
      if (fret < 0 || fret > 24 || assigned.some(note => note.string === string)) continue;
      const moved = index < notes.length && notes[index].string !== string;
      assigned.push({ string, fret });
      search(index + 1, moves + Number(moved), totalFrets + fret);
      assigned.pop();
    }
  }
  search(0, 0, 0);
  return best;
}

keys.addEventListener('click', event => {
  const key = (event.target as Element).closest<HTMLButtonElement>('[data-midi]');
  if (!key) return;
  const midi = Number(key.dataset.midi);
  if (invalidTab()) {
    pianoMessage.textContent = 'Corrige la tablatura antes de cambiar las notas.';
    return;
  }
  const notes = chordNotes();
  const active = notes.some(note => pitch(note) === midi);
  const next = active ? notes.filter(note => pitch(note) !== midi) : assignStrings(notes, midi);
  if (!next) {
    pianoMessage.textContent = notes.length === 6
      ? 'Las seis cuerdas están ocupadas. Quita una nota para añadir otra.'
      : 'No hay una cuerda disponible para ' + octaved(midi) + ' con esta combinación.';
    return;
  }
  cells.forEach((cell, i) => {
    const note = next.find(position => position.string === i + 1);
    cell.value = note ? String(note.fret) : '';
  });
  syncQuick();
});

function invalidTab(): boolean {
  return quick.getAttribute('aria-invalid') === 'true' ||
    cells.some(cell => cell.value && !/^x$/i.test(cell.value) && !validFret(cell.value));
}

function paintChord(): void {
  pianoMessage.textContent = '';
  const notes = chordNotes();
  const invalid = invalidTab();
  const sounding = invalid ? [] : notes.map(pitch);
  const match = sounding.length ? recognizeChord(sounding) : undefined;
  const root = match?.best?.root;
  const draft: Entry = {kind:'chord', notes, duration:4};
  chordCard.querySelector('.cifra')!.textContent = match ? match.names[0] ?? nameOf(draft) : '—';
  addChordButton.disabled = !sounding.length;
  piano.hidden = !pianoSelected;
  editBoard.hidden = pianoSelected || invalid || !notes.length;
  if (pianoSelected) {
    drawPiano(keys, sounding, root);
    updateNavigation();
  }
  if (sounding.length) drawFretboard(editGrid, cells.map(cell => cell.value.toLowerCase() || 'x').reverse(), root);
  else editGrid.replaceChildren();
}
function syncQuick(): void {
  quick.value = cells.map(cell => cell.value || 'x').reverse().join(' ');
  quick.removeAttribute('aria-invalid');
  paintChord();
}
quick.addEventListener('input', () => {
  const text = quick.value.trim().toLowerCase();
  const parts = /[\s,-]/.test(text) ? text.split(/[\s,-]+/) : [...text];
  const invalid = parts.length > 6 || parts.some(value => value !== 'x' && !validFret(value));
  quick.setAttribute('aria-invalid', String(invalid));
  cells.forEach((cell,i) => { cell.value = parts[5-i] ?? ''; });
  paintChord();
  if (pianoSelected && !invalid) centerPiano();
});
cells.forEach((cell, i) => cell.addEventListener('input', () => {
  syncQuick();
  if (!pianoSelected || !validFret(cell.value)) return;
  const key = keys.querySelector<HTMLElement>('[data-midi="' + (tuning[5 - i] + Number(cell.value)) + '"]')!;
  const left = key.offsetLeft;
  if (left < pianoScroll.scrollLeft || left + key.offsetWidth > pianoScroll.scrollLeft + pianoScroll.clientWidth) {
    pianoScroll.scrollLeft = left - pianoScroll.clientWidth / 2;
  }
}));
for (const card of [noteCard,chordCard]) {
  setRhythm(card, {duration:4});
  card.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (!button) return;
    if (button.dataset.duration || button.dataset.modifier || button.dataset.pattern !== undefined) {
      const rhythm = rhythmOf(card);
      if (button.dataset.duration) rhythm.duration = Number(button.dataset.duration) as Duration;
      if (button.dataset.modifier) rhythm.modifier = button.dataset.modifier as Rhythm['modifier'];
      rhythm.pattern = button.dataset.pattern as Rhythm['pattern'];
      setRhythm(card, rhythm);
      if (button.dataset.pattern !== undefined) card.querySelector('details')!.open = false;
    }
    if (button.dataset.string) { activeString = Number(button.dataset.string); paintNote(); fretInput.focus(); fretInput.select(); }
    if (button.dataset.fret !== undefined) { fretInput.value = button.dataset.fret; paintNote(); }
  });
}
fretInput.addEventListener('input', paintNote);
fretInput.addEventListener('focus', () => fretInput.select());
fretInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') addEntry('note');
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    activeString = Math.min(6, Math.max(1, activeString + (event.key === 'ArrowUp' ? -1 : 1)));
    paintNote();
  }
});
chordCard.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement && !addChordButton.disabled) addEntry('chord');
});
addChordButton.addEventListener('click', () => addEntry('chord'));
chordCard.querySelector('.clear')!.addEventListener('click', () => {
  quick.value = '';
  quick.dispatchEvent(new Event('input'));
  quick.focus();
});
function syncEditControls(): void {
  chordLink?.toggleAttribute('data-active', countWrittenChords(project.events) > 0);
  const selected = editingIndex === null ? undefined : project.events[editingIndex];
  const chord = selected?.kind === 'chord' || (selected?.kind === 'note' && selected.fromWriter === true);
  noteCard.hidden = chord;
  chordCard.hidden = !!selected && !chord;
  entryControls.toggleAttribute('data-editing', !!selected);
  const verb = selected ? 'Guardar' : insertionIndex !== null ? 'Insertar' : 'Añadir';
  addNoteButton.textContent = verb + ' nota';
  addRestButton.textContent = verb + ' silencio';
  addChordButton.textContent = verb + ' acorde';
  warning.hidden = true;
  cancelEditButton.classList.toggle('hidden', !selected && insertionIndex === null);
  editHint.textContent = selected && editingIndex !== null ? 'Editando · ' + positionLabel(eventPositions(project.events)[editingIndex])
    : insertionIndex !== null ? 'Insertar en ' + positionLabel(insertionPosition(project.events,insertionIndex)) : '';
  paintNote();
  paintChord();
}
function insertionPosition(events: Entry[], index: number): { measure: number; offset: number } {
  if (index < events.length) return eventPositions(events)[index];
  if (!events.length) return { measure: 1, offset: 0 };
  const positions = eventPositions(events);
  const lastIndex = events.length - 1;
  const last = positions[lastIndex];
  const offset = last.offset + units(events[lastIndex]);
  return { measure: last.measure + Math.floor(offset / capacity()), offset: offset % capacity() };
}
function fitsMeasure(events: Entry[], measure: number, rhythm: Rhythm, omitIndex: number | null = null): boolean {
  if (project.meter) return true;
  const positions = eventPositions(events);
  const used = events.reduce((sum, entry, index) =>
    index !== omitIndex && positions[index].measure === measure ? sum + units(entry) : sum, 0);
  return used + units(rhythm) <= capacity() || (used === 0 && units(rhythm) > capacity());
}
function showBarWarning(message: string): void {
  if (editingIndex !== null) {
    warning.textContent = message;
    warning.hidden = false;
  } else {
    barWarning.textContent = message;
    barWarning.classList.remove('hidden');
  }
  status.textContent = message;
}
function updateMeasureToggle(): void {
  const groups = list.querySelectorAll('.measure-group');
  const allClosed = groups.length > 0 && groups.length === collapsedMeasures.size;
  collapseButton.disabled = !groups.length;
  collapseButton.textContent = allClosed ? 'Expandir todos' : 'Minimizar todos';
  collapseButton.setAttribute('aria-pressed', String(allClosed));
}

notationButton.addEventListener('click', () => {
  americanOnly = !americanOnly;
  notationButton.setAttribute('aria-pressed', String(americanOnly));
  notationButton.textContent = americanOnly ? 'Solo cifrado' : 'Nota + cifrado';
  list.querySelectorAll<HTMLElement>('[data-entry-name]').forEach(label => {
    label.textContent = sequenceName(project.events[Number(label.dataset.entryName)]);
  });
});

collapseButton.addEventListener('click', () => {
  const close = collapseButton.getAttribute('aria-pressed') !== 'true';
  for (const toggle of list.querySelectorAll<HTMLButtonElement>('.measure-toggle')) {
    if ((toggle.getAttribute('aria-expanded') === 'true') === close) toggle.click();
  }
});

function measureGroup(measure: number, positions: ReturnType<typeof eventPositions>): HTMLOListElement {
  const group = document.createElement('li');
  group.className = 'measure-group';
  group.style.setProperty('--measure-color', measureColor(measure));
  const header = document.createElement('div');
  header.className = 'measure-heading';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'measure-toggle';
  const size = positions.filter(position => position.measure === measure).length;
  toggle.textContent = 'Compás ' + measure + ' · ' + size + (size === 1 ? ' elemento' : ' elementos');
  const rows = document.createElement('ol');
  rows.id = 'measure-' + measure;
  toggle.setAttribute('aria-controls', rows.id);
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'clear-measure';
  clear.textContent = 'Eliminar compás';
  clear.setAttribute('aria-label', 'Eliminar compás ' + measure);
  clear.addEventListener('click', () => {
    rememberSequence();
    project.events = project.events.filter((_, index) => positions[index].measure !== measure);
    editingIndex = insertionIndex = null;
    collapsedMeasures.clear();
    openDescriptions.clear();
    render();
    status.textContent = 'Compás ' + measure + ' eliminado. Puedes deshacer el cambio.';
  });
  function show(collapsed: boolean) {
    if (collapsed) collapsedMeasures.add(measure);
    else collapsedMeasures.delete(measure);
    rows.hidden = collapsed;
    clear.hidden = !collapsed;
    toggle.setAttribute('aria-expanded', String(!collapsed));
    updateMeasureToggle();
  }
  toggle.addEventListener('click', () => show(!rows.hidden));
  header.append(toggle, clear);
  group.append(header, rows);
  list.append(group);
  show(collapsedMeasures.has(measure));
  return rows;
}

function noteDescription(entry: Entry, position: ReturnType<typeof eventPositions>[number]): HTMLElement {
  const info = document.createElement('div');
  info.className = 'sequence-note-info';
  const heading = document.createElement('strong');
  heading.textContent = positionLabel(position);
  const duration = document.createElement('span');
  const beats = Number((units(entry) / beatLength()).toFixed(3));
  duration.textContent = rhythmName(entry) + ' · ' + beats + (beats === 1 ? ' pulso' : ' pulsos');
  info.append(heading, duration);
  if (entry.kind === 'rest') return info;
  const notes = entry.kind === 'chord' ? entry.notes : [entry];
  const tab = document.createElement('div');
  tab.className = 'mini-tab';
  tab.setAttribute('role', 'img');
  tab.setAttribute('aria-label', notes.map(note => stringNames[note.string] + ', traste ' + note.fret).join(' · '));
  for (let string = 1; string <= 6; string++) {
    const line = document.createElement('div');
    const label = document.createElement('span');
    label.textContent = stringNames[string];
    const wire = document.createElement('span');
    wire.className = 'reference-string';
    const note = notes.find(note => note.string === string);
    if (note) {
      const fret = document.createElement('b');
      fret.textContent = String(note.fret);
      wire.append(fret);
    }
    line.append(label, wire);
    tab.append(line);
  }
  info.append(tab);
  return info;
}

function clearHighlight(): void {
  startPoint = null;
  if (goToEntry) goToEntry.hidden = true;
  list.querySelector('.is-located')?.classList.remove('is-located');
  playPosition.textContent = 'Toca una nota para elegir el inicio';
  selectedEntry = null;
  pendingScroll = false;
  preview.querySelectorAll('.score-highlight').forEach(marker => marker.remove());
  list.querySelectorAll('.locate-entry[aria-pressed="true"]').forEach(button => button.setAttribute('aria-pressed', 'false'));
}

function highlightEntry(): void {
  const lookup = api?.boundsLookup;
  const bars = activeScore?.tracks[0]?.staves[0]?.bars;
  const surface = preview.querySelector<HTMLElement>('.at-surface');
  const step = playback?.step ?? startPoint;
  if ((!step && selectedEntry === null) || imported || !lookup || !bars || !surface) return;
  preview.querySelectorAll('.score-highlight').forEach(marker => marker.remove());
  const origin = preview.getBoundingClientRect();
  const canvas = surface.getBoundingClientRect();
  const markers: HTMLElement[] = [];
  writtenBars.forEach((bar, barIndex) => {
    bar.forEach((figure, beatIndex) => {
      if (step ? barIndex !== step.bar || beatIndex !== step.beat : figure.sourceIndex !== selectedEntry) return;
      const beat = bars[barIndex]?.voices[0]?.beats[beatIndex];
      if (!beat) return;
      for (const bounds of lookup.findBeats(beat) ?? []) {
        const heads = bounds.notes?.map(note => note.noteHeadBounds) ?? [];
        const area = bounds.visualBounds;
        const left = heads.length ? Math.min(...heads.map(head => head.x)) : bounds.onNotesX - 9;
        const right = heads.length ? Math.max(...heads.map(head => head.x + head.w)) : bounds.onNotesX + 9;
        const top = heads.length ? Math.min(...heads.map(head => head.y)) : area.y;
        const bottom = heads.length ? Math.max(...heads.map(head => head.y + head.h)) : area.y + area.h;
        const marker = document.createElement('span');
        marker.className = playback?.step ? 'score-highlight is-playing' : startPoint ? 'score-highlight is-selected' : 'score-highlight';
        if (step && playback && !markers.length) {
          const line = bounds.barBounds.masterBarBounds.staffSystemBounds?.realBounds.y ?? area.y;
          pendingScroll = playback.line !== line;
          playback.line = line;
        }
        marker.setAttribute('aria-hidden', 'true');
        marker.style.left = canvas.left - origin.left + left - 6 + 'px';
        marker.style.top = canvas.top - origin.top + top - 5 + 'px';
        marker.style.width = right - left + 12 + 'px';
        marker.style.height = bottom - top + 10 + 'px';
        markers.push(marker);
      }
    });
  });
  preview.append(...markers);
  if (pendingScroll && markers.length) {
    pendingScroll = false;
    const target = markers[0];
    target.scrollIntoView({ block:'center', inline:'center',
      behavior:step || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}

function scorePointAt(event: MouseEvent): ScorePoint | undefined {
  const surface = preview.querySelector<HTMLElement>('.at-surface');
  if (!surface || imported) return;
  const rect = surface.getBoundingClientRect();
  const beat = api?.boundsLookup?.getBeatAtPos(event.clientX - rect.left, event.clientY - rect.top);
  if (!beat) return;
  const bar = beat.voice.bar.index;
  const figure = writtenBars[bar]?.[beat.index];
  if (figure?.sourceIndex === undefined) return;
  return { bar, beat:beat.index };
}

function locateCard(): void {
  if (!startPoint) return;
  const index = writtenBars[startPoint.bar]?.[startPoint.beat]?.sourceIndex;
  if (index === undefined) return;
  const card = list.querySelector<HTMLElement>('[data-entry-name="' + index + '"]')?.closest<HTMLElement>('.sequence-card');
  if (!card) return;
  const group = card.closest('.measure-group');
  group?.querySelector<HTMLButtonElement>('.measure-toggle[aria-expanded="false"]')?.click();
  card.classList.add('is-located');
  card.querySelector<HTMLButtonElement>('.edit-entry')?.focus({ preventScroll:true });
  card.scrollIntoView({ block:'center', behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

goToEntry?.addEventListener('click', locateCard);
preview.addEventListener('dblclick', event => {
  const point = scorePointAt(event);
  if (point && point.bar === startPoint?.bar && point.beat === startPoint.beat) locateCard();
});
preview.addEventListener('click', event => {
  const point = scorePointAt(event);
  if (!point) return;
  const { bar, beat } = point;
  const figure = writtenBars[bar][beat];
  stopPlayback();
  clearHighlight();
  startPoint = point;
  if (goToEntry) goToEntry.hidden = false;
  const entry = project.events[figure.sourceIndex!];
  playPosition.textContent = 'Inicio · Compás ' + (bar + 1) + ' · ' + sequenceName(entry);
  highlightEntry();
});

function drawList(): void {
  list.replaceChildren();
  const end = insertionPosition(project.events, project.events.length);
  total.textContent = 'Compás ' + end.measure + ' · ' + Number((end.offset / beatLength()).toFixed(2)) + ' de ' + capacity() / beatLength() + ' pulsos';
  undoButton.disabled = !sequenceHistory.length;
  count.textContent = project.events.length + (project.events.length === 1 ? ' elemento' : ' elementos');
  empty.classList.toggle('hidden', project.events.length > 0);
  const positions = eventPositions(project.events);
  const measures = new Set(positions.map(position => position.measure));
  for (const measure of collapsedMeasures) if (!measures.has(measure)) collapsedMeasures.delete(measure);
  let rows: HTMLOListElement;
  project.events.forEach((event, index) => {
    if (positions[index - 1]?.measure !== positions[index].measure) rows = measureGroup(positions[index].measure, positions);
    const row = document.createElement('li');
    row.className = 'sequence-card' + (editingIndex === index ? ' is-editing' : '');
    row.style.setProperty('--measure-color', measureColor(positions[index].measure));
    const header = document.createElement('div');
    header.className = 'sequence-header';
    const location = document.createElement('span');
    location.textContent = positionLabel(positions[index]);
    const badge = document.createElement('span');
    badge.className = 'sequence-count';
    badge.textContent = (index + 1) + '/' + project.events.length;
    header.append(location, badge);
    const noteName = document.createElement('strong');
    noteName.className = 'sequence-note-name';
    noteName.dataset.entryName = String(index);
    noteName.textContent = sequenceName(event);
    const noteInfo = noteDescription(event, positions[index]);
    noteInfo.id = 'sequence-description-' + index;
    noteInfo.hidden = !openDescriptions.has(index);
    const insertBefore = document.createElement('button');
    insertBefore.type = 'button';
    insertBefore.className = 'insert-before';
    insertBefore.textContent = 'Insertar antes';
    insertBefore.addEventListener('click', () => {
      clearHighlight();
      editingIndex = null;
      insertionIndex = index;
      barWarning.classList.add('hidden');
      syncEditControls();
      drawList();
      entryControls.scrollIntoView({ block:'start' });
      fretInput.focus({ preventScroll:true });
    });
    noteInfo.append(insertBefore);
    const actions = document.createElement('div');
    actions.className = 'sequence-actions';
    const locate = document.createElement('button');
    locate.type = 'button';
    locate.className = 'entry-action locate-entry';
    locate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/></svg>';
    locate.title = 'Ver en la partitura';
    locate.setAttribute('aria-pressed', String(selectedEntry === index));
    locate.setAttribute('aria-label', 'Ver en la partitura · ' + positionLabel(positions[index]));
    locate.addEventListener('click', () => {
      stopPlayback();
      clearHighlight();
      selectedEntry = index;
      pendingScroll = true;
      locate.setAttribute('aria-pressed', 'true');
      highlightEntry();
    });

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'entry-action edit-entry';
    edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1 1-5ZM14 6l4 4M4 16l4 4"/></svg>';
    edit.title = 'Editar';
    edit.setAttribute('aria-pressed', String(editingIndex === index));
    edit.setAttribute('aria-label', 'Editar elemento ' + (index + 1) + ', ' + positionLabel(positions[index]));
    edit.addEventListener('click', () => {
      clearHighlight();
      insertionIndex = null;
      editingIndex = index;
      const selected = project.events[index];
      const chord = selected.kind === 'chord' || (selected.kind === 'note' && selected.fromWriter);
      setRhythm(chord ? chordCard : noteCard, selected);
      if (chord) {
        const notes = selected.kind === 'chord' ? selected.notes : [selected as Position];
        cells.forEach((cell,i) => { const note = notes.find(note => note.string === i+1); cell.value = note ? String(note.fret) : ''; });
        syncQuick();
      } else if (selected.kind === 'note') {
        activeString = selected.string;
        fretInput.value = String(selected.fret);
      }
      barWarning.classList.add('hidden');
      syncEditControls();
      drawList();
      status.textContent = 'Editando ' + positionLabel(eventPositions(project.events)[index]) + '. Cambia los controles y guarda.';
      if (chord && pianoSelected) centerPiano();
      const target = chord ? quick : fretInput;
      target.focus({ preventScroll: true });
      entryControls.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-entry entry-action';
    remove.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>';
    remove.setAttribute('aria-label', 'Eliminar elemento ' + (index + 1) + ', ' + positionLabel(positions[index]));
    remove.title = 'Eliminar';
    remove.addEventListener('click', () => {
      const removedAt = positionLabel(positions[index]);
      rememberSequence();
      project.events.splice(index, 1);
      if (editingIndex === index) editingIndex = null;
      else if (editingIndex !== null && editingIndex > index) editingIndex -= 1;
      if (insertionIndex !== null && index < insertionIndex) insertionIndex -= 1;
      render();
      status.textContent = 'Elemento eliminado de ' + removedAt + '.';
    });
    const descriptionToggle = document.createElement('button');
    descriptionToggle.type = 'button';
    descriptionToggle.className = 'description-toggle';
    descriptionToggle.setAttribute('aria-controls', noteInfo.id);
    descriptionToggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
    function syncDescription() {
      descriptionToggle.setAttribute('aria-expanded', String(!noteInfo.hidden));
      descriptionToggle.setAttribute('aria-label', (noteInfo.hidden ? 'Mostrar' : 'Ocultar') + ' descripción del elemento ' + (index + 1));
    }
    syncDescription();
    descriptionToggle.addEventListener('click', () => {
      noteInfo.hidden = !noteInfo.hidden;
      if (noteInfo.hidden) openDescriptions.delete(index);
      else openDescriptions.add(index);
      syncDescription();
    });
    actions.append(descriptionToggle, locate, edit, remove);
    row.append(header, noteName, noteInfo, actions);
    rows.append(row);
  });
  updateMeasureToggle();
}
function render(): void {
  window.clearTimeout(renderTimer);
  renderTimer = 0;
  stopPlayback();
  clearHighlight();
  project.title = titleInput.value.trim().slice(0, 80) || 'Sin título';
  project.tempo = Math.min(220, Math.max(40, Number(tempoInput.value) || 88));
  titleInput.value = project.title;
  tempoInput.value = String(project.tempo);
  paperTitle.textContent = project.title;
  document.querySelector('#score-meter')!.textContent = signature().label;
  syncEditControls();
  drawList();
  barWarning.classList.add('hidden');
  saveLocal();
  imported = false;
  activeScore = null;
  writtenBars = measures(project.events);
  try { api?.tex(texFor(project, writtenBars)); }
  catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo generar la partitura.'; }
}
function scheduleRender(): void {
  window.clearTimeout(renderTimer);
  project.title = titleInput.value.slice(0, 80) || 'Sin título';
  project.tempo = Math.min(220, Math.max(40, Number(tempoInput.value) || 88));
  paperTitle.textContent = project.title;
  document.querySelector('#score-meter')!.textContent = signature().label;
  saveLocal();
  renderTimer = window.setTimeout(render, 180);
}
function loadPractice(id: string): void {
  const practice = practices[id];
  if (!practice) return;
  editingIndex = null;
  insertionIndex = null;
  sequenceHistory.length = 0;
  collapsedMeasures.clear();
  openDescriptions.clear();
  project = { format: 'la-nota-verde-score', version: 1, title: practice.title, tempo: practice.tempo, events: practice.events.map((event) => ({ ...event })) };
  titleInput.value = project.title;
  tempoInput.value = String(project.tempo);
  render();
  status.textContent = 'Práctica cargada. Puedes editar cada nota y escuchar la secuencia.';
}
function addEntry(kind: Entry['kind']): void {
  if (editingIndex === null && project.events.length >= 256) {
    showBarWarning('La práctica alcanzó el límite de 256 elementos. Guarda el proyecto y continúa en otro.');
    return;
  }
  const rhythm = rhythmOf(kind === 'chord' ? chordCard : noteCard);
  if (kind === 'rest') rhythm.pattern = undefined;
  if (kind === 'note' && !validFret(fretInput.value)) {
    showBarWarning('Ingresa un traste entre 0 y 24.');
    fretInput.focus();
    return;
  }
  if (kind === 'chord' && addChordButton.disabled) return;
  const previous = editingIndex === null ? undefined : project.events[editingIndex];
  const fromWriter = previous?.kind === 'chord' ? previous.fromWriter !== false : previous?.kind === 'note' && previous.fromWriter === true;
  const event: Entry = kind === 'chord' ? {kind, notes:chordNotes(), ...rhythm, fromWriter}
    : kind === 'note' ? {kind, string:activeString, fret:Number(fretInput.value), ...rhythm}
    : {kind, ...rhythm};
  if (editingIndex !== null && project.events[editingIndex] !== undefined) {
    const position = eventPositions(project.events)[editingIndex];
    if (!fitsMeasure(project.events, position.measure, event, editingIndex)) {
      showBarWarning('Este cambio excede los 4 pulsos permitidos en el compás ' + position.measure + '. Reduce la duración o mueve una nota.');
      return;
    }
    rememberSequence();
    project.events[editingIndex] = event;
    editingIndex = null;
    render();
    previewEntry(event);
    status.textContent = positionLabel(position) + ' actualizado: ' + describe(event) + '.';
    return;
  }
  if (insertionIndex !== null) {
    const position = insertionPosition(project.events, insertionIndex);
    if (!fitsMeasure(project.events, position.measure, event)) {
      showBarWarning('Ya se ocuparon los 4 pulsos del compás ' + position.measure + '. Reduce la duración o inserta en otro compás.');
      return;
    }
    rememberSequence();
    project.events.splice(insertionIndex, 0, event);
    insertionIndex = null;
    render();
    previewEntry(event);
    status.textContent = describe(event) + ' insertada en ' + positionLabel(position) + '.';
    return;
  }
  rememberSequence();
  project.events.push(event);
  collapsedMeasures.delete(insertionPosition(project.events, project.events.length - 1).measure);
  render();
  previewEntry(event);
  status.textContent = describe(event) + ' añadida.';
}
function filename(title: string, extension: string): string {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'mi-practica';
  return base + '.' + extension;
}
function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importOwn(value: unknown): void {
  if (!value || typeof value !== 'object') throw new Error('El archivo no tiene un proyecto de La Nota Verde.');
  const source = value as Partial<Project>;
  if (source.format !== 'la-nota-verde-score' || source.version !== 1 || !Array.isArray(source.events)) {
    throw new Error('Formato no reconocido. Abre un proyecto .lnv.json guardado desde Escribe.');
  }
  const events = source.events.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('El proyecto contiene un elemento inválido.');
    const entry = item as Partial<Entry>;
    const rhythm = readRhythm(entry);
    if (entry.kind === 'rest') return { kind: 'rest', ...rhythm, pattern:undefined } as Entry;
    if (entry.kind === 'chord') {
      if (!Array.isArray(entry.notes) || !entry.notes.length || entry.notes.length > 6 ||
          entry.notes.some(note => !note || !Number.isInteger(note.string) || note.string < 1 || note.string > 6 ||
            !Number.isInteger(note.fret) || note.fret < 0 || note.fret > 24) ||
          new Set(entry.notes.map(note => note.string)).size !== entry.notes.length) {
        throw new Error('El proyecto contiene un acorde inválido.');
      }
      return { kind: 'chord', notes: entry.notes, ...rhythm, fromWriter: entry.fromWriter !== false } as Entry;
    }
    if (entry.kind === 'note') {
      const string = Number(entry.string);
      const fret = Number(entry.fret);
      if (!Number.isInteger(string) || string < 1 || string > 6 || !Number.isInteger(fret) || fret < 0 || fret > 24) throw new Error('El proyecto contiene una cuerda o traste inválido.');
      return { kind: 'note', string, fret, ...rhythm, fromWriter: entry.fromWriter === true } as Entry;
    }
    throw new Error('El proyecto contiene un tipo de elemento inválido.');
  });
  editingIndex = null;
  insertionIndex = null;
  sequenceHistory.length = 0;
  collapsedMeasures.clear();
  openDescriptions.clear();
  project = {
    format: 'la-nota-verde-score', version: 1,
    title: typeof source.title === 'string' ? source.title.slice(0, 80) : 'Práctica importada',
    tempo: Math.min(220, Math.max(40, Number(source.tempo) || 88)),
    meter: meters.find(item => item.label === source.meter)?.label,
    events,
  };
  titleInput.value = project.title;
  tempoInput.value = String(project.tempo);
  render();
  status.textContent = 'Proyecto cargado. Ya puedes continuar editándolo.';
}
function xmlPitch(midi: number): string {
  const steps = [
    ['C',0],['C',1],['D',0],['D',1],['E',0],['F',0],['F',1],['G',0],['G',1],['A',0],['A',1],['B',0],
  ];
  const current = steps[midi % 12];
  return '<pitch><step>' + current[0] + '</step>' + (current[1] ? '<alter>' + current[1] + '</alter>' : '') + '<octave>' + (Math.floor(midi / 12) - 1) + '</octave></pitch>';
}
function xmlEscape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}
function musicXml(data: Project): string {
  const type: Record<Duration, string> = { 1:'whole',2:'half',4:'quarter',8:'eighth',16:'16th',32:'32nd' };
  const [beats, beatType] = signature(data).label.split('/');
  const bars = measures(data.events, data).map((bar, index) => {
    const attributes = index === 0
      ? '<attributes><divisions>240</divisions><key><fifths>0</fifths></key><time><beats>' + beats + '</beats><beat-type>' + beatType + '</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
      : '';
    const tempo = index === 0
      ? '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' + data.tempo + '</per-minute></metronome></direction-type><sound tempo="' + data.tempo + '"/></direction>'
      : '';
    const notes = bar.map((entry) => {
      const positions: (Position | null)[] = entry.kind === 'chord' ? entry.notes : [entry.kind === 'rest' ? null : entry];
      return positions.map((note, index) => {
        const body = note ? xmlPitch(pitch(note)) : '<rest/>';
        const ratio = tuplet(entry);
        const time = ratio ? '<time-modification><actual-notes>' + ratio[0] + '</actual-notes><normal-notes>' + ratio[1] + '</normal-notes></time-modification>' : '';
        const dot = entry.modifier === 'Puntillo' ? '<dot/>' : '';
        const ties = entry.tie === 'continue' ? ['stop','start'] : entry.tie ? [entry.tie] : [];
        const tie = note ? ties.map(value => '<tie type="' + value + '"/>').join('') : '';
        const technique = note
          ? '<notations>' + ties.map(value => '<tied type="' + value + '"/>').join('') + '<technical><string>' + note.string + '</string><fret>' + note.fret + '</fret></technical></notations>' : '';
        return '<note>' + (index ? '<chord/>' : '') + body + '<duration>' + (entry.remainder ?? units(entry)) + '</duration>' + tie + '<voice>1</voice><type>' + type[entry.duration] + '</type>' + dot + time + '<staff>1</staff>' + technique + '</note>';
      }).join('');
    }).join('');
    return '<measure number="' + (index + 1) + '">' + attributes + tempo + notes + '</measure>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' +
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n' +
    '<score-partwise version="4.0"><work><work-title>' + xmlEscape(data.title) + '</work-title></work><identification><creator type="composer">La Nota Verde</creator></identification>' +
    '<part-list><score-part id="P1"><part-name>Guitarra</part-name><score-instrument id="P1-I1"><instrument-name>Guitar</instrument-name></score-instrument></score-part></part-list>' +
    '<part id="P1">' + bars + '</part></score-partwise>';
}
function exportGp(): void {
  if (!activeScore || !notation || !api) { status.textContent = 'La partitura todavía se está generando. Intenta otra vez en un momento.'; return; }
  try {
    const bytes = new notation.exporter.Gp7Exporter().export(activeScore, api.settings);
    const fileBytes = new Uint8Array(bytes);
    download(new Blob([fileBytes.buffer], { type: 'application/octet-stream' }), filename(project.title, 'gp'));
    status.textContent = 'Archivo Guitar Pro 7+ exportado.';
  } catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo exportar Guitar Pro.'; }
}
function exportTex(): void {
  if (!activeScore || !notation || !api) { status.textContent = 'La partitura todavía se está generando. Intenta otra vez en un momento.'; return; }
  try {
    const text = new notation.exporter.AlphaTexExporter().exportToString(activeScore, api.settings);
    download(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename(project.title, 'atex'));
    status.textContent = 'Archivo AlphaTex exportado.';
  } catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo exportar AlphaTex.'; }
}
async function exportPng(): Promise<void> {
  const svgs = [...preview.querySelectorAll('svg')];
  if (!svgs.length) throw new Error('Espera a que termine de generarse la partitura y vuelve a intentarlo.');
  const images = await Promise.all(svgs.map((svg) => new Promise<{ image: HTMLImageElement; width: number; height: number }>((resolve, reject) => {
    const box = svg.viewBox.baseVal;
    const width = box.width || svg.getBoundingClientRect().width;
    const height = box.height || svg.getBoundingClientRect().height;
    if (!width || !height) return reject(new Error('La partitura no tiene dimensiones para exportar.'));
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const fontStyle = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    fontStyle.textContent = "@font-face{font-family:LNVBravura;src:url('" + fontDirectory + "Bravura.woff2') format('woff2');unicode-range:U+E000-F8FF}";
    clone.insertBefore(fontStyle, clone.firstChild);
    clone.style.fontFamily = 'LNVBravura, Arial, sans-serif';
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    const image = new Image();
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
    image.onload = () => { URL.revokeObjectURL(url); resolve({ image, width, height }); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('El navegador no pudo convertir la partitura a imagen.')); };
    image.src = url;
  })));
  const scale = 2;
  const width = Math.ceil(Math.max(...images.map((item) => item.width)) * scale);
  const height = Math.ceil(images.reduce((total, item) => total + item.height, 0) * scale + Math.max(0, images.length - 1) * 24);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('El navegador no ofrece lienzo para exportar PNG.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  let top = 0;
  for (const item of images) {
    context.drawImage(item.image, 0, top, item.width * scale, item.height * scale);
    top += item.height * scale + 24;
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('No se pudo generar la imagen PNG.')), 'image/png'));
  download(blob, filename(project.title, 'png'));
  status.textContent = 'Imagen PNG exportada.';
}
async function openFile(file: File): Promise<void> {
  const name = file.name.toLowerCase();
  stopPlayback();
  clearHighlight();
  imported = false;
  activeScore = null;
  if (name.endsWith('.json')) {
    importOwn(JSON.parse(await file.text()));
    return;
  }
  if (!api) throw new Error('La vista de la partitura no está disponible todavía.');
  if (name.endsWith('.atex') || name.endsWith('.alphatex') || name.endsWith('.txt')) {
    imported = true;
    activeScore = null;
    api.tex(await file.text());
    status.textContent = 'AlphaTex abierto: ' + file.name + '.';
    return;
  }
  imported = true;
  activeScore = null;
  if (!api.load(await file.arrayBuffer())) throw new Error('No se reconoce el formato. Prueba con Guitar Pro, GPX o MusicXML.');
  status.textContent = 'Abriendo ' + file.name + '…';
}
function playEntry(entry: Entry, start: number, beatSeconds: number, output: AudioNode, voice: Instrument): void {
  if (entry.kind === 'rest') return;
  const notes = entry.kind === 'chord' ? entry.notes : [entry];
  const length = beatSeconds * units(entry) / pulse;
  for (const note of notes) playSample(output, voice, pitch(note), start, length);
}
function previewEntry(event: Entry): void {
  if (soundButton.getAttribute('aria-pressed') !== 'true' || !window.AudioContext || event.kind === 'rest') return;
  const context = audio ??= new AudioContext();
  const beat = 60 / project.tempo;
  void Promise.all([context.resume(), loadSamples(context)]).then(() => {
    if (playback) return;
    let cursor = context.currentTime;
    for (const figure of expand(event)) {
      playEntry(figure, cursor, beat, context.destination, instrument.value as Instrument);
      cursor += beat * units(figure) / pulse;
    }
  }).catch(() => { status.textContent = 'No se pudo cargar el instrumento.'; });
}
soundButton.addEventListener('click', () => {
  soundButton.setAttribute('aria-pressed', String(soundButton.getAttribute('aria-pressed') !== 'true'));
});
function undoEntry(): void {
  const previous = sequenceHistory.pop();
  if (!previous) return;
  editingIndex = insertionIndex = null;
  project.events = previous;
  openDescriptions.clear();
  collapsedMeasures.clear();
  render();
  status.textContent = 'Se deshizo el último cambio.';
}
undoButton.addEventListener('click', undoEntry);
document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' ||
      (event.target instanceof HTMLElement && event.target.matches('input, textarea, [contenteditable]'))) return;
  event.preventDefault();
  undoEntry();
});
function updateTransport(label: string): void {
  playButtons.forEach(button => { button.textContent = label; });
  stopButton.disabled = !playback;
}
function stopPlayback(): void {
  if (!playback) return;
  cancelAnimationFrame(playback.frame);
  void playback.context.close();
  playback = null;
  clearHighlight();
  updateTransport('▶ Escuchar');
}
function changeInstrument(): void {
  if (!playback) return;
  const { context, outputs } = playback;
  for (const voice of ['guitar', 'piano'] as const) {
    outputs[voice].gain.setTargetAtTime(voice === instrument.value ? 1 : 0, context.currentTime, .005);
  }
}
instrument.addEventListener('change', changeInstrument);
stopButton.addEventListener('click', stopPlayback);

function playSequence(): void {
  if (playback) {
    const session = playback;
    session.paused = !session.paused;
    updateTransport(session.paused ? '▶ Continuar' : 'Ⅱ Pausar');
    const action = session.paused ? session.context.suspend() : session.context.resume();
    void action.catch(() => {
      if (playback === session) stopPlayback();
    });
    return;
  }
  if (!project.events.length) { status.textContent = 'Añade notas o carga una práctica antes de reproducir.'; return; }
  if (!window.AudioContext) { status.textContent = 'Este navegador no ofrece reproducción de audio.'; return; }
  if (imported) { status.textContent = 'Para escuchar esta secuencia, vuelve a la partitura del editor.'; return; }
  const from = startPoint ?? { bar:0, beat:0 };
  if (renderTimer) render();
  clearHighlight();
  const context = new AudioContext();
  const outputs = { guitar:context.createGain(), piano:context.createGain() };
  for (const voice of ['guitar', 'piano'] as const) {
    outputs[voice].gain.value = instrument.value === voice ? 1 : 0;
    outputs[voice].connect(context.destination);
  }
  const session: Playback = { context, outputs, frame:0, paused:false };
  playback = session;
  updateTransport('Ⅱ Pausar');
  void Promise.all([context.resume(), loadSamples(context)]).then(() => {
    if (playback !== session) return;
    const beatSeconds = 60 / project.tempo;
    const start = context.currentTime + .08;
    const steps: PlaybackStep[] = [];
    let end = start;
    let elapsed = 0;
    writtenBars.forEach((bar, barIndex) => {
      bar.forEach((figure, beatIndex) => {
        if (barIndex < from.bar || barIndex === from.bar && beatIndex < from.beat) return;
        const time = start + elapsed / pulse * beatSeconds;
        elapsed += figure.remainder ?? units(figure);
        if (figure.sourceIndex === undefined && barIndex === writtenBars.length - 1) return;
        steps.push({ time, bar:barIndex, beat:beatIndex });
        if (figure.sourceIndex !== undefined && (!figure.tie || figure.tie === 'start' || steps.length === 1)) {
          const sound = figure.tie === 'start' ? project.events[figure.sourceIndex] : figure;
          for (const voice of ['guitar', 'piano'] as const) playEntry(sound, time, beatSeconds, outputs[voice], voice);
        }
        end = start + elapsed / pulse * beatSeconds;
      });
    });
    let index = 0;
    function follow(): void {
      if (playback !== session) return;
      const now = context.currentTime;
      if (!session.paused) {
        if (now >= end) { stopPlayback(); return; }
        while (index < steps.length && steps[index].time <= now) index++;
        const step = steps[index - 1];
        if (step && step !== session.step) {
          session.step = step;
          highlightEntry();
        }
      }
      session.frame = requestAnimationFrame(follow);
    }
    follow();
  }).catch(() => {
    if (playback !== session) return;
    stopPlayback();
    status.textContent = 'No se pudo cargar el instrumento.';
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-practice]').forEach((button) =>
  button.addEventListener('click', () => loadPractice(button.dataset.practice ?? '')),
);
addNoteButton.addEventListener('click', () => addEntry('note'));
addRestButton.addEventListener('click', () => addEntry('rest'));
cancelEditButton.addEventListener('click', () => {
  editingIndex = null;
  insertionIndex = null;
  syncEditControls();
  drawList();
  status.textContent = 'Edición cancelada. La secuencia conserva sus notas.';
});
insertAtEndButton.addEventListener('click', () => {
  editingIndex = null;
  insertionIndex = project.events.length;
  barWarning.classList.add('hidden');
  syncEditControls(); drawList();
  entryControls.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  fretInput.focus({ preventScroll: true });
});
document.querySelector<HTMLButtonElement>('#clear-score')?.addEventListener('click', () => {
  editingIndex = null;
  insertionIndex = null;
  rememberSequence();
  project.events = [];
  render();
  status.textContent = 'La secuencia está vacía. Puedes empezar desde cero.';
});
titleInput.addEventListener('input', scheduleRender);
tempoInput.addEventListener('input', scheduleRender);
playButtons.forEach(button => button.addEventListener('click', playSequence));
document.querySelector<HTMLButtonElement>('#print-score')?.addEventListener('click', () => window.print());
document.querySelector<HTMLButtonElement>('#save-project')?.addEventListener('click', () => {
  download(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json;charset=utf-8' }), filename(project.title, 'lnv.json'));
  status.textContent = 'Proyecto .lnv.json guardado para continuar editándolo.';
});
document.querySelector<HTMLButtonElement>('#load-project')?.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try { await openFile(file); }
  catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo abrir el archivo.'; }
  finally { fileInput.value = ''; }
});
document.querySelector<HTMLButtonElement>('#export-gp')?.addEventListener('click', exportGp);
document.querySelector<HTMLButtonElement>('#export-atex')?.addEventListener('click', exportTex);
document.querySelector<HTMLButtonElement>('#export-musicxml')?.addEventListener('click', () => {
  download(new Blob([musicXml(project)], { type: 'application/vnd.recordare.musicxml+xml;charset=utf-8' }), filename(project.title, 'musicxml'));
  status.textContent = 'Archivo MusicXML exportado.';
});
document.querySelector<HTMLButtonElement>('#export-png')?.addEventListener('click', () => {
  void exportPng().catch((error: unknown) => { status.textContent = error instanceof Error ? error.message : 'No se pudo exportar la imagen.'; });
});

try {
  const switchScore = document.querySelector<HTMLAnchorElement>('#score-switch')!;
  switchScore.hidden = !progressionMode && !localStorage.getItem(progressionKey);
  switchScore.href = progressionMode ? '/escribe' : '/escribe?progresion=1';
  switchScore.textContent = progressionMode ? 'Volver a mi partitura' : 'Abrir mi progresión';
  const incoming = progressionMode && sessionStorage.getItem(progressionTransfer);
  const cached = incoming || localStorage.getItem(projectKey);
  if (cached) importOwn(JSON.parse(cached));
  if (incoming) {
    sessionStorage.removeItem(progressionTransfer);
    status.textContent = 'Progresión importada. Ya puedes editar los acordes y los silencios.';
  } else if (!cached && !new URLSearchParams(location.search).has('acorde')) loadPractice('warmup');
} catch { loadPractice('warmup'); }

const params = new URLSearchParams(location.search);
const transfer = params.get('acorde');
const { duration } = readRhythm({duration:Number(params.get('duracion') ?? 1) as Duration});
if (transfer !== null) {
  history.replaceState(null, '', location.pathname + (progressionMode ? '?progresion=1' : ''));
  const frets = transfer.split(',');
  if (frets.length === 6 && frets.every(fret => /^(x|[0-9]|1[0-9]|2[0-4])$/.test(fret))) {
    const notes = frets.flatMap((fret, i) => fret === 'x' ? [] : [{ string: 6 - i, fret: Number(fret) }]);
    if (project.events.length >= 256) {
      showBarWarning('La práctica alcanzó el límite de 256 elementos. Guarda el proyecto y continúa en otro.');
    } else if (notes.length) {
      rememberSequence();
      project.events.push(notes.length === 1
        ? { kind: 'note', ...notes[0], duration, fromWriter: true }
        : { kind: 'chord', notes, duration });
      render();
      status.textContent = 'Acorde añadido al final de la partitura.';

      preview.scrollIntoView({ block: 'center' });
    }
  }
}

// Keep the entry controls usable while the notation renderer loads.
if (!writtenBars.length) render();
void initScore();
