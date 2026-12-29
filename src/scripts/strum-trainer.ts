import { patterns, progressions, shapes, type Chord } from '../data/strumming';
import { tuning } from './chords';
import { playClick } from './metronome';
import { loadSamples, playSample } from './score-instruments';

const trainer = document.querySelector<HTMLElement>('#rasgueo')!;
const progression = trainer.querySelector<HTMLSelectElement>('#strum-progression')!;
const pattern = trainer.querySelector<HTMLSelectElement>('#strum-pattern')!;
const tempo = trainer.querySelector<HTMLInputElement>('#strum-tempo')!;
const tempoLabel = trainer.querySelector<HTMLOutputElement>('output')!;
const start = trainer.querySelector<HTMLButtonElement>('#strum-start')!;
const metronome = trainer.querySelector<HTMLInputElement>('#strum-click')!;
const guide = trainer.querySelector<HTMLInputElement>('#strum-guide')!;
const status = trainer.querySelector<HTMLElement>('#strum-status')!;
const diagrams = [...trainer.querySelectorAll<HTMLElement>('.diagrams')];
const strokes = [...trainer.querySelectorAll<HTMLElement>('.stroke')];
let context: AudioContext | undefined;
let output: GainNode | undefined;
let frame = 0;
let samplesReady = false;

function show(step: number) {
  const sequence = progressions[progression.selectedIndex];
  const countIn = step < 0;
  const slot = (step + 8) % 8;
  const bar = countIn ? 0 : Math.floor(step / 8) % sequence.length;
  const next = (bar + 1) % sequence.length;
  const cards = diagrams[progression.selectedIndex].children;
  for (let i = 0; i < cards.length; i++) {
    cards[i].classList.toggle('is-current', i === bar);
    cards[i].classList.toggle('is-next', !countIn && slot >= 4 && i === next);
  }
  strokes.forEach((stroke, i) => stroke.classList.toggle('is-current', i === slot && (!countIn || i % 2 === 0)));
  if (countIn) status.textContent = 'Cuenta · ' + (Math.floor(slot / 2) + 1) + ' de 4';
  else status.textContent = sequence[bar] + (slot >= 4 ? ' → ' + sequence[next] : ' · Compás ' + (bar + 1));
}

function reset() {
  const sequence = progressions[progression.selectedIndex];
  diagrams.forEach((diagram, i) => {
    diagram.hidden = i !== progression.selectedIndex;
    for (const card of diagram.children) card.classList.remove('is-current', 'is-next');
  });
  strokes.forEach((stroke, i) => {
    stroke.classList.remove('is-current');
    stroke.querySelector('b')!.textContent = patterns[pattern.selectedIndex].strokes[i];
  });
  status.textContent = 'Listo · ' + sequence[0];
}

function stop() {
  cancelAnimationFrame(frame);
  output?.disconnect();
  output = undefined;
  start.setAttribute('aria-pressed', 'false');
  start.textContent = '▶ Empezar';
  reset();
}

function strum(bus: GainNode, chord: Chord, up: boolean, at: number, interval: number) {
  const notes = shapes[chord].frets.flatMap((fret, i) => fret < 0 ? [] : [tuning[i] + fret]);
  if (up) notes.reverse();
  notes.forEach((midi, i) => {
    const delay = i * .012;
    playSample(bus, 'guitar', midi, at + delay, Math.min(interval * 1.7, .85) - delay);
  });
}

async function begin() {
  if (!window.AudioContext) {
    status.textContent = 'Este navegador no permite reproducir audio.';
    return;
  }
  context ??= new AudioContext();
  const clock = context;
  const bus = clock.createGain();
  bus.gain.value = .7;
  bus.connect(clock.destination);
  output = bus;
  start.setAttribute('aria-pressed', 'true');
  start.textContent = '■ Detener';
  try {
    await clock.resume();
    if (guide.checked && !samplesReady) {
      await loadSamples(clock);
      samplesReady = true;
    }
  } catch {
    if (output === bus) {
      stop();
      status.textContent = 'No se pudo iniciar el audio. Prueba de nuevo.';
    }
    return;
  }
  if (output !== bus) return;
  const sequence = progressions[progression.selectedIndex];
  const rhythm = patterns[pattern.selectedIndex].strokes;
  let step = -8;
  let time = clock.currentTime + .05;
  const pending: { time:number; step:number }[] = [];
  function advance() {
    if (output !== bus) return;
    const now = clock.currentTime;
    if (time < now - .12) time = now;
    // Schedule ahead on the audio clock and display each subdivision when it sounds.
    while (time < now + .12) {
      const interval = 30 / Number(tempo.value);
      const slot = (step + 8) % 8;
      if (slot % 2 === 0 && metronome.checked) playClick(clock, time, slot === 0, 'wood', bus);
      if (step >= 0 && guide.checked && samplesReady && rhythm[slot] !== '·') {
        strum(bus, sequence[Math.floor(step / 8) % sequence.length], rhythm[slot] === '↑', time, interval);
      }
      pending.push({ step, time });
      time += interval;
      step++;
    }
    while (pending.length && pending[0].time <= now) show(pending.shift()!.step);
    frame = requestAnimationFrame(advance);
  }
  advance();
}

start.addEventListener('click', () => output ? stop() : void begin());
progression.addEventListener('change', stop);
pattern.addEventListener('change', stop);
tempo.addEventListener('input', () => { tempoLabel.textContent = tempo.value + ' BPM'; });
trainer.querySelectorAll<HTMLButtonElement>('[data-adjust]').forEach(button => {
  button.addEventListener('click', () => {
    tempo.value = String(Number(tempo.value) + Number(button.dataset.adjust));
    tempo.dispatchEvent(new Event('input'));
  });
});
guide.addEventListener('change', () => {
  if (guide.checked && context && !samplesReady) {
    void loadSamples(context).then(() => { samplesReady = true; }).catch(() => {
      guide.checked = false;
      status.textContent = 'No se pudo cargar la guitarra guía.';
    });
  }
});
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
reset();
