// The capture and composite share the camera, including subpixel offsets.
// Compare ray distances in view space so thickness is measured in metres.
export const screenRays = `
  uniform bool useSSR;
  uniform mat4 projectionMatrix;
  uniform sampler2D floorFinish, floorNormals;
  uniform float tileWidth;

  vec2 projectView(vec3 p) {
    vec4 clip = projectionMatrix * vec4(p, 1.);
    return .5 + .5 * clip.xy / clip.w;
  }

  bool outsideFrame(vec2 uv) {
    return any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)));
  }

  float rayGap(vec3 p, vec2 uv) {
    return viewPoint(uv).z - p.z;
  }

  vec3 reflectedFloor(vec3 color, vec3 origin) {
    vec3 world = cameraPosition + origin * mat3(viewMatrix);
    if (abs(world.y) > .012 || -origin.z > 22.) return color;
    vec2 uv = vec2(world.x,-world.z) / tileWidth;
    float roughness = textureLod(floorFinish, uv, 0.).g;
    float gloss = 1. - smoothstep(.33, .85, roughness);
    if (gloss < .02) return color;
    vec2 slope = textureLod(floorNormals, uv, 0.).xy * 2. - 1.;
    vec3 n = mat3(viewMatrix) * normalize(vec3(slope.x * .09, 1., -slope.y * .09));
    vec3 eye = normalize(-origin);
    vec3 ray = reflect(-eye,n);
    float facing = clamp(dot(eye,n),0.,1.);
    float fresnel = .14 + .48 * pow(1. - facing, 3.);
    vec3 start = origin + n * .035;
    float lo = 0.;
    for (int i = 1; i <= 24; i++) {
      float stepIndex = float(i);
      float hi = stepIndex * (.06 + stepIndex * .022);
      vec3 p = start + ray * hi;
      if (p.z >= -.06) break;
      vec2 hit = projectView(p);
      if (outsideFrame(hit)) break;
      float gap = rayGap(p,hit);
      if (gap > 0. && gap < .18 + hi - lo) {
        for (int j = 0; j < 4; j++) {
          float mid = (lo + hi) * .5;
          vec3 q = start + ray * mid;
          if (rayGap(q,projectView(q)) > 0.) hi = mid;
          else lo = mid;
        }
        p = start + ray * hi;
        hit = projectView(p);
        if (rayGap(p,hit) > .14) break;
        vec2 edge = min(hit, 1.-hit);
        float fade = smoothstep(.005,.09,min(edge.x,edge.y)) * (1.-smoothstep(8.,14.,hi));
        fade *= 1. - smoothstep(13.,22.,-origin.z);
        vec2 spread = roughness * (1. + hi * .32) / vec2(textureSize(sceneColor,0));
        vec3 reflection = texture2D(sceneColor,hit).rgb * .4;
        reflection += .15 * (texture2D(sceneColor,hit+spread).rgb + texture2D(sceneColor,hit-spread).rgb
          + texture2D(sceneColor,hit+vec2(spread.x,-spread.y)).rgb
          + texture2D(sceneColor,hit+vec2(-spread.x,spread.y)).rgb);
        return mix(color,reflection,gloss * fresnel * fade);
      }
      lo = hi;
    }
    return color;
  }
`;
