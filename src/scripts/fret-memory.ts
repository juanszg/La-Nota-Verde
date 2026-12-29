const section = document.querySelector<HTMLElement>('#memoria')!;
const board = section.querySelector<HTMLElement>('.board')!;
const selector = section.querySelector<HTMLSelectElement>('#memory-note')!;
const target = section.querySelector<HTMLElement>('#memory-target')!;
const count = section.querySelector<HTMLOutputElement>('#memory-count')!;
const progress = section.querySelector<HTMLProgressElement>('#memory-progress')!;
const feedback = section.querySelector<HTMLElement>('#memory-feedback')!;
const hints = section.querySelector<HTMLButtonElement>('#memory-hints')!;
const positions = [...board.querySelectorAll<HTMLButtonElement>('.position')];
const strings = [...document.querySelectorAll<HTMLElement>('#fretboard-strings .guitar-string')];
const labels = [...section.querySelectorAll<HTMLElement>('[data-string-label]')];
const remaining = [...section.querySelectorAll<HTMLElement>('[data-remaining]')];
const handedness = document.querySelector<HTMLButtonElement>('#handedness-toggle')!;
const accidentals = document.querySelector<HTMLButtonElement>('#accidental-toggle')!;
const sharp = ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
const flat = ['Do','Re♭','Re','Mi♭','Mi','Fa','Sol♭','Sol','La♭','La','Si♭','Si'];
const found = new Set<HTMLButtonElement>();
let answers: HTMLButtonElement[] = [];
let reveal = false;
let missed: HTMLButtonElement | undefined;

function noteName(pitch: number): string {
  const names = accidentals.getAttribute('aria-pressed') === 'true' ? flat : sharp;
  return names[pitch] + ' · ' + document.querySelector<HTMLElement>('[data-pitch-filter="' + pitch + '"] .note-filter-name')!.textContent;
}

function update() {
  const missing = answers.filter(button => !found.has(button));
  count.textContent = found.size + ' de ' + answers.length + ' encontradas';
  progress.max = answers.length;
  progress.value = found.size;
  hints.disabled = !missing.length;
  hints.setAttribute('aria-pressed', String(reveal));
  hints.textContent = reveal ? 'Ocultar trastes' : 'Mostrar trastes';
  positions.forEach(button => {
    const correct = found.has(button);
    const hint = reveal && missing.includes(button);
    button.setAttribute('aria-pressed', String(correct));
    button.classList.toggle('hint', hint);
    button.classList.toggle('miss', button === missed);
    button.querySelector('span')!.textContent = correct || hint ? selector.options[selector.selectedIndex].text.split(' · ')[1] : button === missed ? '×' : '';
  });
  remaining.forEach((item, i) => {
    const frets = missing.filter(button => Number(button.dataset.string) === i + 1).map(button => button.dataset.fret);
    item.classList.toggle('complete', !frets.length);
    item.querySelector('span')!.textContent = !frets.length ? '✓ Completa'
      : reveal ? (frets.length === 1 ? 'Traste ' : 'Trastes ') + frets.join(' y ')
      : frets.length === 1 ? 'Falta 1' : 'Faltan ' + frets.length;
  });
}

function startRound() {
  found.clear();
  missed = undefined;
  reveal = false;
  answers = positions.filter(button => {
    const string = Number(button.dataset.string);
    const midi = Number(strings[string - 1].dataset.openMidi) + Number(button.dataset.fret);
    return midi % 12 === Number(selector.value);
  });
  target.textContent = noteName(Number(selector.value));
  feedback.textContent = 'Busca ' + answers.length + ' posiciones. Los trastes 0 y 12 también cuentan.';
  update();
}

function syncNames() {
  const pitch = Number(selector.value);
  selector.replaceChildren(...sharp.map((_, i) => new Option(noteName(i), String(i))));
  selector.value = String(pitch);
  target.textContent = noteName(pitch);
  strings.forEach((row, i) => {
    const name = noteName(Number(row.dataset.openMidi) % 12).split(' · ')[1];
    labels[i].textContent = (i + 1) + 'ª ' + name;
    remaining[i].querySelector('strong')!.textContent = 'Cuerda ' + (i + 1) + ' · ' + name;
  });
  update();
}

positions.forEach(button => {
  button.addEventListener('click', () => {
    const position = 'Cuerda ' + button.dataset.string + ' · traste ' + button.dataset.fret;
    missed = undefined;
    if (found.has(button)) feedback.textContent = position + ' · Ya la encontraste.';
    else if (answers.includes(button)) {
      found.add(button);
      if (found.size === answers.length) {
        reveal = false;
        feedback.textContent = '¡Ronda completa! Encontraste todas las posiciones de ' + target.textContent + '.';
      } else feedback.textContent = position + ' · ¡Correcto!';
    } else {
      missed = button;
      feedback.textContent = position + ' · Prueba otra posición.';
    }
    update();
  });
});
selector.addEventListener('change', startRound);
section.querySelector('#memory-reset')!.addEventListener('click', startRound);
section.querySelector('#memory-next')!.addEventListener('click', () => {
  selector.selectedIndex = (selector.selectedIndex + 1 + Math.floor(Math.random() * 11)) % 12;
  startRound();
});
hints.addEventListener('click', () => {
  reveal = !reveal;
  missed = undefined;
  update();
});
const tuningObserver = new MutationObserver(() => {
  syncNames();
  startRound();
});
strings.forEach(row => tuningObserver.observe(row, { attributes:true, attributeFilter:['data-open-midi'] }));
new MutationObserver(syncNames).observe(accidentals, { attributes:true, attributeFilter:['aria-pressed'] });
function syncHand() {
  board.classList.toggle('left', handedness.getAttribute('aria-pressed') === 'true');
}
new MutationObserver(syncHand).observe(handedness, { attributes:true, attributeFilter:['aria-pressed'] });
syncHand();
syncNames();
startRound();
