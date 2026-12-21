// SONiVOX nylon C4: the sample's loop positions and tuning match the ear trainer.
const loopStart = 1099 / 22050;
const loopEnd = 1184 / 22050;
const rateFor = (midi: number) => 2 ** ((midi - 60 + .12) / 12);
let context: AudioContext;
let sample: Promise<AudioBuffer> | undefined;
let stopCurrent: (() => void) | undefined;

function loadSample(ctx: AudioContext) {
  sample ??= fetch('/audio/guitar/nylon-c4.wav').then(async response => {
    if (!response.ok) throw Error('Guitar sample unavailable');
    return ctx.decodeAudioData(await response.arrayBuffer());
  }).catch(error => { sample = undefined; throw error; });
  return sample;
}

document.querySelectorAll<HTMLElement>('.technique').forEach(section => {
  const steps = [...section.querySelectorAll<HTMLButtonElement>('button[data-midi]')];
  const pitches = section.querySelectorAll('.pitch-row b');
  const tip = section.querySelector<HTMLElement>('.step-tip')!;
  const play = section.querySelector<HTMLButtonElement>('.play-example')!;
  const label = play.querySelector('.play-label')!;
  const symbol = play.querySelector('.play-symbol')!;
  const initialLabel = play.getAttribute('aria-label')!;
  let voice: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let frame = 0;

  function select(index: number, sounding = false) {
    steps.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      button.classList.toggle('is-sounding', sounding && i === index);
      pitches[i].classList.toggle('is-sounding', sounding && i === index);
    });
    tip.textContent = steps[index].dataset.tip!;
  }

  function stop() {
    stopCurrent = undefined;
    cancelAnimationFrame(frame);
    if (voice) {
      voice.onended = null;
      try { voice.stop(); } catch { /* The source may not have started. */ }
      voice.disconnect();
      voice = undefined;
      gain?.disconnect();
    }
    section.querySelectorAll('.is-sounding').forEach(el => el.classList.remove('is-sounding'));
    tip.setAttribute('aria-live','polite');
    play.setAttribute('aria-pressed','false');
    play.setAttribute('aria-label', initialLabel);
    label.textContent = 'Escuchar ejemplo';
    symbol.textContent = '▶';
  }

  steps.forEach((button, i) => button.addEventListener('click', () => { stopCurrent?.(); select(i); }));

  play.addEventListener('click', async () => {
    const wasPlaying = play.getAttribute('aria-pressed') === 'true';
    stopCurrent?.();
    if (wasPlaying) return;
    // Each invocation owns its cancellation token, including while audio is loading.
    const cancel = () => stop();
    stopCurrent = cancel;
    play.setAttribute('aria-pressed','true');
    play.setAttribute('aria-label','Detener ejemplo');
    label.textContent = 'Detener';
    symbol.textContent = '■';
    try {
      context ??= new AudioContext();
      const [, buffer] = await Promise.all([context.resume(), loadSample(context)]);
      if (stopCurrent !== cancel) return;
      voice = context.createBufferSource();
      gain = context.createGain();
      voice.buffer = buffer;
      voice.loop = true;
      voice.loopStart = loopStart;
      voice.loopEnd = loopEnd;
      voice.connect(gain).connect(context.destination);
      const tapping = section.id === 'tapping';
      const beat = tapping ? .44 : .76;
      const start = context.currentTime + .05;
      const end = start + beat * steps.length;
      let previous = rateFor(Number(steps[0].dataset.midi));
      voice.playbackRate.setValueAtTime(previous, start);
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.64,start + .005);
      gain.gain.exponentialRampToValueAtTime(.28,start + .23);
      for (let i = 1; i < steps.length; i++) {
        const at = start + i * beat;
        const next = rateFor(Number(steps[i].dataset.midi));
        voice.playbackRate.setValueAtTime(previous, at);
        voice.playbackRate.exponentialRampToValueAtTime(next, at + (tapping ? .012 : section.id === 'bends' ? .36 : .19));
        if (tapping) {
          gain.gain.setValueAtTime(.19,at);
          gain.gain.linearRampToValueAtTime(i === 2 ? .58 : .4,at + .012);
          gain.gain.exponentialRampToValueAtTime(.19,at + .22);
        }
        previous = next;
      }
      gain.gain.setValueAtTime(tapping ? .19 : .28,end - .23);
      gain.gain.exponentialRampToValueAtTime(.001,end);
      voice.onended = () => { if (stopCurrent === cancel) stop(); };
      voice.start(start);
      voice.stop(end);
      tip.setAttribute('aria-live','off');
      let shown = -1;
      function followAudio() {
        if (stopCurrent !== cancel) return;
        const index = Math.min(steps.length - 1, Math.floor((context.currentTime - start) / beat));
        if (index >= 0 && index !== shown) { select(index, true); shown = index; }
        frame = requestAnimationFrame(followAudio);
      }
      followAudio();
    } catch {
      if (stopCurrent === cancel) {
        stop();
        tip.textContent = 'No se pudo reproducir el ejemplo. Pulsa Escuchar ejemplo para reintentar.';
      }
    }
  });
});
window.addEventListener('pagehide', () => stopCurrent?.());
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCurrent?.(); });
