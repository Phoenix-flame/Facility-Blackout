import * as THREE from "three";

function texture(draw, size = 128) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  draw(ctx, size);
  for (let i = 0; i < size * size * .1; i++) {
    ctx.fillStyle = Math.random() > .5 ? "#ffffff0e" : "#0308152c";
    ctx.fillRect(Math.floor(Math.random() * size), Math.floor(Math.random() * size), 1, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createMaterials() {
  const concrete = texture(c => {
    c.fillStyle = "#252e36";
    c.fillRect(0, 0, 128, 128);
    for (const x of [3,65]) {
      for (const y of [0,64]) plate(c, x, y, 60, 64, 0x66737b);
      c.fillStyle = "#141b20";
      c.fillRect(x+8, 15, 44, 9);
      c.fillStyle = "#a9b5b9";
      c.fillRect(x+11, 18, 38, 2);
    }
    for (const y of [0,108]) {
      c.fillStyle = "#151d24";
      c.fillRect(0, y, 128, 10);
      c.fillStyle = "#687275";
      c.fillRect(0, y+1, 128, 2);
    }
  });
  const crate = texture(c => {
    plate(c, 0, 0, 128, 128, 0x837451);
    for (let y = 16; y < 112; y += 16) {
      c.fillStyle = "#382f21";
      c.fillRect(14, y, 100, 2);
    }
    for (const [width, color] of [[16,"#1c2021"], [10,"#525453"]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(6,6);
      c.lineTo(122,122);
      c.moveTo(122,6);
      c.lineTo(6,122);
      c.stroke();
    }
    plate(c, 44, 48, 40, 32, 0x473e35);
    c.fillStyle = "#ffc96a";
    for (const x of [54,62,70]) c.fillRect(x,57,4,13);
  });
  return {
    concrete:new THREE.MeshStandardMaterial({ map:concrete, roughness:1 }),
    crate:new THREE.MeshStandardMaterial({ map:crate, roughness:.9 }),
    barrel:new THREE.MeshStandardMaterial({ color:0x8f2b20, roughness:.6, metalness:.2, emissive:0x180000 })
  };
}

function shade(value, factor = 1) {
  return "#" + new THREE.Color(value).multiplyScalar(factor).getHexString();
}

// Recessed plate with a lit upper lip, a dark bevel and four captive bolts.
function plate(ctx, x, y, width, height, color) {
  ctx.fillStyle = "#090e15";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = shade(color, 1.65);
  ctx.fillRect(x + 1, y + 1, width - 3, height - 3);
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, shade(color, .6));
  gradient.addColorStop(.24, shade(color, 1.24));
  gradient.addColorStop(1, shade(color, .85));
  ctx.fillStyle = gradient;
  ctx.fillRect(x + 2, y + 3, width - 5, height - 6);
  for (const dx of [5, width - 9]) for (const dy of [6, height - 10]) {
    ctx.fillStyle = "#ffffff35";
    ctx.fillRect(x + dx, y + dy + 1, 3, 3);
    ctx.fillStyle = "#080d13b0";
    ctx.fillRect(x + dx, y + dy, 3, 3);
  }
}

function grille(ctx, x, y, width, count) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = "#050b12";
    ctx.fillRect(x, y + i * 5, width, 3);
    ctx.fillStyle = "#ffffff40";
    ctx.fillRect(x, y + i * 5 + 3, width, 1);
  }
}

function panelMap(zone, surface) {
  const { palette, textureStyle } = zone;
  const accent = shade(palette.accent);
  const color = palette[surface] ?? palette.wall;
  return texture((c, size) => {
    c.fillStyle = shade(color, .28);
    c.fillRect(0, 0, size, size);
    if (surface === "floor") {
      plate(c, 0, 0, 128, 128, color);
      c.fillStyle = shade(palette.accent, .32);
      for (const x of [3, 121]) c.fillRect(x, 0, 3, 128);
      for (const x of [14, 108]) {
        c.fillStyle = "#05091280";
        c.fillRect(x, 0, 5, 128);
        for (let y = 0; y < 128; y += 8) {
          c.fillStyle = "#080d14";
          c.fillRect(x - 1, y, 7, 3);
        }
      }
      for (const y of [24, 96]) grille(c, 47, y, 34, 2);
      if (textureStyle === "runway") {
        c.fillStyle = accent;
        c.fillRect(61, 0, 6, 128);
      }
    } else if (surface === "ceiling") {
      for (const x of [0,64]) {
        plate(c,x,0,64,128,color);
        grille(c,x+14,21,36,17);
      }
    } else if (surface === "door") {
      for (const x of [0,64]) {
        plate(c,x,0,64,128,color);
        grille(c,x+14,17,36,4);
        c.fillStyle = "#081015";
        c.fillRect(x+10,45,44,31);
        c.fillStyle = accent;
        c.fillRect(x+14,49,36,3);
        c.fillRect(x+14,68,36,3);
        c.fillRect(x+9,104,46,5);
      }
    } else {
      plate(c,0,0,128,26,color);
      plate(c,0,26,96,79,color);
      plate(c,96,26,32,79,color);
      grille(c,104,43,15,9);
      if (textureStyle === "clinical") {
        c.fillStyle = shade(color, .32);
        c.fillRect(11,38,73,30);
        c.fillStyle = accent;
        c.fillRect(11,38,73,3);
        for (let i = 0; i < 10; i++) c.fillRect(17 + i*6, 47, 3, 6 + (i*7)%12);
        c.fillRect(11,78,26,3);
      } else if (textureStyle === "armored") {
        for (const y of [36,56,76]) plate(c,9,y,78,20,color);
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
        grille(c,15,43,65,6);
        c.fillStyle = accent;
        c.fillRect(15,83,27,4);
        c.fillStyle = "#c8d1c990";
        c.fillRect(48,83,23,2);
        c.fillRect(48,88,14,2);
      }
      c.fillStyle = "#070c12";
      c.fillRect(0,106,128,22);
      c.fillRect(14,7,100,12);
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
    const wall = panelMap(zone, "wall");
    const floor = panelMap(zone, "floor");
    const ceiling = panelMap(zone, "ceiling");
    const door = panelMap(zone, "door");
    const roughness = zone.id === "storm" ? .46 : zone.id === "flood" ? .29 : .68;
    materials[zone.id] = {
      floor:new THREE.MeshStandardMaterial({ map:floor, roughness, metalness:.18 }),
      wall:new THREE.MeshStandardMaterial({
        map:wall, roughness:.64, metalness:.17,
        emissiveMap:wall, emissive:zone.palette.accent, emissiveIntensity:.23
      }),
      ceiling:new THREE.MeshStandardMaterial({ map:ceiling, roughness:.87 }),
      door:new THREE.MeshStandardMaterial({ map:door, color:0xffffff, roughness:.52, metalness:.4, emissiveMap:door })
    };
  }
  return materials;
}
