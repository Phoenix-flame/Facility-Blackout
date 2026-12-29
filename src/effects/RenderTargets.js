import * as THREE from "three";

// One slot per simultaneous attachment, shared across chapter and checkpoint
// loads. Resizing replaces storage in place instead of caching every scale.
export class RenderTargets {
  constructor({extensions}) {
    this.slots = new Map();
    this.format = extensions.has("EXT_color_buffer_float") || extensions.has("EXT_color_buffer_half_float")
      ? {type:THREE.HalfFloatType,colorSpace:THREE.LinearSRGBColorSpace}
      : {type:THREE.UnsignedByteType,colorSpace:THREE.SRGBColorSpace};
  }

  get(name, options = {}) {
    if (!this.slots.has(name)) {
      const target = new THREE.WebGLRenderTarget(1,1,{...this.format,depthBuffer:false,...options});
      if (options.depthBuffer) target.depthTexture = new THREE.DepthTexture(1,1);
      target.texture.name = name;
      this.slots.set(name,target);
    }
    return this.slots.get(name);
  }

  trim(settings) {
    for (const [name,target] of this.slots) {
      if ((name.startsWith("taa") && !settings.taa) || (name==="bloom" && !settings.bloom) ||
          (name==="lighting" && !settings.volumetricFog && !settings.ssao && !settings.ssr)) {
        target.setSize(1,1);
      }
    }
  }

  dispose() {
    for (const target of this.slots.values()) target.dispose();
    this.slots.clear();
  }
}
