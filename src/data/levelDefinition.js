import { FACILITY_ZONES } from "./zoneConfig.js";

const size={width:30,height:22};
const walls=[];
for(let x=0;x<size.width;x++){walls.push([x,0],[x,size.height-1])}
for(let z=1;z<size.height-1;z++){walls.push([0,z],[size.width-1,z])}
for(let z=1;z<=20;z++)if(z!==11&&z!==18)walls.push([7,z]);
for(let z=1;z<=20;z++)if(z!==8&&z!==16)walls.push([17,z]);
for(let x=8;x<=16;x++)if(x!==12)walls.push([x,14]);
for(let x=18;x<=28;x++)if(x!==23)walls.push([x,7]);
for(let x=1;x<=6;x++)if(x!==4)walls.push([x,16]);
walls.push([11,4],[12,4],[13,4],[11,5],[13,5],[11,6],[12,6],[13,6]);

export const LEVEL_DEFINITION={
  name:"Sublevel R-07",size,walls,zones:FACILITY_ZONES,
  player:[2,2], playerYaw:2.55,
  breakers:[
    { id:"generator-aux", label:"GEN 01", sector:"GENERATOR", cell:[1,4], yaw:Math.PI / 2 },
    { id:"labs-aux", label:"LAB 02", sector:"RESEARCH", cell:[14,6], yaw:Math.PI / 2 },
    { id:"security-aux", label:"SEC 03", sector:"SECURITY", cell:[21,8], yaw:0 }
  ],
  doors:[
    {id:"intake",cell:[7,11],axis:"x"},
    {id:"red-control",cell:[17,8],axis:"x",key:"red"},
    {id:"maintenance-vent",cell:[7,18],axis:"x",vent:true,oneWay:true,unlockFrom:"labs"},
    {id:"security-shortcut",cell:[17,16],axis:"x",oneWay:true,unlockFrom:"security"},
    {id:"storage",cell:[12,14],axis:"z"},
    {id:"elevator",cell:[23,7],axis:"z",requiresPower:true}
  ],
  lights:[[2,4,"zone"],[3,8,"zone"],[5,11,"zone"],[10,10,"zone"],[15,3,"zone"],[11,18,"zone"],[21,9,"red"],[20,12,"red"],[26,11,"red"],[24,18,"zone"],[26,3,"green"],[20,3,"zone"]],
  enemies:[
    [5,8,"crawler"],[5,13,"crawler"],[3,18,"heavy"],
    [10,10,"drone"],[14,11,"crawler"],[15,3,"drone"],[9,17,"crawler"],[14,18,"heavy"],
    [20,11,"drone"],[24,13,"crawler"],[27,17,"sentry"],
    [26,5,"sentry"],[21,4,"heavy"]
  ],
  pickups:[
    [4,12,"cells"],[9,11,"weapon-scatter"],[12,10,"health-small"],[10,19,"red-key"],[13,18,"armor-shard"],[15,18,"shells"],[20,10,"weapon-pulse"],[21,15,"pulse"],[21,17,"weapon-energy"],[24,16,"energy"],[25,11,"health-large"],[27,4,"armor-full"]
  ],
  barrels:[[10,8],[14,8],[20,14],[25,15],[27,10],[4,7],[5,7]],
  crates:[[3,10],[9,9],[15,12],[20,16],[26,13]],
  switch:{cell:[22,16]},exit:{cell:[27,3]},secret:{cell:[4,16],rewardCell:[3,18]},
  ramps:[{min:[23,1],max:[29,7],height:.72}]
};
