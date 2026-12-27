import * as THREE from "three";
import { bakeOcclusion } from "./ambientOcclusion.js";
import { normalPixels } from "./normalMap.js";
import { applyTextureNoise, weatherSurface } from "./textureNoise.js";

function context(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

function textureMaps(surface, seed, baseRoughness, draw, size = 128) {
  const ctx = context(size);
  const height = context(size);
  draw(ctx, height, size);
  const color = ctx.getImageData(0, 0, size, size);
  const pixels = height.getImageData(0, 0, size, size);
  const finish = applyTextureNoise(color.data, pixels.data, size, surface, seed, baseRoughness);
  weatherSurface(color.data, pixels.data, finish, size, surface, seed);
  bakeOcclusion(pixels.data, finish, size);
  for (let i = 0; i < finish.length; i += 4) finish[i + 2] = pixels.data[i];
  const surfaceData = context(size);
  surfaceData.putImageData(new ImageData(finish, size, size), 0, 0);
  const surfaceMap = canvasTexture(surfaceData.canvas, THREE.NoColorSpace);
  ctx.putImageData(color, 0, 0);
  height.putImageData(new ImageData(normalPixels(pixels.data, size), size, size), 0, 0);
  return {
    map:canvasTexture(ctx.canvas, THREE.SRGBColorSpace),
    normalMap:canvasTexture(height.canvas, THREE.NoColorSpace),
    roughnessMap:surfaceMap,
    aoMap:surfaceMap
  };
}

function canvasTexture(canvas, colorSpace) {
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = colorSpace;
  return map;
}

// Only physical features have height. Paint and baked highlights stay flat.
function reliefRect(ctx, h, value, x, y, width, height) {
  ctx.fillRect(x, y, width, height);
  h.fillStyle = `rgb(${value},${value},${value})`;
  h.fillRect(x, y, width, height);
}

export function createMaterials() {
  const concrete = textureMaps("concrete", 0x66737b, .94, (c, h) => {
    c.fillStyle = "#252e36";
    c.fillRect(0, 0, 128, 128);
    for (const x of [3,65]) {
      for (const y of [0,64]) plate(c, h, x, y, 60, 64, 0x66737b);
      c.fillStyle = "#141b20";
      reliefRect(c, h, 24, x+8, 15, 44, 9);
      c.fillStyle = "#a9b5b9";
      c.fillRect(x+11, 18, 38, 2);
    }
    for (const y of [0,108]) {
      c.fillStyle = "#151d24";
      reliefRect(c, h, 40, 0, y, 128, 10);
      c.fillStyle = "#687275";
      c.fillRect(0, y+1, 128, 2);
    }
  });
  const crate = textureMaps("crate", 0x837451, .9, (c, h) => {
    plate(c, h, 0, 0, 128, 128, 0x837451);
    for (let y = 16; y < 112; y += 16) {
      c.fillStyle = "#382f21";
      reliefRect(c, h, 32, 14, y, 100, 2);
    }
    const braces = new Path2D();
    braces.moveTo(6,6);
    braces.lineTo(122,122);
    braces.moveTo(122,6);
    braces.lineTo(6,122);
    for (const [width, color, height] of [[16,"#1c2021","#999"], [10,"#525453","#eee"]]) {
      c.strokeStyle = color;
      h.strokeStyle = height;
      c.lineWidth = h.lineWidth = width;
      c.stroke(braces);
      h.stroke(braces);
    }
    plate(c, h, 44, 48, 40, 32, 0x473e35);
    c.fillStyle = "#ffc96a";
    for (const x of [54,62,70]) c.fillRect(x,57,4,13);
  });
  const barrel = textureMaps("barrel", 0x9c2815, .61, (c, h) => {
    c.fillStyle = "#b32d1a";
    c.fillRect(0,0,128,128);
    h.fillStyle = "#808080";
    h.fillRect(0,0,128,128);
    for (const y of [0,29,92,121]) {
      c.fillStyle = "#242626";
      reliefRect(c,h,216,0,y,128,7);
      c.fillStyle = "#a5a096";
      c.fillRect(0,y,128,2);
    }
    for (const y of [10,103]) {
      c.fillStyle = "#ffb733";
      c.fillRect(0,y,128,14);
      c.fillStyle = "#301b16";
      for (let x = -16; x < 128; x += 16) {
        for (let i=0; i<14; i++) c.fillRect(x + Math.floor(i/2),y+i,8,1);
      }
    }
    for (const x of [16,48,80,112]) {
      c.fillStyle = "#ffe4be";
      c.beginPath();
      c.moveTo(x,42); c.lineTo(x+12,82); c.lineTo(x-12,82);
      c.fill();
      c.fillStyle = "#371407";
      c.fillRect(x-2,56,4,14);
      c.fillRect(x-2,73,4,5);
    }
  });
  return {
    concrete:new THREE.MeshStandardMaterial(concrete),
    crate:new THREE.MeshStandardMaterial(crate),
    barrel:new THREE.MeshStandardMaterial({ ...barrel, metalness:.2, emissive:0x270700 })
  };
}

function shade(value, factor = 1) {
  return "#" + new THREE.Color(value).multiplyScalar(factor).getHexString();
}

// Recessed plate with a lit upper lip, a dark bevel and four captive bolts.
function plate(ctx, h, x, y, width, height, color) {
  ctx.fillStyle = "#090e15";
  reliefRect(ctx, h, 0, x, y, width, height);
  ctx.fillStyle = shade(color, 1.65);
  reliefRect(ctx, h, 184, x + 1, y + 1, width - 3, height - 3);
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, shade(color, .6));
  gradient.addColorStop(.24, shade(color, 1.24));
  gradient.addColorStop(1, shade(color, .85));
  ctx.fillStyle = gradient;
  reliefRect(ctx, h, 128, x + 2, y + 3, width - 5, height - 6);
  for (const dx of [5, width - 9]) for (const dy of [6, height - 10]) {
    ctx.fillStyle = "#ffffff35";
    ctx.fillRect(x + dx, y + dy + 1, 3, 3);
    ctx.fillStyle = "#080d13b0";
    reliefRect(ctx, h, 240, x + dx, y + dy, 3, 3);
  }
}

function grille(ctx, h, x, y, width, count) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = "#050b12";
    reliefRect(ctx, h, 0, x, y + i * 5, width, 3);
    ctx.fillStyle = "#ffffff40";
    ctx.fillRect(x, y + i * 5 + 3, width, 1);
  }
}

function panelMaps(zone, surface, roughness) {
  const { palette, textureStyle } = zone;
  const accent = shade(palette.accent);
  const color = palette[surface] ?? palette.wall;
  return textureMaps(surface, color, roughness, (c, h, size) => {
    c.fillStyle = shade(color, .28);
    c.fillRect(0, 0, size, size);
    if (surface === "floor") {
      plate(c, h, 0, 0, 128, 128, color);
      c.fillStyle = shade(palette.accent, .32);
      for (const x of [3, 121]) c.fillRect(x, 0, 3, 128);
      for (const x of [14, 108]) {
        c.fillStyle = "#05091280";
        reliefRect(c, h, 64, x, 0, 5, 128);
        for (let y = 0; y < 128; y += 8) {
          c.fillStyle = "#080d14";
          reliefRect(c, h, 0, x - 1, y, 7, 3);
        }
      }
      for (const y of [24, 96]) grille(c, h, 47, y, 34, 2);
      if (textureStyle === "runway") {
        c.fillStyle = accent;
        c.fillRect(61, 0, 6, 128);
      }
    } else if (surface === "ceiling") {
      for (const x of [0,64]) {
        plate(c, h, x,0,64,128,color);
        grille(c, h, x+14,21,36,17);
      }
    } else if (surface === "door") {
      for (const x of [0,64]) {
        plate(c, h, x,0,64,128,color);
        grille(c, h, x+14,17,36,4);
        c.fillStyle = "#081015";
        reliefRect(c, h, 16, x+10,45,44,31);
        c.fillStyle = accent;
        c.fillRect(x+14,49,36,3);
        c.fillRect(x+14,68,36,3);
        c.fillRect(x+9,104,46,5);
      }
    } else {
      plate(c, h, 0,0,128,26,color);
      plate(c, h, 0,26,96,79,color);
      plate(c, h, 96,26,32,79,color);
      grille(c, h, 104,43,15,9);
      if (textureStyle === "clinical") {
        c.fillStyle = shade(color, .32);
        reliefRect(c, h, 40, 11,38,73,30);
        c.fillStyle = accent;
        c.fillRect(11,38,73,3);
        for (let i = 0; i < 10; i++) c.fillRect(17 + i*6, 47, 3, 6 + (i*7)%12);
        c.fillRect(11,78,26,3);
      } else if (textureStyle === "armored") {
        for (const y of [36,56,76]) plate(c, h, 9,y,78,20,color);
      } else if (textureStyle === "runway") {
        c.strokeStyle = accent;
        c.lineWidth = 5;
        for (const y of [55,76]) {
          c.beginPath();
          c.moveTo(23,y+5);
          c.lineTo(48,y-9);
          c.lineTo(73,y+5);
          c.stroke();
        }
      } else {
        grille(c, h, 15,43,65,6);
        c.fillStyle = accent;
        c.fillRect(15,83,27,4);
        c.fillStyle = "#c8d1c990";
        c.fillRect(48,83,23,2);
        c.fillRect(48,88,14,2);
      }
      c.fillStyle = "#070c12";
      reliefRect(c, h, 24, 0,106,128,22);
      reliefRect(c, h, 16, 14,7,100,12);
      c.fillStyle = accent;
      c.fillRect(16,10,96,5);
      if (textureStyle === "industrial") {
        for (let x = -16; x < 128; x += 16) {
          for (let y = 0; y < 10; y++) c.fillRect(x + y, 109 + y, 8, 1);
        }
      } else c.fillRect(0,110,128,3);
    }
  });
}

export function createZoneMaterials(zones) {
  const materials = {};
  for (const zone of zones) {
    // Bake the base values into the maps and leave the material multiplier at 1.
    const floorRoughness = zone.id === "storm" ? .46 : zone.id === "flood" ? .29 : .68;
    const wall = panelMaps(zone, "wall", .64);
    const floor = panelMaps(zone, "floor", floorRoughness);
    const ceiling = panelMaps(zone, "ceiling", .87);
    const door = panelMaps(zone, "door", .52);
    materials[zone.id] = {
      floor:new THREE.MeshStandardMaterial({ ...floor, metalness:.18 }),
      wall:new THREE.MeshStandardMaterial({
        ...wall, metalness:.17,
        emissiveMap:wall.map, emissive:zone.palette.accent, emissiveIntensity:.23
      }),
      ceiling:new THREE.MeshStandardMaterial(ceiling),
      door:new THREE.MeshStandardMaterial({ ...door, color:0xffffff, metalness:.4, emissiveMap:door.map })
    };
  }
  return materials;
}
