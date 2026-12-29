export function playClick(context: AudioContext, time: number, accent: boolean, tone = 'wood', output: AudioNode = context.destination) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = tone === 'digital' ? 'square' : tone === 'bell' ? 'sine' : 'triangle';
  osc.frequency.value = tone === 'bell' ? (accent ? 1320 : 990) : tone === 'wood' ? (accent ? 880 : 620) : (accent ? 1100 : 760);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(accent ? .22 : .14, time + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, time + (tone === 'bell' ? .22 : .075));
  osc.connect(gain).connect(output);
  osc.start(time);
  osc.stop(time + (tone === 'bell' ? .24 : .08));
}
