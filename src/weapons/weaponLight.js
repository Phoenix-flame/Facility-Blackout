// Project nearby point lights onto the first-person canvas in camera space.
// Read linear light colors without a synchronous GPU readback.
export function weaponLight(game, flash, color) {
  const { player, lowCostLights, explosions } = game;
  let r=0, g=0, b=0, weight=0, offset=0;
  const cos=Math.cos(player.yaw), sin=Math.sin(player.yaw);
  function sample(light) {
    if (!light.visible || light.intensity <= .001) return;
    const dx=light.position.x-player.position.x, dz=light.position.z-player.position.z;
    const dy=light.position.y-player.position.y;
    const d2=dx*dx+dy*dy+dz*dz;
    if (d2>64) return;
    const strength=light.intensity*(1-d2/64)/(2+d2);
    weight+=strength;
    offset+=strength*(dx*cos-dz*sin)/Math.sqrt(d2+.1);
    r+=light.color.r*strength;
    g+=light.color.g*strength;
    b+=light.color.b*strength;
  }
  for (const light of lowCostLights) sample(light);
  sample(explosions.light);
  const channel = value => Math.round(255*Math.sqrt(Math.min(1,value/(weight+.001))));
  return {
    tint:`rgb(${channel(r)},${channel(g)},${channel(b)})`,
    side:offset/(weight+.001),
    strength:Math.min(.57,weight*.32),
    shade:.24/(1+weight),
    flash, color
  };
}

export function lightWeapon(ctx, light) {
  ctx.save();
  ctx.globalCompositeOperation="source-atop";
  ctx.globalAlpha=light.shade;
  ctx.fillStyle="#071127";
  ctx.fillRect(0,0,320,180);
  function wash(x,y,radius,tint,strength) {
    if (strength<.005) return;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,tint);
    gradient.addColorStop(1,"transparent");
    ctx.fillStyle=gradient;
    ctx.globalAlpha=strength;
    ctx.fillRect(0,0,320,180);
  }
  wash(172+light.side*60,111,113,light.tint,light.strength);
  wash(173,88,98,light.color,Math.min(.85,light.flash*.72));
  ctx.restore();
}
