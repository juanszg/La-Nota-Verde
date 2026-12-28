export type Instrument = 'guitar' | 'piano';

type Sample = {
  file: string;
  root: number;
  correction: number;
  loopStart: number;
  loopEnd: number;
  limit: number;
};

const guitar: Sample = {
  file: 'guitar/nylon-c4.wav', root: 60, correction: .12,
  loopStart: 1099 / 22050, loopEnd: 1184 / 22050, limit: Infinity,
};

// The same sample zones and tuning as the solfège keyboard.
const piano: Sample[] = [
  { file:'piano/60.wav', limit:60, root:55, correction:-.32, loopStart:.04607710, loopEnd:.05106576 },
  { file:'piano/65.wav', limit:65, root:59, correction:.20, loopStart:.07428571, loopEnd:.07836735 },
  { file:'piano/70.wav', limit:70, root:63, correction:-.11, loopStart:.06131250, loopEnd:.06450000 },
  { file:'piano/76.wav', limit:76, root:76, correction:-.11, loopStart:.04937500, loopEnd:.05087500 },
  { file:'piano/82.wav', limit:82, root:82, correction:-.11, loopStart:.03700000, loopEnd:.03806250 },
  { file:'piano/87.wav', limit:Infinity, root:95, correction:-.17, loopStart:.02462585, loopEnd:.02512472 },
];

const buffers = new Map<string, AudioBuffer>();
let loading: Promise<void> | undefined;

export function loadSamples(context: AudioContext): Promise<void> {
  loading ??= Promise.all([guitar, ...piano].map(async sample => {
    const response = await fetch(import.meta.env.BASE_URL + 'audio/' + sample.file);
    if (!response.ok) throw new Error('No se pudo cargar ' + sample.file);
    buffers.set(sample.file, await context.decodeAudioData(await response.arrayBuffer()));
  })).then(() => undefined).catch(error => {
    loading = undefined;
    throw error;
  });
  return loading;
}

export function playSample(output: AudioNode, instrument: Instrument, midi: number, start: number, length: number): void {
  const context = output.context;
  const sample = instrument === 'guitar' ? guitar : piano.find(zone => midi <= zone.limit)!;
  const source = context.createBufferSource();
  source.buffer = buffers.get(sample.file)!;
  source.loop = true;
  source.loopStart = sample.loopStart;
  source.loopEnd = sample.loopEnd;
  source.playbackRate.value = 2 ** ((midi - sample.root + sample.correction) / 12);
  const volume = context.createGain();
  const attack = Math.min(.006, length * .15);
  const release = Math.min(.045, length * .25);
  const peak = instrument === 'guitar' ? .48 : .42;
  volume.gain.setValueAtTime(.0001, start);
  volume.gain.exponentialRampToValueAtTime(peak, start + attack);
  volume.gain.exponentialRampToValueAtTime(peak * .35, start + Math.min(.22, length * .6));
  volume.gain.exponentialRampToValueAtTime(peak * .1, start + length - release);
  volume.gain.exponentialRampToValueAtTime(.0001, start + length);
  source.connect(volume).connect(output);
  source.onended = () => { source.disconnect(); volume.disconnect(); };
  source.start(start);
  source.stop(start + length);
}
