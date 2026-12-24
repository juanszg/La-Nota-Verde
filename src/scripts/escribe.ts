import * as alphaTab from '@coderline/alphatab';

import { countWrittenChords, storageKey, type Duration } from '../data/score';
type Position = { string: number; fret: number };
type Entry = ({ kind: 'note'; duration: Duration; fromWriter?: boolean } & Position)
  | { kind: 'chord'; notes: Position[]; duration: Duration }
  | { kind: 'rest'; duration: Duration };
type Project = { format: 'la-nota-verde-score'; version: 1; title: string; tempo: number; events: Entry[] };
const stringMidi: Record<number, number> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
const noteNames = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const stringNames: Record<number, string> = { 1:'1.ª Mi', 2:'2.ª Si', 3:'3.ª Sol', 4:'4.ª Re', 5:'5.ª La', 6:'6.ª Mi' };
const durationNames: Record<Duration, string> = { 1: 'redonda', 2: 'blanca', 4: 'negra', 8: 'corchea', 16: 'semicorchea' };
const durationUnits: Record<Duration, number> = { 1: 16, 2: 8, 4: 4, 8: 2, 16: 1 };
const titleInput = document.querySelector<HTMLInputElement>('#score-title')!;
const tempoInput = document.querySelector<HTMLInputElement>('#score-tempo')!;
const stringInput = document.querySelector<HTMLSelectElement>('#note-string')!;
const fretInput = document.querySelector<HTMLSelectElement>('#note-fret')!;
const durationInput = document.querySelector<HTMLSelectElement>('#note-duration')!;
const list = document.querySelector<HTMLOListElement>('#note-list')!;
const count = document.querySelector<HTMLElement>('#note-count')!;
const empty = document.querySelector<HTMLElement>('#empty-sequence')!;
const status = document.querySelector<HTMLElement>('#editor-status')!;
const paperTitle = document.querySelector<HTMLElement>('#paper-title')!;
const preview = document.querySelector<HTMLElement>('#score-preview')!;
const fileInput = document.querySelector<HTMLInputElement>('#score-file')!;
const playButton = document.querySelector<HTMLButtonElement>('#play-score')!;
const addNoteButton = document.querySelector<HTMLButtonElement>('#add-note')!;
const addRestButton = document.querySelector<HTMLButtonElement>('#add-rest')!;
const cancelEditButton = document.querySelector<HTMLButtonElement>('#cancel-edit')!;
const editHint = document.querySelector<HTMLElement>('#edit-hint')!;
const barWarning = document.querySelector<HTMLElement>('#bar-warning')!;
const insertAtEndButton = document.querySelector<HTMLButtonElement>('#insert-at-end')!;
const entryControls = document.querySelector<HTMLElement>('#note-entry-controls')!;
const chordLink = document.querySelector<HTMLElement>('#return-to-chord')!;
const chordStrings = document.querySelector<HTMLElement>('#chord-strings')!;
const stringSelects = [...chordStrings.querySelectorAll<HTMLSelectElement>('select')];
const singleNote = document.querySelector<HTMLElement>('#single-note')!;
const durationControl = document.querySelector<HTMLElement>('#duration-control')!;
const review = document.querySelector<HTMLElement>('#chord-review')!;
const warning = document.querySelector<HTMLElement>('#edit-warning')!;
const steps = document.querySelector<HTMLElement>('#edit-steps')!;
const previousStep = document.querySelector<HTMLButtonElement>('#previous-step')!;
const nextStep = document.querySelector<HTMLButtonElement>('#next-step')!;
const saveControls = document.querySelector<HTMLElement>('#save-controls')!;
let editStep = 1;

if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  window.addEventListener('scroll', () => {
    entryControls.style.setProperty('--grid-offset', window.scrollY * 0.15 + 'px');
  }, { passive: true });
}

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
let activeScore: alphaTab.model.Score | null = null;
let imported = false;
let editingIndex: number | null = null;
let insertionIndex: number | null = null;
let audio: AudioContext | null = null;
let renderTimer = 0;
let playTimer = 0;
const fontDirectory = new URL(import.meta.env.BASE_URL + 'font/', window.location.origin).toString();
const api = new alphaTab.AlphaTabApi(preview, { core: { useWorkers: false, fontDirectory, enableLazyLoading: false } });
api.scoreLoaded.on((score) => {
  activeScore = score;
  if (!imported) status.textContent = 'Partitura y tablatura listas. Tus cambios quedan guardados en este navegador.';
});
api.error.on((error) => { status.textContent = 'No se pudo representar el archivo: ' + error.message; });

function pitch(note: Position): number {
  return stringMidi[note.string] + note.fret;
}
function nameOf(entry: Entry): string {
  if (entry.kind === 'rest') return 'Silencio';
  const notes = entry.kind === 'chord' ? entry.notes : [entry];
  return notes.map(note => {
    const midi = pitch(note);
    return noteNames[midi % 12] + (Math.floor(midi / 12) - 1);
  }).join(' · ');
}
function clampDuration(value: number): Duration {
  return ([1, 2, 4, 8, 16].includes(value) ? value : 4) as Duration;
}
function addRests(target: Entry[], units: number): void {
  let left = units;
  for (const part of [16, 8, 4, 2, 1]) while (left >= part) {
    target.push({ kind: 'rest', duration: (16 / part) as Duration });
    left -= part;
  }
}
function measures(events: Entry[]): Entry[][] {
  const output: Entry[][] = [];
  let current: Entry[] = [];
  let left = 16;
  for (const event of events) {
    const units = durationUnits[event.duration];
    if (units > left) {
      addRests(current, left);
      output.push(current);
      current = [];
      left = 16;
    }
    current.push(event);
    left -= units;
    if (left === 0) {
      output.push(current);
      current = [];
      left = 16;
    }
  }
  if (current.length || !output.length) {
    addRests(current, left);
    output.push(current);
  }
  return output;
}
function texFor(data: Project): string {
  const bars = measures(data.events).map((bar) => bar.map((event) =>
    event.kind === 'rest' ? 'r.' + event.duration
      : event.kind === 'chord' ? '(' + event.notes.map(note => note.fret + '.' + note.string).join(' ') + ').' + event.duration
      : event.fret + '.' + event.string + '.' + event.duration,
  ).join(' '));
  const escapedTitle = (data.title || 'Sin título').replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', ' ');
  return [
    '\\title "' + escapedTitle + '"',
    '\\tempo ' + Math.min(220, Math.max(40, data.tempo || 88)),
    '\\ts 4 4',
    '\\track "Guitarra"',
    '\\staff { score tabs }',
    '\\tuning (E4 B3 G3 D3 A2 E2)',
    bars.join(' | '),
  ].join('\n');
}
function saveLocal(): void {
  try { localStorage.setItem(storageKey, JSON.stringify(project)); }
  catch { status.textContent = 'No se pudo guardar automáticamente; usa “Guardar proyecto” para descargar el archivo.'; }
}
function describe(event: Entry): string {
  if (event.kind === 'rest') return durationNames[event.duration] + ' · silencio';
  const notes = event.kind === 'chord' ? event.notes : [event];
  const positions = notes.map(note => stringNames[note.string] + ' traste ' + note.fret);
  return nameOf(event) + ' · ' + positions.join(' · ') + ' · ' + durationNames[event.duration];
}
function eventPositions(events: Entry[]): { measure: number; offset: number }[] {
  let measure = 1;
  let offset = 0;
  return events.map((event) => {
    const units = durationUnits[event.duration];
    if (units > 16 - offset) { measure += 1; offset = 0; }
    const position = { measure, offset };
    offset += units;
    if (offset === 16) { measure += 1; offset = 0; }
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
  const beat = Math.floor(position.offset / 4) + 1;
  const fraction = position.offset % 4;
  const suffix = fraction === 1 ? ' + ¼' : fraction === 2 ? ' + ½' : fraction === 3 ? ' + ¾' : '';
  return 'Compás ' + position.measure + ' · tiempo ' + beat + suffix;
}
function draftChord(): Entry | null {
  const notes = stringSelects.flatMap(select => select.value === 'x' ? [] : [
    { string: Number(select.dataset.string), fret: Number(select.value) },
  ]);
  const duration = clampDuration(Number(durationInput.value));
  if (!notes.length) return null;
  if (notes.length === 1) return { kind: 'note', ...notes[0], duration, fromWriter: true };
  return { kind: 'chord', notes, duration };
}

function moveStep(step: number): void {
  warning.hidden = true;
  if (step > 1 && !draftChord()) {
    showBarWarning('Activa al menos una cuerda para continuar.');
    return;
  }
  editStep = step;
  syncEditControls();
  const target = step === 1 ? stringSelects[0] : step === 2 ? durationInput : addNoteButton;
  target.focus({ preventScroll: true });
  entryControls.scrollIntoView({ block: 'center' });
}

previousStep.addEventListener('click', () => moveStep(editStep - 1));
nextStep.addEventListener('click', () => moveStep(editStep + 1));

function syncEditControls(): void {
  chordLink.toggleAttribute('data-active', countWrittenChords(project.events) > 0);
  const editing = editingIndex !== null && project.events[editingIndex] !== undefined;
  if (!editing) editingIndex = null;
  const inserting = !editing && insertionIndex !== null;
  const selected = editingIndex === null ? undefined : project.events[editingIndex];
  const editingChord = selected?.kind === 'chord' || (selected?.kind === 'note' && selected.fromWriter === true);
  entryControls.toggleAttribute('data-editing', editing);
  singleNote.hidden = editingChord;
  chordStrings.hidden = !editingChord || editStep !== 1;
  durationControl.hidden = editingChord && editStep !== 2;
  review.hidden = !editingChord || editStep !== 3;
  steps.hidden = !editingChord;
  previousStep.hidden = editStep === 1;
  nextStep.hidden = editStep === 3;
  saveControls.hidden = editingChord && editStep !== 3;
  addRestButton.hidden = editingChord;
  warning.hidden = true;
  for (const control of [chordStrings, durationInput, addNoteButton]) {
    control.toggleAttribute('data-highlight', editingChord && control === [chordStrings, durationInput, addNoteButton][editStep - 1]);
  }
  addNoteButton.textContent = editingChord ? '✓ Guardar acorde' : editing ? '✓ Guardar como nota' : inserting ? '＋ Insertar nota' : '＋ Añadir nota';
  addRestButton.textContent = editing ? '✓ Guardar como silencio' : inserting ? '＋ Insertar silencio' : '＋ Añadir silencio';
  cancelEditButton.classList.toggle('hidden', !editing && !inserting);
  insertAtEndButton.textContent = inserting && insertionIndex === project.events.length ? 'Insertando al final · cancelar para salir' : '＋ Insertar al final';
  if (editing && editingIndex !== null) {
    const position = positionLabel(eventPositions(project.events)[editingIndex]);
    if (editingChord) {
      const instructions = ['Ajusta los trastes y usa X para silenciar una cuerda.', 'Elige la duración del acorde.', 'Revisa el acorde y guarda los cambios.'];
      editHint.textContent = position + ' · Paso ' + editStep + ' de 3. ' + instructions[editStep - 1];
      const draft = draftChord();
      review.textContent = draft ? describe(draft) : '';
    } else {
      editHint.textContent = 'Editando ' + position + '. Ajusta los controles y guarda.';
    }
  } else if (inserting && insertionIndex !== null) {
    const pos = insertionPosition(project.events, insertionIndex);
    editHint.textContent = 'Insertando en ' + positionLabel(pos) + '. Elige la figura y agrega nota o silencio.';
  } else {
    editHint.textContent = 'Elige cuerda y traste; la nota se calcula automáticamente.';
  }
}
function insertionPosition(events: Entry[], index: number): { measure: number; offset: number } {
  if (index < events.length) return eventPositions(events)[index];
  if (!events.length) return { measure: 1, offset: 0 };
  const positions = eventPositions(events);
  const lastIndex = events.length - 1;
  const last = positions[lastIndex];
  const offset = last.offset + durationUnits[events[lastIndex].duration];
  return offset >= 16 ? { measure: last.measure + 1, offset: 0 } : { measure: last.measure, offset };
}
function fitsMeasure(events: Entry[], measure: number, duration: Duration, omitIndex: number | null = null): boolean {
  const positions = eventPositions(events);
  const used = events.reduce((sum, entry, index) =>
    index !== omitIndex && positions[index].measure === measure ? sum + durationUnits[entry.duration] : sum, 0);
  return used + durationUnits[duration] <= 16;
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
function drawList(): void {
  list.replaceChildren();
  count.textContent = project.events.length + (project.events.length === 1 ? ' elemento' : ' elementos');
  empty.classList.toggle('hidden', project.events.length > 0);
  const positions = eventPositions(project.events);
  project.events.forEach((event, index) => {
    const row = document.createElement('li');
    row.className = 'sequence-card rounded-2xl border bg-[var(--control-surface)] p-4 sm:p-5' + (editingIndex === index ? ' is-editing' : '');
    row.style.setProperty('--measure-color', measureColor(positions[index].measure));
    const label = document.createElement('span');
    label.className = 'min-w-0 flex-1 text-[10px] leading-5 text-[var(--text-primary)]';
    const location = document.createElement('strong');
    location.className = 'measure-label min-w-0 text-sm font-bold sm:text-base';
    location.textContent = String(index + 1).padStart(2, '0') + ' · ' + positionLabel(positions[index]);
    const detail = document.createElement('span');
    detail.className = 'sequence-detail mt-1 block';
    const noteName = document.createElement('span');
    noteName.className = 'sequence-note-name block rounded-lg px-3 py-2';
    noteName.textContent = event.kind === 'rest' ? 'Silencio' : nameOf(event);
    const noteInfo = document.createElement('span');
    noteInfo.className = 'sequence-note-info mt-2 hidden rounded-lg px-3 py-2';
    noteInfo.id = 'sequence-description-' + index;
    noteInfo.textContent = describe(event);
    detail.append(noteName, noteInfo);
    label.append(location, detail);

    const actions = document.createElement('div');
    actions.className = 'sequence-actions mt-4 flex flex-row items-center gap-2 border-t border-[var(--border)] pt-3';
    const insert = document.createElement('button');
    insert.type = 'button';
    insert.className = 'entry-action rounded-full border border-[var(--measure-color)]/30 bg-[var(--measure-color)]/10 px-4 py-2 text-[10px] font-bold text-[var(--measure-color)] transition hover:bg-[var(--measure-color)]/20';
    insert.textContent = insertionIndex === index && editingIndex === null ? 'Aquí ↓' : '＋ Aquí';
    insert.setAttribute('aria-label', 'Insertar una nota antes de ' + positionLabel(positions[index]));
    insert.addEventListener('click', () => {
      editingIndex = null;
      insertionIndex = index;
      barWarning.classList.add('hidden');
      syncEditControls(); drawList();
      entryControls.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      durationInput.focus({ preventScroll: true });
    });

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'entry-action rounded-full border border-blue-400/60 bg-blue-500/15 px-4 py-2 text-[10px] font-bold text-blue-300 transition hover:border-blue-300 hover:bg-blue-500/25 hover:text-blue-100';
    edit.textContent = editingIndex === index ? 'Editando' : 'Editar';
    edit.setAttribute('aria-label', 'Editar elemento ' + (index + 1) + ', ' + positionLabel(positions[index]));
    edit.addEventListener('click', () => {
      insertionIndex = null;
      editingIndex = index;
      const selected = project.events[index];
      durationInput.value = String(selected.duration);
      editStep = 1;
      if (selected.kind === 'note') { stringInput.value = String(selected.string); fretInput.value = String(selected.fret); }
      if (selected.kind !== 'rest') {
        const notes = selected.kind === 'chord' ? selected.notes : [selected];
        for (const select of stringSelects) {
          const note = notes.find(note => note.string === Number(select.dataset.string));
          select.value = note ? String(note.fret) : 'x';
        }
      }
      barWarning.classList.add('hidden');
      syncEditControls();
      drawList();
      status.textContent = 'Editando ' + positionLabel(eventPositions(project.events)[index]) + '. Cambia los controles y guarda.';
      const target = !chordStrings.hidden ? stringSelects[0] : selected.kind === 'note' ? stringInput : durationInput;
      target.focus({ preventScroll: true });
      entryControls.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-entry entry-action ml-auto grid h-10 w-10 place-items-center rounded-full border transition';
    remove.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>';
    remove.setAttribute('aria-label', 'Eliminar elemento ' + (index + 1) + ', ' + positionLabel(positions[index]));
    remove.title = 'Eliminar';
    remove.addEventListener('click', () => {
      const removedAt = positionLabel(positions[index]);
      project.events.splice(index, 1);
      if (editingIndex === index) editingIndex = null;
      else if (editingIndex !== null && editingIndex > index) editingIndex -= 1;
      if (insertionIndex !== null && index < insertionIndex) insertionIndex -= 1;
      render();
      status.textContent = 'Elemento eliminado de ' + removedAt + '.';
    });
    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3';
    const countBadge = document.createElement('span');
    countBadge.className = 'sequence-count rounded-full bg-[var(--measure-color)]/12 px-3 py-1.5 text-[10px] font-bold text-[var(--measure-color)]';
    countBadge.textContent = (index + 1) + '/' + project.events.length;
    header.append(location, countBadge);
    const noteSectionLabel = document.createElement('div');
    noteSectionLabel.className = 'mt-4 flex items-center justify-between';
    const descriptionLabel = document.createElement('span');
    descriptionLabel.className = 'text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]';
    descriptionLabel.textContent = 'Nota / indicación';
    const descriptionToggle = document.createElement('button');
    descriptionToggle.type = 'button';
    descriptionToggle.className = 'description-toggle grid h-8 w-8 place-items-center rounded-full border border-[var(--border)] text-[var(--accent)] transition hover:bg-[var(--control-hover)]';
    descriptionToggle.setAttribute('aria-label', 'Mostrar descripción de la nota');
    descriptionToggle.setAttribute('aria-expanded', 'false');
    descriptionToggle.setAttribute('aria-controls', noteInfo.id);
    descriptionToggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    descriptionToggle.addEventListener('click', () => {
      const expanded = descriptionToggle.getAttribute('aria-expanded') === 'true';
      descriptionToggle.setAttribute('aria-expanded', String(!expanded));
      descriptionToggle.setAttribute('aria-label', expanded ? 'Mostrar descripción de la nota' : 'Ocultar descripción de la nota');
      noteInfo.classList.toggle('hidden', expanded);
      descriptionToggle.classList.toggle('is-expanded', !expanded);
    });
    noteSectionLabel.append(descriptionLabel, descriptionToggle);
    actions.append(insert, edit, remove);
    if (positions.findIndex((position) => position.measure === positions[index].measure) === index) {
      const clearMeasure = document.createElement('button');
      clearMeasure.type = 'button';
      clearMeasure.className = 'entry-action rounded-full border border-red-500/40 px-3 py-2 text-[9px] font-bold text-red-400 transition hover:bg-red-500/15';
      clearMeasure.textContent = 'Eliminar compás';
      clearMeasure.setAttribute('aria-label', 'Eliminar todas las notas del compás ' + positions[index].measure);
      clearMeasure.addEventListener('click', () => {
        const measure = positions[index].measure;
        project.events = project.events.filter((_, eventIndex) => positions[eventIndex].measure !== measure);
        editingIndex = null; insertionIndex = null; render();
        status.textContent = 'Se eliminaron todas las notas del compás ' + measure + '.';
      });
      actions.append(clearMeasure);
    }
    row.append(header, noteSectionLabel, noteName, noteInfo, actions);
    list.append(row);
  });
}
function render(): void {
  project.title = titleInput.value.trim().slice(0, 80) || 'Sin título';
  project.tempo = Math.min(220, Math.max(40, Number(tempoInput.value) || 88));
  titleInput.value = project.title;
  tempoInput.value = String(project.tempo);
  paperTitle.textContent = project.title;
  syncEditControls();
  drawList();
  barWarning.classList.add('hidden');
  saveLocal();
  imported = false;
  activeScore = null;
  try { api.tex(texFor(project)); }
  catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo generar la partitura.'; }
}
function scheduleRender(): void {
  window.clearTimeout(renderTimer);
  project.title = titleInput.value.slice(0, 80) || 'Sin título';
  project.tempo = Math.min(220, Math.max(40, Number(tempoInput.value) || 88));
  paperTitle.textContent = project.title;
  saveLocal();
  renderTimer = window.setTimeout(render, 180);
}
function loadPractice(id: string): void {
  const practice = practices[id];
  if (!practice) return;
  editingIndex = null;
  insertionIndex = null;
  project = { format: 'la-nota-verde-score', version: 1, title: practice.title, tempo: practice.tempo, events: practice.events.map((event) => ({ ...event })) };
  titleInput.value = project.title;
  tempoInput.value = String(project.tempo);
  render();
  status.textContent = 'Práctica cargada. Puedes editar cada nota y escuchar la secuencia.';
}
function addEntry(kind: 'note' | 'rest'): void {
  if (editingIndex === null && project.events.length >= 256) {
    showBarWarning('La práctica alcanzó el límite de 256 elementos. Guarda el proyecto y continúa en otro.');
    return;
  }
  const duration = clampDuration(Number(durationInput.value));
  const selected = editingIndex === null ? undefined : project.events[editingIndex];
  const event: Entry | null = kind === 'rest'
    ? { kind: 'rest', duration }
    : selected?.kind === 'chord' || (selected?.kind === 'note' && selected.fromWriter) ? draftChord()
    : { kind: 'note', string: Number(stringInput.value), fret: Number(fretInput.value), duration };
  if (!event) return;
  if (editingIndex !== null && project.events[editingIndex] !== undefined) {
    const position = eventPositions(project.events)[editingIndex];
    if (!fitsMeasure(project.events, position.measure, duration, editingIndex)) {
      showBarWarning('Este cambio excede los 4 pulsos permitidos en el compás ' + position.measure + '. Reduce la duración o mueve una nota.');
      return;
    }
    project.events[editingIndex] = event;
    editingIndex = null;
    render();
    status.textContent = positionLabel(position) + ' actualizado: ' + describe(event) + '.';
    return;
  }
  if (insertionIndex !== null) {
    const position = insertionPosition(project.events, insertionIndex);
    if (!fitsMeasure(project.events, position.measure, duration)) {
      showBarWarning('Ya se ocuparon los 4 pulsos del compás ' + position.measure + '. Reduce la duración o inserta en otro compás.');
      return;
    }
    project.events.splice(insertionIndex, 0, event);
    insertionIndex = null;
    render();
    status.textContent = describe(event) + ' insertada en ' + positionLabel(position) + '.';
    return;
  }
  project.events.push(event);
  render();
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
    const duration = clampDuration(Number(entry.duration));
    if (entry.kind === 'rest') return { kind: 'rest', duration } as Entry;
    if (entry.kind === 'chord') {
      if (!Array.isArray(entry.notes) || !entry.notes.length || entry.notes.length > 6 ||
          entry.notes.some(note => !note || !Number.isInteger(note.string) || note.string < 1 || note.string > 6 ||
            !Number.isInteger(note.fret) || note.fret < 0 || note.fret > 24) ||
          new Set(entry.notes.map(note => note.string)).size !== entry.notes.length) {
        throw new Error('El proyecto contiene un acorde inválido.');
      }
      return { kind: 'chord', notes: entry.notes, duration } as Entry;
    }
    if (entry.kind === 'note') {
      const string = Number(entry.string);
      const fret = Number(entry.fret);
      if (!Number.isInteger(string) || string < 1 || string > 6 || !Number.isInteger(fret) || fret < 0 || fret > 24) throw new Error('El proyecto contiene una cuerda o traste inválido.');
      return { kind: 'note', string, fret, duration, fromWriter: entry.fromWriter === true } as Entry;
    }
    throw new Error('El proyecto contiene un tipo de elemento inválido.');
  });
  editingIndex = null;
  insertionIndex = null;
  project = {
    format: 'la-nota-verde-score', version: 1,
    title: typeof source.title === 'string' ? source.title.slice(0, 80) : 'Práctica importada',
    tempo: Math.min(220, Math.max(40, Number(source.tempo) || 88)),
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
  const type: Record<Duration, string> = { 1:'whole',2:'half',4:'quarter',8:'eighth',16:'16th' };
  const bars = measures(data.events).map((bar, index) => {
    const attributes = index === 0
      ? '<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
      : '';
    const tempo = index === 0
      ? '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' + data.tempo + '</per-minute></metronome></direction-type><sound tempo="' + data.tempo + '"/></direction>'
      : '';
    const notes = bar.map((entry) => {
      const positions: (Position | null)[] = entry.kind === 'chord' ? entry.notes : [entry.kind === 'rest' ? null : entry];
      return positions.map((note, index) => {
        const body = note ? xmlPitch(pitch(note)) : '<rest/>';
        const technique = note
          ? '<notations><technical><string>' + note.string + '</string><fret>' + note.fret + '</fret></technical></notations>' : '';
        return '<note>' + (index ? '<chord/>' : '') + body + '<duration>' + durationUnits[entry.duration] + '</duration><voice>1</voice><type>' + type[entry.duration] + '</type><staff>1</staff>' + technique + '</note>';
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
  if (!activeScore) { status.textContent = 'La partitura todavía se está generando. Intenta otra vez en un momento.'; return; }
  try {
    const bytes = new alphaTab.exporter.Gp7Exporter().export(activeScore, api.settings);
    const fileBytes = new Uint8Array(bytes);
    download(new Blob([fileBytes.buffer], { type: 'application/octet-stream' }), filename(project.title, 'gp'));
    status.textContent = 'Archivo Guitar Pro 7+ exportado.';
  } catch (error) { status.textContent = error instanceof Error ? error.message : 'No se pudo exportar Guitar Pro.'; }
}
function exportTex(): void {
  if (!activeScore) { status.textContent = 'La partitura todavía se está generando. Intenta otra vez en un momento.'; return; }
  try {
    const text = new alphaTab.exporter.AlphaTexExporter().exportToString(activeScore, api.settings);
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
  imported = false;
  activeScore = null;
  if (name.endsWith('.json')) {
    importOwn(JSON.parse(await file.text()));
    return;
  }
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
function playEntry(entry: Entry, start: number, beatSeconds: number): void {
  if (!audio || entry.kind === 'rest') return;
  if (entry.kind === 'chord') {
    for (const note of entry.notes) playEntry({ kind: 'note', ...note, duration: entry.duration }, start, beatSeconds);
    return;
  }
  const midi = pitch(entry);
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const length = beatSeconds * durationUnits[entry.duration] / 4;
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.18, start + 0.012);
  gain.gain.setValueAtTime(0.13, Math.max(start + 0.02, start + length - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}
function playSequence(): void {
  if (!project.events.length) { status.textContent = 'Añade notas o carga una práctica antes de reproducir.'; return; }
  if (!window.AudioContext) { status.textContent = 'Este navegador no ofrece reproducción de audio.'; return; }
  window.clearTimeout(playTimer);
  audio ??= new AudioContext();
  void audio.resume().then(() => {
    const beat = 60 / project.tempo;
    let cursor = audio!.currentTime + 0.08;
    for (const entry of project.events) {
      playEntry(entry, cursor, beat);
      cursor += beat * durationUnits[entry.duration] / 4;
    }
    playButton.disabled = true;
    playButton.textContent = '♪ Reproduciendo…';
    playTimer = window.setTimeout(() => {
      playButton.disabled = false;
      playButton.textContent = '▶ Escuchar';
    }, Math.max(0, (cursor - audio!.currentTime) * 1000));
  }).catch(() => { status.textContent = 'No fue posible iniciar el audio.'; });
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
  durationInput.focus({ preventScroll: true });
});
document.querySelector<HTMLButtonElement>('#clear-score')?.addEventListener('click', () => {
  editingIndex = null;
  insertionIndex = null;
  project.events = [];
  render();
  status.textContent = 'La secuencia está vacía. Puedes empezar desde cero.';
});
titleInput.addEventListener('input', scheduleRender);
tempoInput.addEventListener('input', scheduleRender);
playButton.addEventListener('click', playSequence);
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
  const cached = localStorage.getItem(storageKey);
  if (cached) importOwn(JSON.parse(cached));
  else if (!new URLSearchParams(location.search).has('acorde')) loadPractice('warmup');
} catch { loadPractice('warmup'); }

const params = new URLSearchParams(location.search);
const transfer = params.get('acorde');
const duration = clampDuration(Number(params.get('duracion') ?? 1));
if (transfer !== null) {
  history.replaceState(null, '', location.pathname);
  const frets = transfer.split(',');
  if (frets.length === 6 && frets.every(fret => /^(x|[0-9]|1[0-9]|2[0-4])$/.test(fret))) {
    const notes = frets.flatMap((fret, i) => fret === 'x' ? [] : [{ string: 6 - i, fret: Number(fret) }]);
    if (project.events.length >= 256) {
      showBarWarning('La práctica alcanzó el límite de 256 elementos. Guarda el proyecto y continúa en otro.');
    } else if (notes.length) {
      project.events.push(notes.length === 1
        ? { kind: 'note', ...notes[0], duration, fromWriter: true }
        : { kind: 'chord', notes, duration });
      render();
      status.textContent = 'Acorde añadido al final de la partitura.';

      preview.scrollIntoView({ block: 'center' });
    }
  }
}
