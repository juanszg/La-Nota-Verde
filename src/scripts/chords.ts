export const tuning = [40, 45, 50, 55, 59, 64];
export const pitches = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
export const octaved = (midi:number) => pitches[midi % 12] + (Math.floor(midi / 12) - 1);
// Semitone signatures relative to the root, with explicit names for compound intervals.
const patterns = ([
  ['', 'mayor', '0 4 7', '1 · 3 · 5'], ['m', 'menor', '0 3 7', '1 · ♭3 · 5'],
  ['dim', 'disminuido', '0 3 6', '1 · ♭3 · ♭5'], ['aug', 'aumentado', '0 4 8', '1 · 3 · ♯5'],
  ['sus2', 'suspendido de segunda', '0 2 7', '1 · 2 · 5'], ['sus4', 'suspendido de cuarta', '0 5 7', '1 · 4 · 5'],
  ['5', 'quinta', '0 7', '1 · 5'],
  ['6', 'mayor con sexta', '0 4 7 9', '1 · 3 · 5 · 6'], ['m6', 'menor con sexta', '0 3 7 9', '1 · ♭3 · 5 · 6'],
  ['7', 'séptima dominante', '0 4 7 10', '1 · 3 · 5 · ♭7'], ['maj7', 'séptima mayor', '0 4 7 11', '1 · 3 · 5 · 7'],
  ['m7', 'menor séptima', '0 3 7 10', '1 · ♭3 · 5 · ♭7'], ['m(maj7)', 'menor con séptima mayor', '0 3 7 11', '1 · ♭3 · 5 · 7'],
  ['m7♭5', 'semidisminuido', '0 3 6 10', '1 · ♭3 · ♭5 · ♭7'], ['dim7', 'disminuido séptima', '0 3 6 9', '1 · ♭3 · ♭5 · 𝄫7'],
  ['add9', 'mayor con novena añadida', '0 2 4 7', '1 · 3 · 5 · 9'], ['madd9', 'menor con novena añadida', '0 2 3 7', '1 · ♭3 · 5 · 9'],
  ['7sus4', 'séptima suspendida', '0 5 7 10', '1 · 4 · 5 · ♭7'],
  ['9', 'novena dominante', '0 2 4 7 10', '1 · 3 · 5 · ♭7 · 9'], ['maj9', 'novena mayor', '0 2 4 7 11', '1 · 3 · 5 · 7 · 9'],
  ['m9', 'menor novena', '0 2 3 7 10', '1 · ♭3 · 5 · ♭7 · 9'],
  ['7♭9', 'séptima con novena bemol', '0 1 4 7 10', '1 · 3 · 5 · ♭7 · ♭9'],
  ['7♯9', 'séptima con novena sostenida', '0 3 4 7 10', '1 · 3 · 5 · ♭7 · ♯9'],
  ['11', 'undécima dominante', '0 2 4 5 7 10', '1 · 3 · 5 · ♭7 · 9 · 11'],
  ['m11', 'menor undécima', '0 2 3 5 7 10', '1 · ♭3 · 5 · ♭7 · 9 · 11'],
  ['13', 'decimotercera dominante', '0 2 4 7 9 10', '1 · 3 · 5 · ♭7 · 9 · 13'],
] as const).map(([suffix, quality, degrees, formula]) => ({suffix, quality, intervals:degrees.split(' ').map(Number), formula}));
export const validFret = (value:string) => /^(x|[0-9]{1,2})$/i.test(value);

export function recognizeChord(sounding: number[]) {
  const bass = Math.min(...sounding) % 12;
  const classes = [...new Set(sounding.map(midi => midi % 12))];
  const matches: (typeof patterns[number] & {root:number; omitted:boolean})[] = [];
  for (const root of classes) {
    const intervals = classes.map(pc => (pc - root + 12) % 12).sort((a,b) => a-b).join(' ');
    for (const pattern of patterns) {
      const exact = pattern.intervals.join(' ') === intervals;
      const omitted = !exact && pattern.intervals.length >= 4 && pattern.intervals.includes(7) &&
        pattern.intervals.filter(i => i !== 7).join(' ') === intervals;
      if (exact || omitted) matches.push({...pattern,root,omitted});
    }
  }
  matches.sort((a,b) => Number(a.omitted) - Number(b.omitted) || Number(b.root === bass) - Number(a.root === bass));
  const format = (match: typeof matches[number]) => pitches[match.root] + match.suffix + (bass !== match.root ? '/' + pitches[bass] : '') + (match.omitted ? ' (sin quinta)' : '');
  const best = matches[0];
  return { bass, classes, best, names: matches.map(format) };
}

export function drawFretboard(grid: HTMLElement, frets: string[], root?: number) {
  const pressed = [...new Set(frets.filter(f => validFret(f) && Number(f) > 0).map(Number))].sort((a,b) => a - b);
  const first = pressed[0] || 1;
  const last = pressed.at(-1) || first;
  const columns: (number | null)[] = [];
  if (last - first < 6) {
    for (let fret = first; fret <= Math.max(last, first + 3); fret++) columns.push(fret);
  } else {
    pressed.forEach((fret,i) => {
      if (i && fret - pressed[i - 1] > 1) columns.push(null);
      columns.push(fret);
    });
  }
  const header = columns.map(fret => '<span>' + (fret ?? '…') + '</span>').join('');
  const rows = [];
  const description = [];
  for (let i = 5; i >= 0; i--) {
    const fret = frets[i];
    const midi = tuning[i] + Number(fret);
    const marker = validFret(fret) && fret !== 'x'
      ? '<span class="writer-marker ' + (midi % 12 === root ? 'writer-root' : 'writer-note') + '">' + pitches[midi % 12] + '</span>'
      : '';
    const label = (6-i) + '.ª';
    if (fret === 'x') description.push(label + ' silenciada');
    else if (marker) description.push(label + ', traste ' + Number(fret) + ', ' + octaved(midi) + (midi % 12 === root ? ', raíz' : ''));
    const cells = columns.map(position => '<span class="writer-cell writer-fret" style="--gauge:' + (2 + (5-i)*.5) + 'px">' + (position === Number(fret) && marker ? marker : '') + '</span>').join('');
    rows.push('<span class="writer-cell">' + label + '</span><span class="writer-cell writer-muted">' +
      (marker && Number(fret) === 0 ? marker : fret === 'x' ? '×' : '') + '</span>' + cells);
  }
  grid.style.gridTemplateColumns = '1.7rem 1.8rem repeat(' + columns.length + ',minmax(0,1fr))';
  grid.innerHTML = '<span></span><span>0/x</span>' + header + rows.join('');
  grid.setAttribute('aria-label', 'Diapasón. ' + description.join('; '));
}

export function drawPiano(keys: HTMLElement, sounding: number[], root?: number) {
  const interactive = keys.getAttribute('role') === 'group';
  const first = interactive ? tuning[0] : Math.floor(Math.min(40, ...sounding) / 12) * 12;
  const end = interactive ? tuning[5] + 25 : Math.floor(Math.max(64, ...sounding) / 12) * 12 + 12;
  const black = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
  const whites = Array.from({ length: end - first }, (_, i) => first + i).filter(midi => !black(midi)).length;
  keys.style.setProperty('--keyboard-width', 'calc(' + whites + ' * var(--white-width))');
  keys.style.setProperty('--black-width', 'calc(100% / ' + whites + ' * var(--black-ratio))');

  // Reuse the buttons so keyboard focus and horizontal scrolling survive every edit.
  if (keys.childElementCount !== end - first || !interactive) {
    keys.replaceChildren();
    let whiteIndex = 0;
    for (let midi = first; midi < end; midi++) {
      const key = document.createElement(interactive ? 'button' : 'span');
      if (key instanceof HTMLButtonElement) {
        key.type = 'button';
        key.dataset.midi = String(midi);
        key.setAttribute('aria-label', octaved(midi));
      }
      if (black(midi)) {
        key.classList.add('black');
        key.style.left = whiteIndex / whites * 100 + '%';
      } else {
        whiteIndex++;
      }
      keys.append(key);
    }
  }
  for (let midi = first; midi < end; midi++) {
    const key = keys.children[midi - first];
    const active = sounding.includes(midi);
    key.classList.toggle('writer-root', active && midi % 12 === root);
    key.classList.toggle('writer-note', active && midi % 12 !== root);
    if (interactive) key.setAttribute('aria-pressed', String(active));
    key.textContent = interactive || active ? octaved(midi) : '';
  }
  keys.setAttribute('aria-label', 'Piano · ' + sounding.map(octaved).join(' · '));
}
