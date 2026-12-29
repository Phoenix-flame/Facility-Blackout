// Reuse the opaque depth capture. A fixed spiral keeps contact shading stable
// while moving and avoids a noise texture or a second blur pass.
export const viewPointShader = `
  vec3 viewPoint(vec2 uv) {
    float depth = texture2D(sceneDepth, uv).r;
    vec4 p = inverseProjection * vec4(uv * 2. - 1., depth * 2. - 1., 1.);
    return p.xyz / p.w;
  }

`;

export const ssaoShader = `
  uniform bool useAO;
  float contactVisibility(vec2 uv) {
    vec3 origin = viewPoint(uv);
    vec3 n = cross(dFdx(origin), dFdy(origin));
    if (origin.z < -24. || dot(n,n) < 1.e-14) return 1.;
    n = normalize(n);
    const float radius = .72;
    vec2 scale = radius * .5 / (max(1.5, -origin.z) *
      vec2(inverseProjection[0][0], inverseProjection[1][1]));
    vec2 direction = vec2(1., 0.);
    float obscured = 0.;
    for (int i = 0; i < 12; i++) {
      vec2 tap = uv + direction * scale * ((float(i) + .75) / 12.);
      direction = mat2(-.73737, .67549, -.67549, -.73737) * direction;
      if (any(lessThan(tap, vec2(0.))) || any(greaterThan(tap, vec2(1.)))) continue;
      vec3 delta = viewPoint(tap) - origin;
      float d = length(delta);
      float facing = max(0., dot(n,delta) / max(d, .001) - .08);
      obscured += facing * (1. - smoothstep(.08, radius, d));
    }
    return 1. - min(.36, obscured * .19) * (1. - smoothstep(13.,24.,-origin.z));
  }
`;
