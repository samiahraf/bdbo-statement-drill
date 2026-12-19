import { readFileSync } from "node:fs";
import Core from "../app.js";
const bank = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url), "utf8"));
const errors = Core.validateBank(bank);
if (bank.items.length < 30) errors.push(`need at least 30 items for a full mock, got ${bank.items.length}`);
if (errors.length) { console.error("FAIL\n" + errors.join("\n")); process.exit(1); }
const stats = Core.distributionStats(bank.items);
console.log(`PASS: ${bank.items.length} items, chapters: ${Core.chaptersOf(bank.items).join(", ")}`);
console.log(`True by position: ${stats.byPosition.join("/")} of ${bank.items.length}; ` +
  `items by True count (0-4): ${stats.byTrueCount.join("/")}; ` +
  `overall True ${stats.trueTotal}/${stats.statements}`);
