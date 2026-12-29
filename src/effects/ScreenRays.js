// The capture and composite share the camera, including subpixel offsets.
// Compare ray distances in view space so thickness is measured in metres.
export const screenRays = `
  uniform mat4 projectionMatrix;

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

`;

export const reflections = `
  uniform bool useSSR;
  uniform sampler2D floorFinish, floorNormals;
  uniform float tileWidth;
  vec4 reflectedFloor(vec3 origin) {
    vec3 world = cameraPosition + origin * mat3(viewMatrix);
    if (abs(world.y) > .012 || -origin.z > 22.) return vec4(0.,0.,0.,1.);
    vec2 uv = vec2(world.x,-world.z) / tileWidth;
    float roughness = textureLod(floorFinish, uv, 0.).g;
    float gloss = 1. - smoothstep(.33, .85, roughness);
    if (gloss < .02) return vec4(0.,0.,0.,1.);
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
        float weight = gloss * fresnel * fade;
        return vec4(reflection*weight,1.-weight);
      }
      lo = hi;
    }
    return vec4(0.,0.,0.,1.);
  }

`;

export const contactShadows = `
  uniform bool useContactShadows;
  float shortShadow(vec3 origin) {
    vec3 n = cross(dFdx(origin),dFdy(origin));
    if (origin.z < -19. || dot(n,n) < 1.e-14) return 1.;
    n = normalize(n);
    vec3 toLight = mat3(viewMatrix) * sunDirection;
    float facing = dot(n,toLight);
    if (facing <= .04) return 1.;
    vec3 start = origin + n * (.018 - .002 * origin.z);
    for (int i = 1; i <= 10; i++) {
      float t = float(i) * .068;
      vec3 p = start + toLight * t;
      if (p.z >= -.06) break;
      vec2 uv = projectView(p);
      if (outsideFrame(uv)) break;
      float gap = rayGap(p,uv);
      if (gap > .014 && gap < .17 + .13 * t) {
        float fade = 1. - smoothstep(.08,.72,t);
        fade *= (1. - smoothstep(11.,19.,-origin.z)) * smoothstep(.04,.32,facing);
        return 1. - .43 * fade;
      }
    }
    return 1.;
  }
`;
