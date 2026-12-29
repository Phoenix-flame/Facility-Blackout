import * as THREE from "three";

// Eight centred Halton samples, in pixels. Keep jitter out of hit tests,
// culling outside the capture, the weapon canvas and the HUD.
const samples = [
  [0,-1/6], [-.25,1/6], [.25,-7/18], [-.375,-1/18],
  [.125,5/18], [-.125,-5/18], [.375,1/18], [-.4375,7/18]
];

const resolveShader = `
  varying vec2 screenUV;
  uniform sampler2D currentFrame, history, sceneDepth;
  uniform mat4 inverseProjection, previousFromView;
  uniform vec2 jitter;
  uniform bool valid;

  // Log depth keeps disocclusion checks usable on RGBA8 fallback targets.
  float encodeDepth(float z) { return log2(1. + z) / 8.; }

  void main() {
    vec2 uv = screenUV;
    vec3 current = texture2D(currentFrame,uv).rgb;
    float depth = texture2D(sceneDepth,uv).r;
    vec4 p = inverseProjection * vec4(uv*2.-1.,depth*2.-1.,1.);
    p /= p.w;
    gl_FragColor = vec4(current,encodeDepth(-p.z));
    if (!valid || depth >= 1.) return;
    vec4 prev = previousFromView * p;
    if (prev.w <= 0.) return;
    vec2 oldUV = prev.xy / prev.w * .5 + .5 - jitter;
    if (any(lessThan(oldUV,vec2(0.))) || any(greaterThan(oldUV,vec2(1.)))) return;
    vec4 old = texture2D(history,oldUV);
    if (abs(old.a - encodeDepth(prev.w)) > .006) return;

    // Reject stale silhouettes and flashes even where the depth tests agree.
    vec2 size = vec2(textureSize(currentFrame,0));
    // Five-sample cross. The current pixel is already in a register.
    vec3 a = textureOffset(currentFrame,uv,ivec2( 1, 0)).rgb;
    vec3 b = textureOffset(currentFrame,uv,ivec2(-1, 0)).rgb;
    vec3 c = textureOffset(currentFrame,uv,ivec2( 0, 1)).rgb;
    vec3 d = textureOffset(currentFrame,uv,ivec2( 0,-1)).rgb;
    vec3 lo = min(current,min(min(a,b),min(c,d)));
    vec3 hi = max(current,max(max(a,b),max(c,d)));
    vec3 clipped = clamp(old.rgb,lo,hi);
    float motion = length((oldUV-uv)*size);
    float weight = mix(.87,.34,smoothstep(.35,12.,motion));
    float change = length(current-clipped) / (.15 + length(current) + length(clipped));
    gl_FragColor.rgb = mix(current,clipped,weight * (1.-.7*smoothstep(.38,1.,change)));
  }
`;

export class TemporalAA {
  constructor(targets, quad, camera, displayShader) {
    this.current = targets.get("taaCurrent");
    this.previous = targets.get("taaA");
    this.next = targets.get("taaB");
    this.projection = new THREE.Matrix4();
    this.previousVP = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    const pass = (fragmentShader,uniforms) => {
      const mesh = new THREE.Mesh(quad.geometry,new THREE.ShaderMaterial({
        uniforms, vertexShader:quad.material.vertexShader, fragmentShader, depthTest:false, depthWrite:false
      }));
      mesh.frustumCulled = false;
      return mesh;
    };
    const { sceneDepth, grade, shadowTint, highlightTint, saturation } = quad.material.uniforms;
    this.resolve = pass(resolveShader,{
      currentFrame:{value:this.current.texture}, history:{value:null}, sceneDepth,
      inverseProjection:{value:camera.projectionMatrixInverse}, previousFromView:{value:new THREE.Matrix4()},
      jitter:{value:new THREE.Vector2()}, valid:{value:false}
    });
    this.display = pass(displayShader,{ sceneColor:{value:null}, grade, shadowTint, highlightTint, saturation });
    this.reset();
  }

  reset() { this.frame = 0; }

  begin(camera,width,height) {
    if (this.current.width !== width || this.current.height !== height ||
        !this.projection.equals(camera.projectionMatrix) ||
        this.eye.distanceToSquared(camera.position) > 4 || this.rotation.angleTo(camera.quaternion) > .52) this.reset();
    for (const target of [this.current,this.previous,this.next]) target.setSize(width,height);
    this.projection.copy(camera.projectionMatrix);
    const [x,y] = samples[this.frame % samples.length];
    const jitter = this.resolve.material.uniforms.jitter.value.set((x+.0546875)/width,y/height);
    camera.projectionMatrix.elements[8] += jitter.x * 2;
    camera.projectionMatrix.elements[9] += jitter.y * 2;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  finish(renderer,camera,quad) {
    renderer.setRenderTarget(this.current);
    renderer.render(quad,camera);
    const u = this.resolve.material.uniforms;
    u.history.value = this.previous.texture;
    u.valid.value = this.frame > 0;
    u.previousFromView.value.multiplyMatrices(this.previousVP,camera.matrixWorld);
    renderer.setRenderTarget(this.next);
    renderer.render(this.resolve,camera);
    this.previousVP.multiplyMatrices(this.projection,camera.matrixWorldInverse);
    this.eye.copy(camera.position);
    this.rotation.copy(camera.quaternion);
    this.frame++;
    [this.previous,this.next] = [this.next,this.previous];
    this.display.material.uniforms.sceneColor.value = this.previous.texture;
    renderer.setRenderTarget(null);
    renderer.render(this.display,camera);
  }

  restore(camera) {
    camera.projectionMatrix.copy(this.projection);
    camera.projectionMatrixInverse.copy(this.projection).invert();
  }

  dispose() {
    this.resolve.material.dispose();
    this.display.material.dispose();
  }
}
