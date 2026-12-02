// Copies the icons this app uses from the SubHub Icon Library into src/app/ds/icon-data.ts.
// usage: node scripts/sync-icons.mjs ../subhub-design-system
import fs from "node:fs";
import path from "node:path";

const DS = process.argv[2] || "../subhub-design-system";
const ICONS = ["arrow-left", "building-bank", "cash", "download", "electric-tower", "legal", "minus", "pin", "plus", "reload",
  "chevron-right", "chevron-up", "chevron-down", "trend-up", "trend-down", "check", "placeholder"];

const src = fs.readFileSync(path.join(DS, "components/core/icon-data.js"), "utf8");
const all = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));
const out = {};
for (const name of ICONS) {
  if (!all[name]) throw new Error(`"${name}" is not in the SubHub Icon Library. Ask Nathan Maus to have it drawn in Figma.`);
  out[name] = all[name];
}
const header = "/* Icons from the SubHub Icon Library (nathanmaus/subhub-design-system, components/core/icon-data.js).\n" +
  "   Only the icons this app uses are copied. Never draw, paste in or generate an icon here: add the name to\n" +
  "   scripts/sync-icons.mjs and re-run it, or ask Nathan Maus to have a missing one drawn in Figma. */\n";
fs.writeFileSync("src/app/ds/icon-data.ts", header + "export const ICON_SVG: Record<string, string> = " + JSON.stringify(out, null, 2) + ";\n");
console.log(`Copied ${ICONS.length} icons.`);
