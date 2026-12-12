// Pixel-space facets; local origin is the centre of the stock at the bottom of the view.
function facet(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function housing(ctx, width, tip, top, shoulder, colors) {
  facet(ctx, colors[0], [-tip,top, tip,top, width,shoulder, width-6,9, -width+6,9, -width,shoulder]);
  facet(ctx, colors[1], [-tip,top, tip,top, width,shoulder, -width,shoulder]);
  facet(ctx, colors[2], [-tip,top, -width,shoulder, -width+6,9, -width+12,1, -width+8,shoulder, -tip+4,top]);
  ctx.fillStyle = colors[2];
  ctx.fillRect(-width + 3, shoulder, width * 2 - 6, 2);
}

function glove(ctx, x, direction) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(direction, 1);
  facet(ctx, "#464d43", [0,-15, 9,-21, 17,-18, 30,5, 28,15, -3,15]);
  facet(ctx, "#727766", [0,-14, 8,-19, 16,-16, 20,-9, 8,-11, 3,-4]);
  ctx.fillStyle = "#252e2b";
  for (let i = 0; i < 3; i++) ctx.fillRect(7+i*2, -8+i*5, 11, 2);
  ctx.restore();
}

export function drawViewWeapon(ctx, weapon, kick, charge, overheated) {
  const accent = overheated ? "#ff7548" : weapon.color;
  const heavy = weapon.id !== "arc";
  glove(ctx, heavy ? -40 : -17, -1);
  glove(ctx, heavy ? 37 : 19, 1);
  if (weapon.id === "arc") {
    housing(ctx, 22, 8, -71, -31, ["#293a39","#657e76","#8ba295"]);
    ctx.fillStyle = "#253532";
    ctx.fillRect(-5, -68, 10, 30);
    ctx.fillRect(-14, -41, 28, 7);
    ctx.fillStyle = accent;
    ctx.fillRect(-2, -70, 4, 4);
    ctx.fillRect(-13, -40, 4, 3);
    ctx.fillRect(9, -40, 4, 3);
    ctx.fillStyle = "#162421";
    for (let y = -24; y < -4; y += 5) ctx.fillRect(-15, y, 30, 2);
  } else if (weapon.id === "scatter") {
    housing(ctx, 42, 17, -74, -33, ["#5d4434","#ae8055","#d8aa70"]);
    for (const x of [-10, 10]) {
      facet(ctx, "#273532", [x-5,-82, x+5,-82, x+10,-46, x-10,-46]);
      facet(ctx, "#88958a", [x-4,-80, x,-80, x-1,-46, x-7,-46]);
    }
    ctx.fillStyle = "#352e27";
    for (let y = -28; y < -3; y += 6) ctx.fillRect(-29, y + Math.round(4*kick), 58, 3);
  } else if (weapon.id === "energy") {
    housing(ctx, 43, 20, -74, -34, ["#224c51","#538184","#90a9a0"]);
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      facet(ctx, "#23393d", [7,-80, 14,-84, 31,-41, 16,-34]);
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i++) ctx.fillRect(10+i*2, -73+i*8, 6, 3);
      ctx.restore();
    }
    ctx.fillStyle = "#0e282c";
    ctx.fillRect(-23, -29, 46, 14);
    ctx.fillStyle = accent;
    for (let i = 0; i < 1 + Math.round(charge*6); i++) ctx.fillRect(-20+i*6, -26, 4, 8);
  } else {
    housing(ctx, 34, 11, -78, -31, ["#303b52","#636f8b","#9faebd"]);
    facet(ctx, "#242d3e", [-6,-78, 6,-78, 12,-37, -12,-37]);
    ctx.fillStyle = "#82909e";
    for (let i = 0; i < 4; i++) ctx.fillRect(-5-i, -70+i*7, 10+i*2, 2);
    ctx.strokeStyle = "#9caca8";
    ctx.lineWidth = 3;
    ctx.strokeRect(-11, -66, 22, 14);
    ctx.fillStyle = accent;
    ctx.fillRect(-1, -59, 2, 2);
    ctx.fillRect(15, -26, 10, 3);
  }
  if (kick > .50) {
    ctx.save();
    ctx.globalAlpha = (kick - .5) * 2;
    ctx.translate(0, heavy ? -80 : -72);
    const wide = weapon.id === "scatter" ? 30 : 14;
    const length = weapon.id === "energy" ? 65 : 36;
    facet(ctx, accent, [-4,0, -wide,-13, -6,-10, 0,-length, 5,-12, wide,-21, 6,0]);
    facet(ctx, "#fffae4", [-4,0, -5,-9, 0,-length*.58, 4,-6, 3,0]);
    ctx.restore();
  }
}
