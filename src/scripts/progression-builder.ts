import { progressionTransfer, rhythmForLength } from '../data/score';
import type { AlphaTabApi } from '@coderline/alphatab';
import { chordFor, durations, meters, slotCount, writeProgression, type Slot } from '../data/progression';
import { tuning } from './chords';
import { playClick } from './metronome';
import { loadSamples, playSample } from './score-instruments';

const panel = document.querySelector<HTMLElement>('#progresion')!;
const family = panel.querySelector<HTMLSelectElement>('#progression-family')!;
const meter = panel.querySelector<HTMLSelectElement>('#progression-meter')!;
const tempo = panel.querySelector<HTMLInputElement>('#progression-tempo')!;
const duration = panel.querySelector<HTMLSelectElement>('#progression-duration')!;
const durationLabel = panel.querySelector<HTMLElement>('#duration-label')!;
const remove = panel.querySelector<HTMLButtonElement>('#progression-remove')!;
const exportScore = panel.querySelector<HTMLButtonElement>('#progression-export')!;
const play = panel.querySelector<HTMLButtonElement>('#progression-play')!;
const click = panel.querySelector<HTMLInputElement>('#progression-click')!;
const status = panel.querySelector<HTMLElement>('#progression-status')!;
const summary = panel.querySelector<HTMLElement>('#progression-summary')!;
const count = panel.querySelector<HTMLElement>('#progression-count')!;
const empty = panel.querySelector<HTMLElement>('#progression-empty')!;
const score = panel.querySelector<HTMLElement>('#progression-score')!;
const buttons = [...panel.querySelectorAll<HTMLButtonElement>('[data-slot]')];
const moves = [...panel.querySelectorAll<HTMLButtonElement>('[data-move]')];
const palette = [...panel.querySelectorAll<HTMLButtonElement>('[data-chord]')];
const storageKey = 'lnv-guitar-progression-v1';
const slots: (Slot | null)[] = Array(slotCount).fill(null);
let selected = 0;
let api: AlphaTabApi | undefined;
let loading: Promise<void> | undefined;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let frame = 0;

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (!saved || !Array.isArray(saved.slots)) return;
    slots.forEach((_, i) => {
      const slot = saved.slots[i];
      if (slot && chordFor(slot.name) && durations.some(item => item.length === slot.length)) {
        slots[i] = { name:slot.name, length:slot.length };
      }
    });
    if (meters[saved.meter]) meter.selectedIndex = saved.meter;
    if (saved.tempo >= 40 && saved.tempo <= 220) tempo.value = String(saved.tempo);
    selected = Math.max(0, slots.indexOf(null));
  } catch {
    status.textContent = 'No se pudo recuperar la progresión guardada.';
  }
}

function select(index: number) {
  selected = index;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
  durationLabel.textContent = 'Duración del espacio ' + (index + 1);
  duration.value = String(slots[index]?.length ?? 0);
  remove.disabled = !slots[index];
  moves.forEach(button => {
    const destination = index + Number(button.dataset.move);
    button.disabled = !slots[index] || destination < 0 || destination >= slotCount;
  });
}

function stop() {
  cancelAnimationFrame(frame);
  output?.disconnect();
  output = undefined;
  play.textContent = '▶ Escuchar';
  buttons.forEach(button => button.classList.remove('is-playing'));
}

function renderScore(tex: string) {
  if (api) {
    api.tex(tex);
    return;
  }
  loading ??= import('@coderline/alphatab').then(({ AlphaTabApi }) => {
    api = new AlphaTabApi(score, {
      core: { useWorkers:false, enableLazyLoading:false, fontDirectory:import.meta.env.BASE_URL + 'font/' },
    });
    api.error.on(() => { status.textContent = 'No se pudo mostrar la partitura.'; });
    if (slots.some(Boolean)) renderScore(writeProgression(slots, meters[meter.selectedIndex], Number(tempo.value)).tex);
  }).catch(() => {
    loading = undefined;
    status.textContent = 'No se pudo cargar la partitura. Vuelve a intentarlo al cambiar un acorde.';
  });
}

function update() {
  stop();
  buttons.forEach((button, i) => {
    const slot = slots[i];
    const label = slot ? durations.find(item => item.length === slot.length)!.label : 'Vacío';
    button.toggleAttribute('data-filled', !!slot);
    button.draggable = !!slot;
    button.querySelector('strong')!.textContent = slot?.name ?? '+';
    button.querySelector('small')!.textContent = label;
    button.setAttribute('aria-label', 'Espacio ' + (i + 1) + ' · ' + (slot ? slot.name + ' · ' : '') + label);
  });
  select(selected);
  const result = writeProgression(slots, meters[meter.selectedIndex], Number(tempo.value));
  count.textContent = result.timeline.length + ' de ' + slotCount;
  summary.textContent = result.timeline.length ? result.bars + (result.bars === 1 ? ' compás' : ' compases') : '';
  play.disabled = exportScore.disabled = !result.timeline.length;
  empty.hidden = !!result.timeline.length;
  score.hidden = !result.timeline.length;
  if (result.timeline.length) {
    try { renderScore(result.tex); }
    catch { status.textContent = 'No se pudo mostrar la partitura.'; }
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify({ slots, meter:meter.selectedIndex, tempo:Number(tempo.value) }));
  } catch {
    status.textContent = 'La progresión está disponible en esta pestaña. El navegador no permitió guardarla.';
  }
}

function put(name: string, index: number, advance: boolean) {
  const previous = slots[index];
  slots[index] = { name, length:previous?.length ?? (index === selected ? Number(duration.value) : 0) };
  const next = slots.findIndex((slot, i) => !slot && i > index);
  selected = advance && !previous && next !== -1 ? next : index;
  status.textContent = name + ' · Espacio ' + (index + 1);
  update();
}

function move(from: number, to: number) {
  if (!slots[from] || from === to || to < 0 || to >= slotCount) return;
  [slots[from], slots[to]] = [slots[to], slots[from]];
  selected = to;
  update();
}

family.addEventListener('change', () => {
  palette.forEach(button => {
    if (button.dataset.family !== undefined) button.hidden = Number(button.dataset.family) !== family.selectedIndex;
  });
});
palette.forEach(button => {
  button.addEventListener('click', () => put(button.dataset.chord!, selected, true));
  button.addEventListener('dragstart', event => {
    event.dataTransfer?.setData('text/plain', 'chord:' + button.dataset.chord);
  });
});
buttons.forEach((button, index) => {
  button.addEventListener('click', () => select(index));
  button.addEventListener('dragstart', event => {
    event.dataTransfer?.setData('text/plain', 'slot:' + index);
  });
  button.addEventListener('dragover', event => {
    event.preventDefault();
    button.classList.add('drop-target');
  });
  button.addEventListener('dragleave', () => button.classList.remove('drop-target'));
  button.addEventListener('drop', event => {
    event.preventDefault();
    button.classList.remove('drop-target');
    const [type, value] = (event.dataTransfer?.getData('text/plain') ?? '').split(':');
    if (type === 'chord' && chordFor(value)) put(value, index, false);
    if (type === 'slot' && Number.isInteger(Number(value))) move(Number(value), index);
  });
});
moves.forEach(button => button.addEventListener('click', () => move(selected, selected + Number(button.dataset.move))));
remove.addEventListener('click', () => {
  slots[selected] = null;
  status.textContent = 'Espacio ' + (selected + 1) + ' vacío.';
  update();
});
duration.addEventListener('change', () => {
  const slot = slots[selected];
  if (!slot) return;
  slot.length = Number(duration.value);
  update();
});
exportScore.addEventListener('click', () => {
  const signature = meters[meter.selectedIndex];
  const bpm = Number(tempo.value);
  const { timeline } = writeProgression(slots, signature, bpm);
  if (!timeline.length) return;
  const events = timeline.map(({ frets, length }) => {
    const rhythm = rhythmForLength(length);
    const notes = frets.flatMap((fret, i) => fret < 0 ? [] : [{ string: 6 - i, fret }]);
    return notes.length
      ? { kind: 'chord', notes, ...rhythm }
      : { kind: 'rest', ...rhythm };
  });
  try {
    sessionStorage.setItem(progressionTransfer, JSON.stringify({
      format: 'la-nota-verde-score', version: 1, title: 'Mi progresión',
      tempo: bpm, meter: signature.label, events,
    }));
    stop();
    location.assign('/escribe?progresion=1');
  } catch {
    status.textContent = 'El navegador bloqueó el traslado. Permite el almacenamiento de esta pestaña e inténtalo de nuevo.';
  }
});
meter.addEventListener('change', update);
tempo.addEventListener('change', () => {
  tempo.value = String(Math.min(220, Math.max(40, Math.round(Number(tempo.value) || 88))));
  update();
});

async function listen() {
  if (output) { stop(); return; }
  if (!window.AudioContext) { status.textContent = 'Este navegador no admite reproducción de audio.'; return; }
  context ??= new AudioContext();
  const clock = context;
  const bus = clock.createGain();
  bus.gain.value = .7;
  bus.connect(clock.destination);
  output = bus;
  play.textContent = '■ Detener';
  try {
    await Promise.all([clock.resume(), loadSamples(clock)]);
    if (bus !== output) return;
    const signature = meters[meter.selectedIndex];
    const { timeline, total } = writeProgression(slots, signature, Number(tempo.value));
    const unit = 60 / Number(tempo.value) / 8;
    const start = clock.currentTime + .05;
    for (const entry of timeline) {
      entry.frets.forEach((fret, i) => {
        if (fret >= 0) playSample(bus, 'guitar', tuning[i] + fret, start + entry.start * unit, entry.length * unit);
      });
    }
    if (click.checked) {
      for (let tick = 0; tick < total; tick += signature.pulse) {
        playClick(clock, start + tick * unit, tick % signature.length === 0, 'wood', bus);
      }
    }
    let last = -1;
    function follow() {
      if (output !== bus) return;
      const position = (clock.currentTime - start) / unit;
      if (position >= total) { stop(); return; }
      const current = timeline.find(entry => position >= entry.start && position < entry.start + entry.length);
      if (current && last !== current.index) {
        buttons.forEach((button, i) => button.classList.toggle('is-playing', i === current.index));
        last = current.index;
      }
      frame = requestAnimationFrame(follow);
    }
    follow();
  } catch {
    if (output === bus) {
      stop();
      status.textContent = 'No se pudo reproducir la progresión.';
    }
  }
}
play.addEventListener('click', listen);
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
restore();
update();
