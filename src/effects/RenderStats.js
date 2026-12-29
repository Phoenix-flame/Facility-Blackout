// Count the whole frame, including shadow maps, planar captures and post passes.
// Keep only one asynchronous timer in flight. Never wait for the GPU.
export class RenderStats {
  constructor(renderer) {
    this.renderer = renderer;
    renderer.info.autoReset = false;
    this.gl = renderer.getContext();
    this.timer = this.gl.getExtension("EXT_disjoint_timer_query_webgl2");
    this.frameMs = 0;
    this.submitMs = 0;
    this.gpuMs = null;
    this.calls = this.triangles = 0;
    this.nextSample = 0;
  }

  begin(seconds, enabled) {
    this.renderer.info.reset();
    if (seconds > 0 && seconds < .5) {
      this.frameMs = this.frameMs ? this.frameMs*.9 + seconds*100 : seconds*1000;
    }
    const { gl, timer } = this;
    if (this.query) {
      const ready = gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE);
      const invalid = gl.getParameter(timer.GPU_DISJOINT_EXT);
      if (ready || invalid) {
        this.gpuMs = invalid ? null : gl.getQueryParameter(this.query,gl.QUERY_RESULT)/1e6;
        gl.deleteQuery(this.query);
        this.query = null;
      }
    }
    this.start = performance.now();
    if (enabled && timer && !this.query && this.start >= this.nextSample) {
      this.query = gl.createQuery();
      if (!this.query) return;
      gl.beginQuery(timer.TIME_ELAPSED_EXT,this.query);
      this.timing = true;
      this.nextSample = this.start + 250;
    }
  }

  end() {
    if (this.timing) {
      this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);
      this.timing = false;
    }
    this.submitMs = this.submitMs*.9 + (performance.now()-this.start)*.1;
    const { calls, triangles } = this.renderer.info.render;
    this.calls = calls;
    this.triangles = triangles;
  }
}
