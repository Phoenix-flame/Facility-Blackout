// The red channel stores height. Sample across tile boundaries so the bevels
// on opposite edges meet when a panel repeats.
export function normalPixels(heights, size) {
  const normals = new Uint8ClampedArray(heights.length);
  for (let y = 0; y < size; y++) {
    const above = (y + size - 1) % size;
    const below = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const left = (x + size - 1) % size;
      const right = (x + 1) % size;
      // Canvas rows run down, while tangent-space +Y points up the texture.
      const nx = (heights[4 * (y * size + left)] - heights[4 * (y * size + right)]) / 255;
      const ny = (heights[4 * (below * size + x)] - heights[4 * (above * size + x)]) / 255;
      const scale = 127.5 / Math.sqrt(1 + nx * nx + ny * ny);
      const i = 4 * (y * size + x);
      normals[i] = 127.5 + nx * scale;
      normals[i + 1] = 127.5 + ny * scale;
      normals[i + 2] = 127.5 + scale;
      normals[i + 3] = 255;
    }
  }
  return normals;
}
