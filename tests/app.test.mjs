import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Core from "../app.js";
const bank = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url), "utf8"));

test("bank validates and has 30-45 items", () => {
  assert.deepEqual(Core.validateBank(bank), []);
  assert.ok(bank.items.length >= 30 && bank.items.length <= 45, `got ${bank.items.length}`);
});
test("every item has exactly 4 statements with explanations", () => {
  for (const item of bank.items) {
    assert.equal(item.statements.length, 4);
    for (const s of item.statements) assert.ok(s.text && s.explanation && typeof s.answer === "boolean");
  }
});
test("BdBO scoring is 5/3/1/0 with no negative marking", () => {
  const item = bank.items[0];
  const right = item.statements.map((s) => s.answer);
  const flip = (a, n) => a.map((v, i) => (i < n ? !v : v));
  assert.equal(Core.scoreItem(item, right).points, 5);
  assert.equal(Core.scoreItem(item, flip(right, 1)).points, 3);
  assert.equal(Core.scoreItem(item, flip(right, 2)).points, 1);
  assert.equal(Core.scoreItem(item, flip(right, 3)).points, 0);
  assert.equal(Core.scoreItem(item, flip(right, 4)).points, 0);
  assert.equal(Core.scoreItem(item, [null, null, null, null]).points, 0);
});
test("unanswered statements never subtract points", () => {
  const item = bank.items[0];
  const two = [item.statements[0].answer, item.statements[1].answer, null, null];
  assert.equal(Core.scoreItem(item, two).points, 1);
});
test("mock set is 30 unique items", () => {
  const mock = Core.mockSet(bank.items, 30, () => 0.5);
  assert.equal(mock.length, 30);
  assert.equal(new Set(mock.map((i) => i.id)).size, 30);
});
test("chapter drill only serves that chapter", () => {
  const [chapter] = Core.chaptersOf(bank.items);
  const set = Core.drillSet(bank.items, chapter);
  assert.ok(set.length > 0 && set.every((i) => i.chapter === chapter));
});
test("session score and missed chapters", () => {
  const items = bank.items.slice(0, 2);
  const answers = { [items[0].id]: items[0].statements.map((s) => s.answer) };
  const { points, max, results } = Core.scoreSession(items, answers);
  assert.equal(points, 5); assert.equal(max, 10);
  assert.deepEqual(Core.missedChapters(results), [{ chapter: items[1].chapter, missed: 1 }]);
});
test("validator rejects a 3-statement item", () => {
  const bad = { items: [{ id: "x", chapter: "c", stem: "s", source: "o",
    statements: [{ text: "a", answer: true, explanation: "e" }] }] };
  assert.ok(Core.validateBank(bad).length > 0);
});
test("bank answer pattern is balanced (no position usually True)", () => {
  const stats = Core.distributionStats(bank.items);
  const share = stats.trueTotal / stats.statements;
  assert.ok(share >= 0.4 && share <= 0.6, `True share ${share}`);
  for (const n of stats.byPosition) {
    const posShare = n / bank.items.length;
    assert.ok(posShare >= 0.35 && posShare <= 0.65, `position True share ${posShare}`);
  }
  assert.ok(stats.byTrueCount[4] >= 1, "needs a 4-True item");
  assert.ok(stats.byTrueCount[1] >= 1, "needs a 1-True item");
});
test("validator rejects a pattern-skewed bank", () => {
  const skewed = { items: Array.from({ length: 12 }, (_, k) => ({
    id: `s${k}`, chapter: "c", stem: "s", source: "o",
    statements: [true, true, true, false].map((answer) => ({ text: "t", answer, explanation: "e" })),
  })) };
  const errors = Core.validateBank(skewed);
  assert.ok(errors.some((e) => e.includes("statement 1")), errors.join("; "));
});
test("shuffleStatements keeps explanations with statements and does not mutate the bank", () => {
  const item = bank.items[0];
  const before = item.statements.map((s) => s.text);
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const served = Core.shuffleStatements(item, rand);
  assert.deepEqual(item.statements.map((s) => s.text), before);
  assert.deepEqual(
    served.statements.map((s) => `${s.text}|${s.answer}|${s.explanation}`).sort(),
    item.statements.map((s) => `${s.text}|${s.answer}|${s.explanation}`).sort());
});
test("blind pattern guessing scores near chance on served sets", () => {
  // Serve the whole bank shuffled under many seeds; a blind
  // True/True/True/False (or all-True) guess must stay well under half marks.
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (const guess of [[true, true, true, false], [true, true, true, true]]) {
    let points = 0, max = 0;
    for (let run = 0; run < 50; run++) {
      for (const item of bank.items) {
        points += Core.scoreItem(Core.shuffleStatements(item, rand), guess).points;
        max += 5;
      }
    }
    assert.ok(points / max < 0.45, `blind ${guess} scored ${points}/${max}`);
  }
});
