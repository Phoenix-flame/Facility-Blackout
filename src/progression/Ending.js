import { rescued } from "../objectives/Distress.js";

export function ending(run,completeTapes) {
  const count = rescued(run);
  const broadcast = run.choices.signal === "public";
  let title,report;
  if (broadcast && count === 6) {
    title = "NO ONE LEFT";
    report = "The second launch docks with all six responders. On the radio, every tug on the river reads the twelve names back to Inez. Seven signs the corrected roll on the pier.";
  } else if (broadcast) {
    title = "OPEN RECORD";
    report = "The rescue channel plays in every kitchen on the river. All twelve workers board. At dawn the families of the missing responders bring radios to the gate and demand a search.";
  } else if (count === 6) {
    title = "SAFE HARBOR";
    report = "The ward crew and all six responders reach shore. The company seals the private channel. Before the inquiry, the eighteen survivors meet at a diner to write a joint statement.";
  } else {
    title = "THE EMPTY SEATS";
    report = "Inez counts twelve workers onto Rescue Six. At the dock, Seven finds unused life jackets on the response launch. This time the names of the missing go on the first page.";
  }
  if (completeTapes) report += " At the inquiry, all twelve tapes play. Ada’s pencil marks and Vic’s work order prove the company let the badges expire. Inez signs the first permanent contract.";
  return {title,report};
}
