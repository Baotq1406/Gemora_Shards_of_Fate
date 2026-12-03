import { svg } from "../app/icons";
import "./claimed-ribbon.css";

/** Only a newly claimed reward plays the ribbon entrance. */
export function ClaimedRibbon(animate: boolean): string {
  return `<span class="claimed-ribbon${animate ? " claimed-ribbon-enter" : ""}">${svg("check")}Claimed</span>`;
}
