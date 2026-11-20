import { VFX_TUNING } from "../data/catalog";

const tones: Record<string, readonly [number, number, number, OscillatorType]> = {
  ...VFX_TUNING.tones,
  blink: [180, 1100, 0.2, "sawtooth"],
  emp: [460, 32, 0.6, "sine"],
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
    const hot = key.endsWith(":hot");
    const [a, b, d, w] = tones[hot ? key.slice(0, -4) : key] ?? [55, 39, 0.26, "sine"];
    const pitch = hot ? VFX_TUNING.pitchOverclock : 1;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    osc.type = w;
    osc.frequency.setValueAtTime(a * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(b * pitch, t + d);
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
