"use strict";
/* BdBO Statement Drill — core logic (pure, testable) + browser UI. */
const SCORE_TABLE = [0, 0, 1, 3, 5]; // index = correct statements: 0-1 -> 0, 2 -> 1, 3 -> 3, 4 -> 5. No negative marking.
function scoreItem(item, answers) {
  let correct = 0;
  const perStatement = item.statements.map((s, i) => {
    const given = answers ? answers[i] : null;
    const ok = given === s.answer;
    if (ok) correct += 1;
    return { given: given ?? null, expected: s.answer, ok, explanation: s.explanation };
  });
  return { correct, points: SCORE_TABLE[correct], perStatement };
}
function scoreSession(items, answersById) {
  let points = 0, max = 0;
  const results = items.map((item) => {
    const r = scoreItem(item, answersById[item.id] || [null, null, null, null]);
    points += r.points; max += 5;
    return { id: item.id, chapter: item.chapter, ...r };
  });
  return { points, max, results };
}
function chaptersOf(items) { return [...new Set(items.map((i) => i.chapter))]; }
// Shuffle an item's four statements for serving, so no position is usually
// True. Statement objects move whole, so each explanation stays with its
// statement. The bank item itself is never mutated.
function shuffleStatements(item, rand = Math.random) {
  const statements = [...item.statements];
  for (let i = statements.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [statements[i], statements[j]] = [statements[j], statements[i]];
  }
  return { ...item, statements };
}
function drillSet(items, chapter, limit = 6, rand = Math.random) {
  return items.filter((i) => i.chapter === chapter).slice(0, limit)
    .map((item) => shuffleStatements(item, rand));
}
function mockSet(items, size = 30, rand = Math.random) {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(size, pool.length))
    .map((item) => shuffleStatements(item, rand));
}
function distributionStats(items) {
  const byPosition = [0, 0, 0, 0];
  const byTrueCount = [0, 0, 0, 0, 0];
  let trueTotal = 0;
  for (const item of items) {
    let n = 0;
    item.statements.forEach((s, i) => { if (s.answer) { byPosition[i] += 1; n += 1; } });
    byTrueCount[n] += 1; trueTotal += n;
  }
  return { byPosition, byTrueCount, trueTotal, statements: items.length * 4 };
}
function missedChapters(results) {
  const counts = {};
  for (const r of results) if (r.points < 5) counts[r.chapter] = (counts[r.chapter] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([chapter, missed]) => ({ chapter, missed }));
}
function validateBank(bank) {
  const errors = [];
  if (!bank || !Array.isArray(bank.items)) return ["bank.items must be an array"];
  const ids = new Set();
  for (const item of bank.items) {
    if (!item.id || ids.has(item.id)) errors.push(`duplicate or missing id: ${item.id}`);
    ids.add(item.id);
    if (!item.chapter || !item.stem) errors.push(`${item.id}: chapter and stem required`);
    if (!Array.isArray(item.statements) || item.statements.length !== 4)
      errors.push(`${item.id}: exactly 4 statements required`);
    else for (const s of item.statements) {
      if (typeof s.answer !== "boolean") errors.push(`${item.id}: statement answer must be boolean`);
      if (!s.text || !s.explanation) errors.push(`${item.id}: statement text and explanation required`);
    }
    if (!item.source) errors.push(`${item.id}: source label required`);
  }
  // Answer-pattern guard: a bank where one position is usually True (or
  // almost every statement is True) trains pattern-guessing, not judgement.
  // Only checked on a full-size bank; small fixtures skip it.
  const usable = bank.items.filter((i) => Array.isArray(i.statements) && i.statements.length === 4);
  if (usable.length >= 12) {
    const stats = distributionStats(usable);
    const share = stats.trueTotal / stats.statements;
    if (share < 0.4 || share > 0.6)
      errors.push(`bank True share ${(share * 100).toFixed(0)}% is outside 40-60%`);
    stats.byPosition.forEach((n, i) => {
      const posShare = n / usable.length;
      if (posShare < 0.35 || posShare > 0.65)
        errors.push(`statement ${i + 1} is True in ${(posShare * 100).toFixed(0)}% of items (want 35-65%)`);
    });
    if (!stats.byTrueCount[4]) errors.push("bank needs at least one 4-True item");
    if (!stats.byTrueCount[1]) errors.push("bank needs at least one 1-True item");
  }
  return errors;
}
const Core = { SCORE_TABLE, scoreItem, scoreSession, chaptersOf, shuffleStatements, drillSet, mockSet, missedChapters, distributionStats, validateBank };
if (typeof module !== "undefined" && module.exports) module.exports = Core;

/* ---------- Browser UI (skipped under Node) ---------- */
if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s);
  let bank = [], session = null, timer = null;
  const store = {
    load() { try { return JSON.parse(localStorage.getItem("bdbo-drill-v1")) || {}; } catch { return {}; } },
    save(v) { try { localStorage.setItem("bdbo-drill-v1", JSON.stringify(v)); } catch {} },
  };
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function home() {
    clearInterval(timer);
    const saved = store.load();
    $("#app").innerHTML = `
      <p class="lead">Bangladesh Biology Olympiad practice in the real format: one stem, four statements.
      Mark each statement <strong>True</strong> or <strong>False</strong>.</p>
      <p class="score-note">Scoring per item: <strong>5</strong> points if all four are right, <strong>3</strong> for three,
      <strong>1</strong> for two, <strong>0</strong> otherwise. There is <strong>no negative marking</strong> — guessing costs nothing, so answer every statement.</p>
      ${saved.bestMock != null ? `<p class="best">Best mock score so far: <strong>${saved.bestMock} / ${saved.bestMockMax}</strong></p>` : ""}
      <h2>Chapter drill</h2>
      <div class="chapters">${chaptersOf(bank).map((c) =>
        `<button data-chapter="${esc(c)}">${esc(c)} (${bank.filter((i) => i.chapter === c).length} items)</button>`).join("")}</div>
      <h2>Timed mock</h2>
      <p>30 items, 60 minutes, same 5/3/1/0 scoring, statement-level review at the end.</p>
      <button id="start-mock" class="primary">Start 30-item mock (60 min)</button>`;
    document.querySelectorAll("[data-chapter]").forEach((b) =>
      b.addEventListener("click", () => start(drillSet(bank, b.dataset.chapter), "drill", null)));
    $("#start-mock").addEventListener("click", () => start(mockSet(bank, 30), "mock", 60 * 60));
  }
  function start(items, mode, seconds) {
    session = { items, mode, answers: {}, index: 0, endsAt: seconds ? Date.now() + seconds * 1000 : null };
    renderItem();
    clearInterval(timer);
    if (seconds) timer = setInterval(() => {
      const left = Math.max(0, Math.round((session.endsAt - Date.now()) / 1000));
      const el = $("#timer"); if (el) el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`;
      if (left <= 0) finish();
    }, 500);
  }
  function renderItem() {
    const item = session.items[session.index];
    const given = session.answers[item.id] || [null, null, null, null];
    $("#app").innerHTML = `
      <p class="meta">${session.mode === "mock" ? "Mock" : "Drill"} · Item ${session.index + 1} of ${session.items.length}
      · ${esc(item.chapter)} ${session.endsAt ? '· <span id="timer"></span>' : ""}</p>
      <h2>${esc(item.stem)}</h2>
      ${item.statements.map((s, i) => `
        <div class="statement"><p>${i + 1}. ${esc(s.text)}</p>
          <button data-i="${i}" data-v="true" class="${given[i] === true ? "chosen" : ""}">True</button>
          <button data-i="${i}" data-v="false" class="${given[i] === false ? "chosen" : ""}">False</button>
        </div>`).join("")}
      <div class="nav">
        <button id="prev" ${session.index === 0 ? "disabled" : ""}>Previous</button>
        ${session.index < session.items.length - 1
          ? '<button id="next" class="primary">Next</button>'
          : '<button id="finish" class="primary">Finish and see review</button>'}
        <button id="quit">Quit to home</button>
      </div>`;
    document.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => {
      const a = session.answers[item.id] || [null, null, null, null];
      a[Number(b.dataset.i)] = b.dataset.v === "true";
      session.answers[item.id] = a; renderItem();
    }));
    const prev = $("#prev"); if (prev) prev.addEventListener("click", () => { session.index--; renderItem(); });
    const next = $("#next"); if (next) next.addEventListener("click", () => { session.index++; renderItem(); });
    const fin = $("#finish"); if (fin) fin.addEventListener("click", finish);
    $("#quit").addEventListener("click", home);
  }
  function finish() {
    clearInterval(timer);
    const { points, max, results } = scoreSession(session.items, session.answers);
    if (session.mode === "mock") {
      const saved = store.load();
      if (saved.bestMock == null || points > saved.bestMock) { saved.bestMock = points; saved.bestMockMax = max; }
      saved.lastMock = { points, max, at: new Date().toISOString() };
      store.save(saved);
    }
    const missed = missedChapters(results);
    $("#app").innerHTML = `
      <h2>Score: ${points} / ${max}</h2>
      <p>No negative marking — every statement you answered could only help.</p>
      ${missed.length ? `<p>Chapters to revisit first: ${missed.map((m) => `${esc(m.chapter)} (${m.missed} item${m.missed > 1 ? "s" : ""} not full marks)`).join(", ")}.
        Use the chapter drill on the home screen to re-serve them.</p>` : "<p>Full marks on every item.</p>"}
      ${results.map((r, n) => { const item = session.items[n]; return `
        <section class="review"><h3>${n + 1}. ${esc(item.stem)} — ${r.points}/5</h3>
        ${item.statements.map((s, i) => { const p = r.perStatement[i]; return `
          <p class="${p.ok ? "ok" : "wrong"}">${p.ok ? "✓" : "✗"} ${esc(s.text)}<br>
          <small>You said ${p.given === null ? "nothing" : p.given ? "True" : "False"} · Correct: ${p.expected ? "True" : "False"} — ${esc(p.explanation)}</small></p>`; }).join("")}
        <p class="source">${esc(item.source)}</p></section>`; }).join("")}
      <button id="again" class="primary">Back to home</button>`;
    $("#again").addEventListener("click", home);
  }
  fetch("data/items.json").then((r) => r.json()).then((data) => {
    const errors = validateBank(data);
    if (errors.length) { $("#app").textContent = "Question bank failed validation: " + errors.join("; "); return; }
    bank = data.items; home();
  }).catch(() => { $("#app").textContent = "Could not load the question bank. Serve this folder over HTTP (see README) instead of opening the file directly."; });
}
