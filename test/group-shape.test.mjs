// Checks the group object that src/group.js builds from the data, with literal expectations, against the group object of the
// agents.makers interface (agents docs/spec/makers.md): the object holds only the members of that contract, its maker folder is
// the folder plugin/ of the release, which a session loads with --plugin-dir and --add-dir, and the group writes no file into a
// project.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { groupFrom } from "../src/group.js";

const manifest = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));
const item = manifest.contributes["agents.makers"][0];

// The members of the group object of agents docs/spec/makers.md#group-object; a member outside this list makes the group invalid.
const CONTRACT_MEMBERS = ["agents", "clis", "folders", "id", "name", "plugin", "rules", "variables"];
const AGENT = ".claude/skills/using-superpowers/SKILL.md";

function data(overrides = {}) {
  return { agents: [{ name: "superpowers", path: AGENT, cli: "claude" }], ...overrides };
}

test("the source exports the function groupFrom", async () => {
  const module = await import("../src/group.js");
  assert.equal(typeof module.groupFrom, "function");
});

test("the group object holds exactly the members of the agents.makers group contract", () => {
  assert.deepEqual(Object.keys(groupFrom(data())).sort(), CONTRACT_MEMBERS);
});

test("the group object is frozen, so a caller cannot change the group it receives", () => {
  const value = groupFrom(data());
  assert.ok(Object.isFrozen(value) && Object.isFrozen(value.folders) && Object.isFrozen(value.rules) && Object.isFrozen(value.variables));
});

test("the maker folder is the folder plugin/ of the release, which a session reads with --plugin-dir and --add-dir", () => {
  assert.equal(groupFrom(data()).plugin, "plugin");
});

test("the group creates only .superpowers/ in the project, because no file of the maker folder is written into a project", () => {
  assert.deepEqual(groupFrom(data()).folders, [".superpowers/"]);
});

test("the group id and name are the id and name of the contributed item", () => {
  const value = groupFrom(data());
  assert.equal(value.id, item.id);
  assert.equal(value.id, "superpowers");
  assert.equal(value.name, item.name);
  assert.equal(value.name, "Superpowers");
});

test("the one agent names its main skill file in the maker folder and the claude CLI", () => {
  assert.deepEqual(groupFrom(data()).agents, [{ name: "superpowers", path: AGENT, cli: "claude" }]);
});

test("a data member other than agents is refused, and the error names the member", () => {
  assert.throws(() => groupFrom(data({ files: [] })), /DATA\.files is not a member of the data/);
});

test("an agent path outside .claude/ of the maker folder is refused, and the error names the agent field", () => {
  assert.throws(() => groupFrom(data({ agents: [{ name: "superpowers", path: "skills/using-superpowers/SKILL.md", cli: "claude" }] })), /agents\[0\]\.path/);
  assert.throws(() => groupFrom(data({ agents: [{ name: "superpowers", path: ".claude/../x.md", cli: "claude" }] })), /agents\[0\]\.path/);
});

test("an agent whose cli is not claude is refused", () => {
  assert.throws(() => groupFrom(data({ agents: [{ name: "superpowers", path: AGENT, cli: "codex" }] })), /agents\[0\]\.cli must be claude/);
});

test("superpowers runs claude only, because its skills are read by Claude Code from the added maker folder", () => {
  assert.deepEqual(groupFrom(data()).clis, ["claude"]);
});

test("superpowers sets no variables", () => {
  assert.deepEqual(groupFrom(data()).variables, {});
});

test("the rules name the plan, spec and worktree locations inside .superpowers/", () => {
  const { rules } = groupFrom(data());
  assert.ok(rules.some((rule) => rule.includes(".superpowers/plans/")), "plans rule");
  assert.ok(rules.some((rule) => rule.includes(".superpowers/specs/")), "specs rule");
  assert.ok(rules.some((rule) => rule.includes(".superpowers/worktrees/")), "worktrees rule");
  assert.ok(rules.some((rule) => rule.includes("docs/superpowers/") && rule.includes("not")), "no docs/superpowers rule");
  assert.ok(rules.some((rule) => rule.includes(".worktrees/") && rule.includes("not")), "no .worktrees rule");
});
