const tones: Record<string, [number, number, number, OscillatorType]> = {
  throw: [690, 190, 0.15, "triangle"],
  ricochet: [890, 1390, 0.08, "sine"],
  blink: [180, 1100, 0.2, "sawtooth"],
  slash: [900, 70, 0.12, "sawtooth"],
  shot: [135, 32, 0.16, "square"],
  rail: [1220, 110, 0.22, "sawtooth"],
  emp: [460, 32, 0.6, "sine"],
  hit: [210, 55, 0.07, "square"],
  hurt: [180, 40, 0.28, "sawtooth"],
  pickup: [660, 990, 0.13, "sine"],
  warn: [330, 650, 0.3, "triangle"],
  alarm: [350, 110, 0.5, "square"],
  unlock: [410, 820, 0.24, "triangle"],
};
export class Synth {
  ctx?: AudioContext;
  muted = false;
  beat = 0;
  start() {
    this.ctx ??= new AudioContext();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  play(key: string, volume = 0.055) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const [a, b, d, w] = tones[key] ?? [55, 39, 0.26, "sine"];
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    osc.type = w;
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + d);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(t + d + 0.01);
  }
  tick(dt: number, heat: number) {
    this.beat -= dt;
    if (this.beat <= 0) {
      this.beat = 0.82 - heat * 0.003;
      this.play("bass", 0.035);
    }
  }
}
