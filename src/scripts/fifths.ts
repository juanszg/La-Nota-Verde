export const majorKeys = ['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F'];
export const minorKeys = ['Am','Em','Bm','F♯m','C♯m','G♯m','D♯m','B♭m','Fm','Cm','Gm','Dm'];
const letters = ['C','D','E','F','G','A','B'];
const names = ['Do','Re','Mi','Fa','Sol','La','Si'];
const pitches = [0,2,4,5,7,9,11];
const signatures = [0,1,2,3,4,5,6,-5,-4,-3,-2,-1];

export function tonality(index: number, minor: boolean, flat: boolean) {
  const signature = flat ? -6 : signatures[index];
  const major = flat ? 'G♭' : majorKeys[index];
  const relativeMinor = flat ? 'E♭m' : minorKeys[index];
  const key = minor ? relativeMinor : major;
  const relative = minor ? major : relativeMinor;
  const order = signature > 0 ? 'FCGDAEB' : 'BEADGCF';
  const altered = order.slice(0, Math.abs(signature));
  const tonic = letters.indexOf(key[0]);
  const scale = letters.map((_, degree) => {
    const i = (tonic + degree) % 7;
    const change = altered.includes(letters[i]) ? Math.sign(signature) : 0;
    const symbol = change > 0 ? '♯' : change < 0 ? '♭' : '';
    return {
      name: letters[i] + symbol,
      spanish: names[i] + symbol,
      midi: 60 + pitches[i] + change + (tonic + degree >= 7 ? 12 : 0),
    };
  });
  const suffixes = minor ? ['m','°','','m','m','',''] : ['','m','m','','','m','°'];
  const degrees = minor ? ['i','ii°','III','iv','v','VI','VII'] : ['I','ii','iii','IV','V','vi','vii°'];
  const chords = scale.map((note, degree) => ({
    name: note.name + suffixes[degree],
    degree: degrees[degree],
    pitches: [degree, degree + 2, degree + 4].map(i => scale[i % 7].midi + (i >= 7 ? 12 : 0)),
  }));
  return { signature, key, relative, scale, chords };
}
