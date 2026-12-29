// Adapt to wall-clock frame times, independently of slow motion and game time.
// Require sustained misses before reducing resolution and longer stable runs
// before trying a higher setting, including on vsynced 60 Hz displays.
const scales = [1, .9, .8, .7, .6];

export class AdaptiveQuality {
  constructor() { this.reset(); }

  reset() {
    this.level = 0;
    this.warmup();
  }

  warmup() {
    this.delay = 1;
    this.elapsed = this.frames = this.slow = this.fast = 0;
  }

  sample(seconds) {
    if (!(seconds > 0)) return false;
    if (seconds >= .5) {
      this.warmup();
      return false;
    }
    if (this.delay > 0) {
      this.delay -= seconds;
      return false;
    }
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < .75) return false;
    const mean = this.elapsed / this.frames;
    this.elapsed = this.frames = 0;
    this.slow = mean > .0185 ? this.slow+1 : 0;
    this.fast = mean < .0171 ? this.fast+1 : 0;
    if (this.slow >= 2 && this.level < scales.length-1) this.level++;
    else if (this.fast >= 6 && this.level > 0) this.level--;
    else return false;
    this.warmup();
    return true;
  }

  // Keep the user's effects enabled even when the canvas hits its floor.
  get fogSteps() { return 12 - this.level; }
  get reflectionHz() { return this.level >= 3 ? 20 : 30; }

  dimensions(width,height) {
    const scale = Math.min(1,Math.max(scales[this.level],320/width,180/height));
    return [Math.round(width*scale), Math.round(height*scale)];
  }
}
