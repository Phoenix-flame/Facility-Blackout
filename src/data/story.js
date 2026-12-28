// Each transmission follows the previous objective. The radio line plays
// at the turning point of the current chapter, before the next briefing.
export const STORY = {
  facility: {
    source:"02:14   /   Maintenance channel 7",
    dispatch:"At midnight you signed the all-clear and took the last patrol down to R-07. Two hours later the lights fail. The specimen pens swing open. Your radio clicks three times. It’s Mara Vale, the night engineer. “Seven, can you hear that?” She holds the mic to a pipe. Twelve slow knocks. “That’s the cleaning crew. You signed them out.”",
    radio:"MARA  /  The lift’s moving. Stop it at the river line. The ward is below you.",
    report:"The override opens the service lift. Twelve expired badges are still pinging below the river."
  },
  flood: {
    source:"Mara Vale   /   Pump control",
    dispatch:"“I pulled the main breaker. Your all-clear authorized the two o’clock purge. I saw a towel waving behind the ward glass. Cutting power shut the chemical valves. It also killed the pumps.” Water is rising through the seams of the lift. Both manual drains still work.",
    radio:"MARA  /  I can see the ward doors again. Both air gauges are in the red.",
    report:"The flood recedes. Six people in each shelter are sharing the last of the air."
  },
  ward: {
    source:"Inez Soto   /   Shelter A",
    dispatch:"“I’m Inez, night foreman. I brought my crew in through a broken turnstile. We all tapped our badges. Nobody heard the beep.” Beyond the bulkheads, the crew have plugged the vents with wet towels. The oxygen depot has two tanks. Your harness takes one.",
    radio:"INEZ  /  Twelve breathing. We’ll take the sealed stair. Tell rescue to bring the big bird.",
    report:"Both wards have air. Inez leads the crew up a protected stairwell to the roof."
  },
  echo: {
    source:"Operative 07   /   Personal channel",
    dispatch:"The storm has grounded all flights except confirmed rescues. Dispatch needs a signed passenger list. Inez remembers the old time clock. It recorded every tap on a separate reel in the Echo Vault. Play the three service tones to recover the original roll. Your signature will be on that reel too.",
    radio:"INEZ  /  That’s my crew. All twelve names, right before your all-clear.",
    report:"The recovered time clock proves the crew were inside. Now the signed roll needs to reach dispatch."
  },
  signal: {
    source:"Mara Vale   /   Emergency band",
    dispatch:"“Security keeps repeating your all-clear. I can put the time clock on the emergency band, but the transmitter needs your badge inside the induction ring.” You can hear your recorded voice between bursts of static. You key the mic. “Dispatch, this is Seven. I signed without counting. Listen again.”",
    radio:"DISPATCH  /  Twelve confirmed. Rescue Six is airborne. We need a light on that roof.",
    report:"Dispatch accepts the correction. A rescue helicopter is circling in the storm."
  },
  storm: {
    source:"Rescue Six   /   Final approach",
    dispatch:"“We’ve got one pass before we’re low on fuel.” The stairwell opens beside the north pad. Inez has everyone under cover, but the pilot can’t see the roof. Only the south mast still holds a charge. Bring a live core across the exposed deck to light the landing strip.",
    radio:"RESCUE SIX  /  Watching for your beacon, Seven. Bring it north.",
    report:"The pad lights up. Inez boards last, counting each person out loud. At twelve she turns back. “Thirteen, Seven. You’re coming too.” At dawn, Mara meets you at the inquiry. This time you read the whole sheet before you sign."
  }
};
