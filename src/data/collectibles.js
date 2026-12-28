// The evacuation inquiry pairs each crew member's recorder with a location.
// Stable IDs double as pickup types in checkpoint snapshots.
const routes = {
  facility: {
    module:[6,14],
    tapes:[
      [[3,5], "Ada Lin", "The pencil", "Seven, you left your yellow pencil on the desk. I used it to put twelve ticks in the margin of your sheet. Just in case the machine missed us again."],
      [[15,16], "Pavel Orlov", "Night rate", "They moved our shift back a quarter hour. The gate still thinks we finish at midnight. I’ve been keeping the old paper stubs for payroll."]
    ]
  },
  flood: {
    module:[9,7],
    tapes:[
      [[1,14], "Nia Cole", "Knock twice", "My father worked the river line. Two knocks meant water. One meant a person. I handed the wrench down the row and everybody took a turn."],
      [[19,2], "Tomás Rey", "Dry socks", "The lockers are floating. Mine bumped into the inspection window and I could see my dry socks right there, two inches from my face."]
    ]
  },
  ward: {
    module:[9,6],
    tapes:[
      [[1,2], "Laleh Darzi", "Orange peel", "The first thing I smelled was oranges. I knew the purge was starting because I was the one who scrubbed that warning off the glass last week."],
      [[19,14], "Ben Okafor", "Room for six", "Inez took the hinge pins out of the laundry cart. We slid the lid over the intake and sat on it. If I stand up to wave, we lose the seal."]
    ]
  },
  echo: {
    module:[10,4],
    tapes:[
      [[2,12], "Sora Park", "The service chord", "I hum the clock’s three notes while I mop. The tune changes on Sundays. Someone upstairs must think the cleaning crew can’t carry a tune."],
      [[18,2], "Rafi Noor", "Carbon copy", "I changed the spool yesterday. Two copies of every shift, one on the network and one in the vault. They only asked me to erase the first."]
    ]
  },
  signal: {
    module:[10,6],
    tapes:[
      [[1,4], "Jo Bell", "Open channel", "My brother flies rescue. He says when the radio goes quiet, leave it on. The softest voice on the channel is usually the one you went out for."],
      [[19,13], "Vic Hall", "The invoice", "I found a work order behind the aerial rack. ‘Renew access for twelve contractors.’ Someone crossed out the date and wrote ‘after inspection’."]
    ]
  },
  storm: {
    module:[8,14],
    tapes:[
      [[3,14], "Minh Tran", "Roof count", "We practice the stair climb on Fridays. Four landings, switch hands on the stretcher, count again. Everybody laughs at the counting. I don’t."],
      [[17,2], "Inez Soto", "The last name", "I’m leaving this on the roof for whoever checks the flight list. I put Seven down as a passenger. I’ve watched too many people hold that door from the wrong side."]
    ]
  }
};

export const FINDS = Object.entries(routes).flatMap(([chapter, route]) => [
  { id:"module-" + chapter, chapter, cell:route.module, module:true },
  ...route.tapes.map(([cell, name, title, text], i) => ({
    id:"tape-" + chapter + "-" + i, chapter, cell, name, title, text
  }))
]);
export const TAPES = FINDS.filter(find => !find.module);
export const findByType = new Map(FINDS.map(find => [find.id, find]));
