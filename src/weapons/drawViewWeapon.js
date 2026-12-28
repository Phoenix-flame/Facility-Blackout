import { lightWeapon } from "./weaponLight.js";

// Draw in the game's 320 × 180 pixel space. All parts pivot around the stock.
function facet(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function rect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

const dark = "#0a1013";
const steel = "#58696d";
const edge = "#bdccc2";
const unit = x => Math.min(1, Math.max(0, x));

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color + "00");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  rect(ctx, gradient, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function glove(ctx, x, y, sign) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sign, 1);
  // The gloves repeat the helmet's sage plates, gold stripe and suit light.
  facet(ctx, dark, [-8,20,-7,-13,4,-25,17,-22,37,8,47,38,-8,38]);
  facet(ctx, "#223332", [-5,16,-4,-12,5,-22,15,-19,33,8,44,38,10,38]);
  facet(ctx, "#617767", [-5,-9,4,-23,14,-20,20,-13,15,-9,5,-13,0,-6]);
  facet(ctx, "#adbc94", [-5,-10,4,-23,14,-20,6,-20,0,-10]);
  facet(ctx, "#101d21", [0,-5,6,-14,19,-11,32,8,15,16]);
  for (let i=0; i<3; i++) {
    const x = 5+i*4, y = -11+i*6;
    rect(ctx,"#3d514a",x,y,13,5);
    rect(ctx,"#819780",x,y,11,2);
    rect(ctx,"#142527",x+8,y+2,2,2);
  }
  facet(ctx, "#ffb747", [10,-21,14,-20,20,-13,16,-14]);
  rect(ctx,"#65e4c9",6,-9,4,2);
  facet(ctx, "#465e54", [8,11,26,4,33,11,13,22]);
  facet(ctx, "#98a68a", [8,11,26,4,27,6,9,13]);
  ctx.restore();
}

function receiver(ctx, width, tip, top, y, base, face, rim) {
  facet(ctx, dark, [-tip-2,top-2,tip+2,top-2,width+2,y,width-3,32,-width+3,32,-width-2,y]);
  facet(ctx, base, [-width,y,width,y,width-5,32,-width+5,32]);
  facet(ctx, face, [-tip,top,tip,top,width,y,-width,y]);
  facet(ctx, rim, [-tip,top,-tip+3,top,9-width,y,-width,y]);
  facet(ctx, base, [tip-3,top,tip,top,width,y,width-8,y]);
  rect(ctx, dark, 3-width, y, 2*width-6, 3);
  rect(ctx, rim, 3-width, y+1, 2*width-7, 1);
  for (const sign of [-1,1]) {
    const x = (width-6)*sign;
    rect(ctx, dark, x-2,y+5,4,4);
    rect(ctx, steel, x-1,y+5,2,2);
  }
}

function arc(ctx, color, state, kick) {
  receiver(ctx, 22, 8, -71, -32, "#314042", "#667a74", "#a5bbb0");
  rect(ctx, dark, -7,-74,14,9);
  rect(ctx, color, -2,-75,4,5);
  // Slide locks back when the last cell is spent.
  const slide = Math.round(10 * Math.max(kick, state.ammo ? 0 : 1 - unit((state.reload-.7)*5)));
  ctx.save();
  ctx.translate(0, slide);
  receiver(ctx, 17, 7, -67, -34, "#202b2d", "#617471", "#c5d3c7");
  facet(ctx, "#374744", [-4,-66,4,-66,8,-40,-8,-40]);
  for (let i = 0; i < 4; i++) rect(ctx, dark, -4-i,-60+i*4,8+i*2,2);
  rect(ctx, dark,-16,-42,32,8);
  rect(ctx, "#61716e",-6,-42,12,4);
  for (const x of [-12,8]) rect(ctx, color,x,-40,4,3);
  for (let y = -24; y < 1; y += 5) rect(ctx, "#111a1e", -11,y,22,2);
  ctx.restore();
}

function scatter(ctx, color, pump) {
  receiver(ctx, 42, 17, -74, -33, "#52372c", "#ad7448", "#f0bb78");
  for (const sign of [-1,1]) {
    ctx.save();
    ctx.scale(sign, 1);
    facet(ctx, dark, [1,-83,16,-83,29,-39,1,-39]);
    facet(ctx, "#354044", [3,-81,14,-81,25,-40,3,-40]);
    facet(ctx, "#85918e", [6,-81,10,-81,16,-40,8,-40]);
    for (let i = 0; i < 3; i++) rect(ctx, dark, 3,-77+i*5,13+i,2);
    ctx.restore();
  }
  rect(ctx, color,-2,-85,4,6);
  ctx.save();
  ctx.translate(0, Math.round(13*pump));
  receiver(ctx, 34, 24, -59, -39, "#573925", "#9d643e", "#d89d61");
  for (let i = 0; i < 5; i++) rect(ctx, "#39291f",-24-i*2,-57+i*4,48+i*4,2);
  rect(ctx, dark,-29,-34,58,8);
  for (const x of [-25,19]) rect(ctx, color,x,-32,6,3);
  ctx.restore();
  rect(ctx, "#281e19",-26,-18,52,30);
  for (let y = -12; y <= 8; y += 6) rect(ctx, "#785238",-21,y,42,2);
}

function pulse(ctx, color, kick) {
  receiver(ctx, 34, 11, -78, -31, "#303849", "#5a6c85", "#99afc5");
  facet(ctx, "#212c3c", [-6,-78,6,-78,14,-33,-14,-33]);
  for (let i = 0; i < 7; i++) rect(ctx, "#8497ab",-5-i,-74+i*6,10+i*2,2);
  rect(ctx, dark, 18,-43,7,30);
  rect(ctx, steel, 19,-41+Math.round(16*kick),5,10);
  rect(ctx, edge, 19,-41+Math.round(16*kick),5,2);
  // Glass and illuminated reflex sight.
  rect(ctx, "#11202add",-15,-69,30,23);
  rect(ctx, "#244057",-11,-65,22,14);
  rect(ctx, "#99aabe",-14,-69,28,2);
  rect(ctx, "#65758e",-14,-67,2,17);
  rect(ctx, color,-1,-59,2,2);
  glow(ctx,0,-58,7,color);
  rect(ctx, dark,-17,-47,34,11);
  for (const x of [-14,8]) rect(ctx, color,x,-45,6,2);
  for (let i = 0; i < 3; i++) rect(ctx, "#151f2f",-22,-24+i*7,30,4);
}

function energy(ctx, color, state, kick) {
  receiver(ctx, 43, 20, -74, -34, "#1c393f", "#407077", "#92ada9");
  const { charge, heat, time, overheated } = state;
  const vent = overheated ? 7 : charge * 4 + kick * 5;
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.translate(Math.round(vent),0);
    facet(ctx, dark, [4,-82,15,-87,34,-39,15,-31]);
    facet(ctx, "#365559", [8,-81,14,-84,30,-40,18,-36]);
    facet(ctx, "#91afaf", [13,-83,15,-83,30,-40,26,-42]);
    for (let i = 0; i < 5; i++) rect(ctx, color, 9+i*2,-78+i*8,5+i,3);
    ctx.restore();
  }
  if (charge > 0) {
    glow(ctx,0,-76,8+charge*23,color);
    for (let i = -10; i <= 10; i++)
      rect(ctx, "#efffff",i,-78+Math.round(3*Math.sin(i*1.4+time*50)),2,2);
  }
  rect(ctx, dark,-24,-29,48,20);
  for (let i = 0; i < 7; i++) {
    rect(ctx, i < charge*7 ? color : "#25464d",-20+i*6,-26,4,8);
    rect(ctx, i < heat*.07 ? "#ff8c43" : "#503a30",-20+i*6,-15,4,3);
  }
}

// The support hand carries each shell or removes and seats the power pack.
function reloadHand(ctx, weapon, state, x) {
  const shell = !!weapon.shellTime;
  const t = state.reload;
  const travel = shell ? 1 - state.insert : Math.sin(Math.PI * unit((t-.12)/.66));
  const reach = shell ? 1 : unit(Math.min(t/.12, (1-t)/.22));
  ctx.save();
  ctx.translate(x - 33 * travel, -17 - 22 * reach + 36 * travel);
  ctx.rotate(-.27 * travel);
  if (shell) {
    rect(ctx, dark,-6,-17,13,26);
    rect(ctx, "#b44828",-4,-15,9,21);
    rect(ctx, "#fa9660",-3,-14,2,18);
    rect(ctx, "#fbc057",-5,1,11,6);
  } else {
    rect(ctx, dark,-10,-14,21,50);
    rect(ctx, steel,-8,-12,17,40);
    rect(ctx, "#233237",-5,-9,11,32);
    rect(ctx, t < .45 ? "#ac6047" : weapon.color,-4,-7,9,4);
    for (let i = 0; i < 3; i++) rect(ctx, dark,-5,i*6,11,2);
  }
  glove(ctx,0,17,-1);
  ctx.restore();
}

function spentShell(ctx, age) {
  const t = age - .29;
  if (t < 0 || t > .42) return;
  ctx.save();
  ctx.translate(27 + 300*t, -46 - 230*t + 910*t*t);
  ctx.rotate(22*t);
  rect(ctx, dark,-8,-4,16,8);
  rect(ctx, "#b44828",-7,-3,14,6);
  rect(ctx, "#ff9863",-7,-2,14,1);
  rect(ctx, "#ffd26e",4,-3,3,6);
  ctx.restore();
}

function muzzle(ctx, color, state, weapon) {
  const scatter = weapon.id === "scatter";
  const y = weapon.id === "arc" ? -74 : -82;
  ctx.save();
  ctx.translate(0,y);
  ctx.globalAlpha = unit(state.flash);
  glow(ctx,0,0,scatter ? 55 : 38,color);
  for (const x of scatter ? [-9,9] : [0]) {
    ctx.save();
    ctx.translate(x,0);
    const length = (weapon.id === "energy" ? 56 : 33) * (.5+.5*state.flash);
    facet(ctx,color,[-6,0,-19,-14,-5,-9,0,-length,5,-12,17,-19,6,0]);
    facet(ctx,"#ffffed",[-4,0,-6,-9,0,-length*.68,4,-8,4,0]);
    ctx.restore();
  }
  ctx.restore();
}

export function drawViewWeapon(ctx, weapon, state) {
  ctx.clearRect(0,0,320,180);
  const { focus, stride, shotAge, reload, movement, switching } = state;
  const heavy = weapon.id !== "arc";
  const color = state.overheated && weapon.id === "energy" ? "#ff7548" : weapon.color;
  const cycle = unit(shotAge / weapon.recovery);
  const kick = (1-cycle)**2 * state.power;
  const pump = Math.sin(Math.PI * unit((shotAge-.17)/.43));
  const drop = Math.sin(switching * Math.PI) ** 2;
  const lean = Math.sin(Math.PI * reload);
  // Let the hands trail the head by part of a step and brace for the shot.
  const relaxed = (1-focus) * (1-lean) * (1-drop);
  const run = state.run * relaxed;
  const breath = state.breath * relaxed;
  const sway = Math.sin(stride-.36) * movement * relaxed;
  const bounce = .5 + .5*Math.cos(2*stride-.48);
  const x = 160 + (1-focus)*22 + sway*(4+run*3) - run*8 + state.swayX + lean*15;
  const y = 176 - focus*10 + bounce*movement*relaxed*(3+3*run) + run*9 + breath*1.35
    + state.swayY + drop*100 - lean*5 - kick*weapon.recoil*9;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(.035*sway - .18*run + .008*breath - .39*lean + .16*drop + .075*kick*weapon.recoil);
  const scale = 1 + .1*focus + .12*kick*weapon.recoil;
  ctx.scale(scale,scale);
  const grip = heavy ? (weapon.id === "pulse" ? 29 : 37) : 18;
  glove(ctx,grip,0,1);
  if (!reload) glove(ctx,-grip,weapon.shellTime ? -15+14*pump : -2,-1);
  if (weapon.id === "arc") arc(ctx,color,state,kick);
  else if (weapon.id === "scatter") scatter(ctx,color,pump);
  else if (weapon.id === "energy") energy(ctx,color,state,kick);
  else pulse(ctx,color,kick);

  if (weapon.shellTime) spentShell(ctx,shotAge);
  if (reload) reloadHand(ctx,weapon,state,-grip+7);
  ctx.save();
  ctx.resetTransform();
  lightWeapon(ctx,state.lighting);
  ctx.restore();
  if (state.flash) muzzle(ctx,color,state,weapon);
  ctx.restore();
}
