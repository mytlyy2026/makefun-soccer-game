// Synthesized sound for Pocket Pitch Soccer: a whistle, a kick, a save,
// and a crowd that swells when the ball crosses the line. Everything is
// built from oscillators and filtered noise — no audio files, no network.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    crowdGain: null,
    crowdSource: null,
    enabled: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.enabled = true;
    } catch {
      return false;
    }
    return true;
  }

  // Call from the first user gesture; browsers block sound before one.
  audio.unlock = function unlock() {
    if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  function tone(freq, dur, type, gain, slideTo) {
    if (!audio.enabled || audio.muted || !audio.ctx) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (!audio.enabled || audio.muted || !audio.ctx) return;
    const t0 = audio.ctx.currentTime;
    const len = Math.floor(audio.ctx.sampleRate * dur);
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 900;
    filter.Q.value = 0.6;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(audio.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  // One event from the match: kick, pass, shoot, tackle, save, goal, whistle.
  audio.play = function play(event) {
    if (!audio.enabled || audio.muted) return;
    switch (event.type) {
      case 'pass':
        tone(190, 0.09, 'sine', 0.14, 120);
        break;
      case 'shoot':
        tone(140, 0.14, 'sine', 0.2, 70);
        noise(0.08, 0.1, 1400);
        break;
      case 'tackle':
        noise(0.1, 0.14, 500);
        break;
      case 'save':
        tone(520, 0.08, 'square', 0.06, 700);
        noise(0.25, 0.16, 1100);
        break;
      case 'goal':
        // The crowd roars: a long swell of noise, then a whistle.
        noise(1.6, 0.3, 1000);
        tone(880, 0.12, 'square', 0.05);
        setTimeout(() => tone(880, 0.12, 'square', 0.05), 160);
        break;
      case 'whistle':
        tone(2350, 0.16, 'square', 0.07);
        setTimeout(() => tone(2350, 0.3, 'square', 0.07), 200);
        break;
      default:
        break;
    }
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  return audio;
}
