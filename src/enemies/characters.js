import * as THREE from "three";
import { beltLength, cycleLength, footStep, treadPose } from "./motion.js";
import { joint, legChain, modelParts } from "./modelParts.js";

const sides = [-1, 1];
const black = 0x121b23, iron = 0x394550, steel = 0x899aa0, ivory = 0xe9d7a2;
const amber = 0xffae35, cyan = 0x46edff;

// The local forward direction is +Z, matching Enemy.chase and Enemy.attack.
function crawler(root, {build, glow, tissue}) {
  const thorax = joint(root);
  const chitin = 0x34472b, ridge = 0x72954c;
  tissue(thorax, 0,-.045,-.13, .43,.33,.62);
  build(thorax, p => {
    for (let i=0; i<3; i++) {
      const z = .08 - i*.25;
      p.shell(chitin, 0,.11,z, .48-i*.055,.23,.27);
      p.link(ridge, [0,.24,z], [0,.41-i*.05,z-.19], .09,0);
    }
    p.shell(black, 0,-.015,.39, .345,.29,.315);
    for (const s of sides) {
      p.shell(ridge, s*.17,.14,.49, .19,.135,.21);
      p.link(ivory, [s*.13,-.11,.6], [s*.1,-.28,.73], .054,0);
    }
  });
  const eyes = glow(thorax, p => {
    for (const s of sides) {
      p.shell(0xff621c,s*.115,.045,.67, .079,.07,.045);
      p.shell(amber,s*.231,.016,.594, .047,.047,.038);
      for (let i=0; i<3; i++) p.shell(0xb1ee42,s*(.42-i*.044),.16,.09-i*.24,.052,.045,.085);
    }
  });
  const jaws = [], legs = [];
  for (const s of sides) {
    const jaw = joint(thorax, s*.225,-.12,.51);
    build(jaw, p => {
      p.link(chitin,[0,0,0],[s*.085,-.05,.235],.113,.065);
      p.link(ivory,[s*.085,-.05,.235],[-s*.12,.005,.35],.073,0);
    });
    jaws.push(jaw);
    for (let i=-1; i<=1; i++) {
      const leg = legChain(root, .465, .76, [s, .75, i*.28]);
      build(leg.upper, p => {
        p.link(ridge,[0,0,0],[0,-.465,0],.099,.07);
        p.shell(chitin,0,-.465,0,.115,.115,.11);
      });
      build(leg.lower, p => {
        p.link(chitin,[0,0,0],[0,-.76,0],.086,.043);
        p.link(ivory,[0,-.75,0],[0,-.91,0],.054,0);
      });
      legs.push({ ...leg, s, i, offset:((s<0) !== (i===0)) ? .5 : 0 });
    }
  }
  return {
    pose({pace, stride, breath, windup, strike, turn, hurt, hitSide, fall=0, buckle=0}) {
      eyes.material.color.setScalar(1 - .95*buckle);
      const sway = Math.sin(stride)*pace;
      const rise = .027*breath + .043*pace*Math.cos(stride*2) - .10*windup + .12*strike - .29*buckle;
      const surge = strike*.29 - .14*windup - .09*hurt;
      thorax.position.set(.04*sway, rise, surge);
      thorax.rotation.set(-.12 + .22*fall - strike*.28 + .2*windup - .25*hurt,
        .07*sway + .18*turn, -.09*sway - .16*turn - .32*hurt*hitSide);
      jaws.forEach((jaw,i) => {
        jaw.rotation.y = sides[i]*(.18 + .09*breath + .65*windup - .49*strike + .24*hurt + .36*fall);
        jaw.rotation.x = .18*windup - .13*strike;
      });
      // Front/rear legs support the opposite middle leg in a tripod gait.
      for (const {upper,solve,s,i,offset} of legs) {
        const {forward,lift} = footStep(stride, cycleLength.crawler, pace, offset);
        upper.position.set(s*.25+.04*sway, rise-.085, i*.26 + surge);
        solve(s*(i===0 ? .98 : .72) + s*(.065*lift + .25*fall), -.51+.2*lift, i*(.65+.14*fall)+forward);
      }
    }
  };
}

function heavy(root, {build, glow, tissue}) {
  const trunk = joint(root,0,.24);
  const harness = 0x473533, scarlet = 0x8e302b;
  tissue(trunk, 0,.165,-.03,.638,.556,.43);
  build(trunk, p => {
    // A broken restraint collar, one reinforced shoulder and a bolted respirator.
    p.link(harness,[0,-.32,0],[0,-.055,0],.34,.46,9);
    p.box(black,0,-.12,.35,.77,.13,.14);
    p.box(steel,0,-.12,.43,.19,.115,.05);
    p.ring(iron,0,.51,.025,.395,.092,true);
    p.shell(iron,-.585,.48,0,.455,.388,.47);
    p.box(amber,-.654,.59,.35,.37,.075,.09,0,-.22,.15);
    p.box(black,0,.165,.413,.225,.22,.077);
    p.box(steel,0,.167,.46,.165,.153,.025);
    p.box(harness,0,.17,.48,.085,.085,.022);
    p.shell(scarlet,.59,.45,-.04,.36,.33,.36);
    for (let i=0;i<3;i++) {
      p.link(ivory,[.43+.14*i,.62,-.09],[.51+.19*i,.96-i*.095,-.17],.103,.008);
    }
    for (const s of sides) {
      p.link(harness,[s*.06,.155,.418],[s*.345,.292,.355],.053,.066);
      p.link(harness,[s*.06,.155,.418],[s*.316,-.035,.308],.048,.06);
      p.box(harness,s*.33,.23,.317,.123,.65,.103,0,s*.22,-s*.2);
      p.box(steel,s*.33,.21,.38,.15,.11,.055,0,s*.22,-s*.2);
      p.link(iron,[s*.41,.04,-.31],[s*.38,.74,-.35],.108);
      p.link(amber,[s*.38,.63,-.35],[s*.38,.7,-.35],.115);
    }
  });
  const mask = joint(trunk,0,.615,.275);
  tissue(mask,0,.035,0,.308,.32,.282);
  build(mask,p=>{
    p.shell(iron,0,.064,.035,.317,.279,.277);
    p.box(black,0,.044,.252,.477,.139,.118);
    p.box(steel,0,.14,.238,.49,.055,.15,-.15);
    p.shell(black,0,-.12,.216,.224,.165,.161);
    for (const s of sides) {
      p.link(steel,[s*.18,-.116,.245],[s*.218,-.122,.348],.075);
      p.link(black,[s*.218,-.122,.346],[s*.226,-.125,.37],.055);
    }
    for (let i=-1;i<=1;i++) p.box(steel,i*.056,-.12,.365,.023,.13,.02);
  });
  const visor = glow(mask,p=>{
    for (const s of sides) p.box(0xff6a18,s*.11,.05,.318,.183,.042,.022,0,0,s*.155);
  });

  const limbs = sides.map(s=>{
    const arm = joint(trunk,s*.665,.4,0);
    tissue(arm,s*.041,-.204,0,.245,.35,.257);
    const fist = joint(arm,s*.06,-.422,0);
    build(fist,p=>{
      p.link(harness,[0,.06,0],[0,-.43,.135],.19,.244,8);
      p.link(steel,[0,-.08,.04],[0,-.16,.062],.225,.227,8);
      p.link(iron,[0,-.31,.1],[0,-.42,.14],.27,.26,8);
      p.shell(scarlet,0,-.52,.185,.268,.24,.25);
      for (let i=-1;i<=1;i++) p.shell(ivory,i*.123,-.53,.357,.076,.094,.069);
    });
    const leg = legChain(root, .385, .365, [s*.12,0,1]);
    build(leg.upper, p=>{
      p.link(harness,[0,0,0],[0,-.385,0],.218,.16,7);
      p.shell(iron,0,-.375,.055,.18,.17,.155);
    });
    build(leg.lower, p=>{
      p.link(black,[0,0,0],[0,-.365,0],.151,.146,7);
      p.link(iron,[0,-.09,0],[0,-.2,0],.168,.165,7);
    });
    build(leg.foot,p=>{
      p.box(black,0,0,.05,.357,.275,.49);
      p.box(iron,0,.014,.215,.37,.15,.201);
    });
    return {arm,fist,leg,s};
  });
  return {
    pose({pace,stride,breath,windup,strike,turn,hurt,hitSide,attackSide,fall=0,buckle=0}) {
      visor.material.color.setScalar(1 - .98*fall);
      const swing = Math.cos(stride-.19)*pace;
      const shift = Math.sin(stride)*pace;
      const bob = .038*pace*Math.cos(2*stride-.38) + .065*windup + .052*strike + .385*buckle;
      const lean = .058*shift + .09*turn + .11*hitSide*hurt;
      const twist = attackSide*(.42*windup - .48*strike);
      trunk.position.set(lean, .24 + breath*.021 - bob, .14*strike - .085*windup + .16*fall);
      trunk.rotation.set(.085 + .13*pace + strike*.27 - hurt*.28 + fall*1.04,
        .19*swing + twist + .23*hurt*hitSide + .065*fall*hitSide, -.065*shift - turn*.12 - .2*hurt*hitSide);
      mask.rotation.set(-.11 + .045*breath - .11*pace - .16*strike + .31*fall, -.7*trunk.rotation.y + .22*turn, .05*shift);
      for (const {arm,fist,leg,s} of limbs) {
        const {forward,lift} = footStep(stride, cycleLength.heavy, pace, s>0 ? 0 : .5);
        leg.upper.position.set(s*.247+lean*.7,.11-bob,-.035);
        leg.solve(s*(.295+.1*buckle),-.5125+.155*lift,forward-.10*buckle);
        leg.foot.rotation.x = lift*.28*Math.sin(stride*2);
        const punch = s===attackSide ? strike : 0;
        const pull = s===attackSide ? windup : 0;
        const guard = s===attackSide ? 0 : windup+strike;
        arm.rotation.set(-.21 + s*swing*.50 - punch*1.72 + pull*.81 - guard*.38 - .38*hurt,
          -s*(punch*.26 + guard*.13), s*(.08 + breath*.04 + .45*pull + .3*hurt));
        fist.rotation.x = -.35 + punch*.48 - pull*.98 - guard*.69 + .13*s*swing;
        // The knees give way before the arms catch the weight of the torso.
        arm.rotation.x -= (1.26 - s*hitSide*.095)*fall;
        arm.rotation.z += s*.39*buckle;
        fist.rotation.x -= .30*buckle;
      }
    }
  };
}

function drone(root, {build,glow}) {
  const hull = 0xc4d8d6, trim = 0x25878f;
  const pod = joint(root);
  build(pod,p=>{
    p.shell(iron,0,-.04,0,.473,.353,.481);
    p.shell(hull,0,.115,-.04,.46,.287,.46);
    p.box(trim,0,.353,-.01,.108,.043,.363);
    p.link(black,[0,.02,.28],[0,.02,.474],.263,.208,12);
    p.ring(steel,0,.02,.478,.197,.027);
    p.link(black,[.235,.255,-.16],[.27,.593,-.222],.027,.014);
    p.box(black,0,-.307,.06,.24,.167,.482);
    for (const s of sides) {
      p.link(iron,[s*.22,0,0],[s*.734,.091,0],.083);
      p.box(iron,s*.293,-.216,-.105,.073,.291,.198,.39,0,s*.22);
    }
  });
  glow(pod,p=>{
    p.ring(0x219cab,0,.02,.486,.151,.018);
    p.shell(cyan,0,.02,.493,.062,.062,.038);
    p.shell(0xff673a,.27,.596,-.222,.035,.035,.035);
    for (const s of sides) p.box(cyan,s*.295,.112,.29,.06,.044,.09);
  });
  const rotors = sides.map(s=>{
    const duct = joint(pod,s*.74,.09,0);
    duct.rotation.x = .42;
    duct.rotation.z = s*.18;
    build(duct,p=>{
      p.ring(hull,0,0,0,.322,.059,true);
      p.ring(trim,0,-.066,0,.32,.034,true);
      p.link(black,[0,-.056,0],[0,.089,0],.069);
      p.link(trim,[0,.09,0],[0,.11,0],.052);
      p.link(steel,[-.32,-.045,0],[.32,-.045,0],.023);
      p.box(trim,0,0,.33,.15,.13,.11);
    });
    const fan = joint(duct,0,.025,0);
    build(fan,p=>{
      for (let i=0;i<3;i++) {
        const angle=i*2*Math.PI/3;
        p.box(iron,Math.cos(angle)*.15,0,-Math.sin(angle)*.15,.28,.027,.079,0,angle);
      }
    });
    return { fan, duct, s };
  });
  const gun = joint(pod,0,-.3,.28);
  build(gun,p=>p.link(steel,[0,0,0],[0,0,.203],.094,.076,8));
  const emitter = glow(gun,p=>p.link(cyan,[0,0,.205],[0,0,.223],.05));
  const pulse = muzzlePulse(gun,.22,cyan,glow);
  return {
    pose({time,pace,breath,windup,strike,flash,turn,hurt,hitSide,aimYaw,aimPitch,age=0,fall=0,buckle=0}) {
      pod.rotation.set(.19*pace - .16*strike - .21*hurt - .42*aimPitch,
        aimYaw*.65, .065*breath - .39*turn - hurt*hitSide*.42, "YXZ");
      pod.rotation.z += hitSide*(.45*Math.sin(Math.PI*fall) + .25*fall);
      pod.rotation.y += hitSide*fall*1.8;
      pod.rotation.x += .12*buckle;
      emitter.material.color.setScalar(1 - .95*buckle);
      pod.position.z = -.14*strike - .12*hurt + .055*windup;
      pod.position.y = -.075*windup + .044*strike;
      gun.rotation.set(-aimPitch - pod.rotation.x, aimYaw*.35, 0);
      gun.position.z = .28 - .115*strike;
      emitter.scale.x = emitter.scale.y = 1 + .82*windup + strike;
      pulse(flash);
      for (const { fan, duct, s } of rotors) {
        duct.rotation.x = .18 + .21*pace + .19*strike + s*turn*.23;
        duct.rotation.z = s*(.12 + .06*breath + .08*windup) - pod.rotation.z*.4;
        const spinDown = (1 - Math.exp(-4.5*age)) / 4.5;
        fan.rotation.y = s*((time+spinDown)*22 + .26*breath) + turn*.5;
      }
    }
  };
}

function muzzlePulse(gun, z, color, glow) {
  const spark = glow(gun,p=>{
    p.link(color,[0,0,0],[0,0,.43],.145,0,6);
    p.shell(0xfffde3,0,0,.054,.11,.11,.15);
  });
  spark.position.z = z;
  return amount => {
    spark.visible = amount > .01;
    spark.scale.setScalar(amount);
  };
}

function treads(root) {
  const count = 20;
  const links = new THREE.InstancedMesh(new THREE.BoxGeometry(.37,.044,.094),
    new THREE.MeshStandardMaterial({ color:iron, roughness:.74 }), count*2);
  links.material.userData.restGlow = links.material.emissive.clone();
  links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  links.receiveShadow = true;
  links.frustumCulled = false;
  root.add(links);
  const piece = new THREE.Object3D(), pose = {};
  let lastDistance, lastYaw;
  return (distance, yaw) => {
    if (lastDistance === distance && lastYaw === yaw) return;
    lastDistance = distance;
    lastYaw = yaw;
    let index = 0;
    for (const side of sides) {
      const offset = distance - side*.459*yaw;
      for (let i=0; i<count; i++) {
        treadPose(offset + beltLength*i/count, pose);
        piece.position.set(side*.459,-.802+pose.y,pose.z);
        piece.rotation.x = pose.angle;
        piece.updateMatrix();
        links.setMatrixAt(index++,piece.matrix);
      }
    }
    links.instanceMatrix.needsUpdate = true;
  };
}

function sentry(root, {build,glow}) {
  const roll = treads(root);
  const ochre = 0xc47a2c;
  // Tracked chassis, rotating collar and independently recoiling twin cannons.
  build(root,p=>{
    p.link(iron,[0,-.765,0],[0,-.26,0],.456,.375,10);
    p.link(black,[0,-.465,0],[0,-.315,0],.46,.46,10);
    for (const s of sides) {
      p.box(black,s*.459,-.802,0,.357,.413,1.055);
      p.box(iron,s*.459,-.537,0,.415,.143,1.28);
      p.box(ochre,s*.459,-.536,.649,.273,.069,.021);
      for (let i=-1;i<=1;i++) {
        p.link(steel,[s*.641,-.802,i*.36],[s*.678,-.802,i*.36],.164);
        p.link(black,[s*.666,-.802,i*.36],[s*.69,-.802,i*.36],.085);
      }
    }
  });
  const turret = joint(root);
  build(turret,p=>{
    p.box(iron,0,.066,-.044,1.086,.735,.894);
    p.box(steel,0,.442,-.047,.767,.086,.733);
    p.box(black,0,.46,.056,.416,.141,.46);
    p.link(black,[0,.06,.359],[0,.06,.597],.374,.28,10);
    p.ring(ochre,0,.06,.591,.258,.049);
    for (const s of sides) {
      p.box(ochre,s*.523,.097,.012,.36,.711,.919,0,0,s*-.17);
      p.box(iron,s*.581,.241,.494,.344,.289,.132,0,0,s*-.17);
      for (let i=-1;i<=1;i++) p.box(black,s*.57,.247+i*.068,.565,.215,.03,.021);
      p.box(steel,s*.532,-.226,.438,.307,.106,.157);
      p.box(black,s*.38,.372,-.392,.18,.352,.277);
    }
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.18,1),
    new THREE.MeshBasicMaterial({color:0xff493d}));
  core.position.set(0,.06,.633);
  core.userData.weakPoint = true;
  turret.add(core);
  const barrels = sides.map(s=>{
    const gun = joint(turret,s*.469,-.061,.451);
    build(gun,p=>{
      p.link(black,[0,0,-.083],[0,0,.51],.127,.106,8);
      p.link(steel,[0,0,.154],[0,0,.271],.137,.128,8);
      p.link(iron,[0,0,.39],[0,0,.572],.158,.148,8);
      p.link(black,[0,0,.57],[0,0,.594],.106,.102,8);
    });
    const rim = glow(gun,p=>p.ring(0xff7726,0,0,.597,.078,.013));
    return { gun, rim, pulse:muzzlePulse(gun,.6,amber,glow) };
  });
  return {
    core,
    pose({pace,stride,yaw,burstShots,windup,strike,flash,breath,aimPitch,aimYaw,turn,hurt,hitSide,fall=0,buckle=0}) {
      roll(stride*cycleLength.sentry/(2*Math.PI),yaw);
      const kick = burstShots%2;
      turret.position.y = .016*breath + .021*pace*Math.sin(stride*3) - .045*strike;
      turret.rotation.set(-.42*aimPitch - .095*strike - hurt*.18,
        aimYaw + sides[kick]*.063*strike + .21*hitSide*hurt, -.085*turn - .15*hurt*hitSide);
      turret.position.y -= .09*buckle;
      turret.rotation.y += hitSide*.66*fall;
      turret.rotation.x += .18*fall;
      core.material.color.setHex(burstShots>0 ? 0xffe053 : 0xff3421);
      core.material.color.multiplyScalar((1 + .85*windup)*(1 - .98*buckle));
      barrels[0].rim.material.color.setScalar(1 - .97*buckle);
      core.scale.setScalar(1 + .085*windup);
      barrels.forEach(({gun,pulse},i)=>{
        gun.rotation.x = -.58*aimPitch + (.73 - .24*i)*fall;
        gun.position.z = .451 - (kick===i ? strike*.249 : 0);
        pulse(kick===i ? flash : 0);
      });
    }
  };
}

export function createCharacter(type, config, cache) {
  const root = new THREE.Group();
  root.name = config.name;
  const build = {crawler,heavy,drone,sentry}[type];
  const parts = modelParts(config.color,cache);
  return {root, setDetail:parts.setDetail, ...build(root,parts)};
}
