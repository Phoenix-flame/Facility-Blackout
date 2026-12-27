// Use the shaded normal and the active camera, including the mirrored view.
// Ambient light defines the silhouette while direct light picks up local color.
export function fresnelRim(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `float grazing = 1.0 - saturate(dot(normal, geometryViewDir));
    float rim = grazing * grazing * grazing;
    vec3 rimLight = .2 * irradiance + .45 * min(totalDiffuse, vec3(.35));
    outgoingLight += rim * rimLight;
    #include <opaque_fragment>`
  );
}
