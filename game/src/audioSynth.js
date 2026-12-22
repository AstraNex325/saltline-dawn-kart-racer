// audioSynth: synthesized WebAudio only — engine hum pitched by speed, gull
// cries, the auction bell, item chimes and spray noise. No audio files.
export const audioSynth = {
  ctx: null, engineOsc: null, engineGain: null,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
    return true;
  },
  engine(speedFraction, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(58 + speedFraction * 150 + (boosting ? 42 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.018 + speedFraction * 0.03, t, 0.08);
  },
  tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  bell() { this.tone(1180, 0.9, 'sine', 0.12); this.tone(1760, 0.7, 'sine', 0.05); },
  gullCry() { this.tone(1420, 0.28, 'sawtooth', 0.035, 880); },
  pickup() { this.tone(760, 0.12, 'triangle', 0.09, 1140); },
  boost() { this.tone(320, 0.5, 'triangle', 0.09, 880); },
  bump() { this.tone(120, 0.16, 'square', 0.07, 70); },
  countdown(final) { this.tone(final ? 980 : 520, final ? 0.5 : 0.18, 'triangle', 0.1); },
};
