import test from "node:test";
import assert from "node:assert/strict";
import { parseSkillRack } from "../api/skillrack.js";

// The real page pads values and labels with deep indentation.
const pad = "\n" + " ".repeat(40);
const stat = (value, label) =>
  `<div class="statistic">${pad}<div class="value">${pad}<i class="icon"></i>${value}${pad}</div>${pad}<div class="label">${pad}${label}${pad}</div>${pad}</div>`;

test("reads totals and merges C++ versions", () => {
  const html =
    "<p>24104048</p>" +
    stat(2574, "PROGRAMS SOLVED") +
    stat(1642, "C") +
    stat(191, "CPP23") +
    stat(1, "CPP") +
    stat(415, "Python3");
  assert.deepEqual(parseSkillRack(html), {
    solved: 2574,
    languages: [
      { name: "C", count: 1642 },
      { name: "Python", count: 415 },
      { name: "C++", count: 192 },
    ],
  });
});

test("rejects a page without totals", () => {
  assert.throws(() => parseSkillRack("<html>Login</html>"));
  assert.throws(() => parseSkillRack(stat("<b>x</b>", "PROGRAMS SOLVED")));
});
