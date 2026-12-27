// The organic parts are convex primitives centered on their local origins.
// Estimate their thickness from the scaled distance to the opposite face,
// then shorten the light path toward the silhouette. Red travels furthest.
export function subsurfaceScattering(shader) {
  const varying = "varying vec3 vTissueTransmission;\n";
  shader.vertexShader = varying + shader.vertexShader.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
    vec3 tissueNormal = normalize(transformedNormal);
    vec3 fromCenter = mat3(modelViewMatrix) * transformed;
    float thickness = 2.0 * abs(dot(fromCenter, tissueNormal));
    float pathLength = thickness * abs(dot(tissueNormal, normalize(-mvPosition.xyz)));
    vTissueTransmission = exp(-vec3(1.7, 3.0, 4.8) * pathLength);`
  );

  // Extend the standard lighting loop after distance, cone and shadow attenuation.
  // Wrap diffuse light around the terminator and transmit light from behind.
  shader.fragmentShader = varying + shader.fragmentShader.replace(
    "#include <lights_physical_pars_fragment>",
    `#include <lights_physical_pars_fragment>
    void directTissue(IncidentLight light, vec3 position, vec3 normal, vec3 viewDir,
                      vec3 coatNormal, PhysicalMaterial material, inout ReflectedLight reflected) {
      RE_Direct_Physical(light, position, normal, viewDir, coatNormal, material, reflected);
      float nl = dot(normal, light.direction);
      float wrap = saturate((nl + 0.45) / 1.45) - saturate(nl);
      float back = saturate(-dot(viewDir, light.direction));
      float transmission = back * back * back * saturate(0.3 - nl);
      vec3 scatter = 0.65 * wrap + vTissueTransmission * (wrap + 1.7 * transmission);
      reflected.directDiffuse += light.color * BRDF_Lambert(material.diffuseColor) * scatter;
    }
    #undef RE_Direct
    #define RE_Direct directTissue`
  );
}
