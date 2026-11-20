import { STEP } from "../data/catalog";

export class FixedClock {
  private remainder = 0;

  reset() {
    this.remainder = 0;
  }

  advance(elapsed: number, update: (step: number) => void) {
    this.remainder += Math.min(elapsed, 0.1);
    while (this.remainder >= STEP) {
      update(STEP);
      this.remainder -= STEP;
    }
  }
}
