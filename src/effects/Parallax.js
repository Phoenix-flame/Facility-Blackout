// The finish texture packs AO, roughness and height into RGB. Interpolate
// between the last two layer tests to avoid visible stair steps at low angles.
const relief = `
  uniform bool useParallax;
  vec2 reliefUV(vec2 uv) {
    if (!useParallax) return uv;
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    mat3 frame = getTangentFrame(-vViewPosition, normalize(vNormal), uv);
    float fade = 1. - smoothstep(6., 14., length(vViewPosition));
    if (fade <= 0.) return uv;
    vec3 eye = normalize(vViewPosition) * frame;
    vec2 stepUV = (.028 / 10.) * fade * eye.xy / max(.32, eye.z);
    float gap = 1. - textureGrad(roughnessMap, uv, dx, dy).b;
    for (int i = 1; i <= 10; i++) {
      uv -= stepUV;
      float nextGap = 1. - textureGrad(roughnessMap, uv, dx, dy).b - float(i) * .1;
      if (nextGap <= 0.) return uv + stepUV * (-nextGap / max(.0001, gap - nextGap));
      gap = nextGap;
    }
    return uv;
  }
`;

export function applyParallax(material, settings) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  // Floor AO spans the room and must keep its own UV transform.
  const tileAO = material.aoMap === material.roughnessMap;
  material.customProgramCacheKey = () => key + ":parallax:" + tileAO;
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.useParallax = { get value() { return settings.parallax; } };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <roughnessmap_pars_fragment>", "#include <roughnessmap_pars_fragment>\n" + relief)
      .replace("#include <map_fragment>", `
        vec2 displacedUV = reliefUV(vMapUv);
        #define vMapUv displacedUV
        #define vRoughnessMapUv displacedUV
        #define vEmissiveMapUv displacedUV
        ${tileAO ? "#define vAoMapUv displacedUV" : ""}
        #include <map_fragment>`)
      // Use the original UV derivatives for Three's tangent frame.
      .replace("#include <normal_fragment_maps>", `
        #define vNormalMapUv displacedUV
        #include <normal_fragment_maps>`);
  };
}
