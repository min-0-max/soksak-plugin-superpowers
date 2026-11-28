// Checks the release build of the superpowers group on a fixture of the upstream layout (obra/superpowers v7.0.2).
// The build checks the sha256 of the release file, copies the skill folders of the release unchanged into the maker folder
// plugin/.claude/skills/, ships the LICENSE of the release as plugin/LICENSE, and writes the one self-contained module
// group/superpowers.js, which holds no file of the release (scripts/build-release.mjs).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { buildRelease } from "../scripts/build-release.mjs";
import { init, parse } from "es-module-lexer";

const VERSION = "v7.0.2";
const here = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(here, "fixtures", "upstream-release", "superpowers-fixture");

// Packs a copy of the fixture under one top folder, as the codeload tarball holds it, and returns the release file with its sha256.
function releaseOf(work, mutate = () => {}) {
  const parent = join(work, "src");
  mkdirSync(parent, { recursive: true });
  const top = join(parent, "superpowers-fixture");
  execFileSync("cp", ["-R", FIXTURE, top]);
  mutate(top);
  const releaseFile = join(work, "superpowers-fixture.tar.gz");
  execFileSync("tar", ["-czf", releaseFile, "-C", parent, "superpowers-fixture"]);
  return { releaseFile, sha256: createHash("sha256").update(readFileSync(releaseFile)).digest("hex") };
}

// Runs one case in its own work folder, with the build output under out.
async function withBuild(run, mutate) {
  const work = mkdtempSync(join(tmpdir(), "superpowers-release-test-"));
  try {
    await run({ work, out: join(work, "out"), ...releaseOf(work, mutate) });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// Imports the built module and returns the group object that its group() returns.
async function dataOf(out) {
  return (await import(pathToFileURL(join(out, "group", "superpowers.js")).href)).group();
}

// listFiles returns the paths of the files under folder, relative to it, sorted.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  }).sort();
}

// Core grants the page of the providing plugin only the contributed module file (core docs/spec/plugins.md), so the module
// must import no other module: a static or dynamic import of a sibling file is refused and the group fails to load.
test("the built module is one self-contained ES module with no static or dynamic import", () => withBuild(async ({ releaseFile, sha256, out }) => {
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  await init;
  const [imports] = parse(readFileSync(join(out, "group", "superpowers.js"), "utf8"));
  assert.deepEqual(imports.map((entry) => entry.n ?? "<dynamic>"), []);
  assert.deepEqual(readdirSync(join(out, "group")).sort(), ["superpowers.js"]);
}));

test("the maker folder holds the skill folders of the release under .claude/skills/ and its LICENSE, and no other upstream file", () => withBuild(async ({ releaseFile, sha256, out }) => {
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  assert.deepEqual(listFiles(join(out, "plugin")), [
    ".claude/skills/brainstorming/SKILL.md",
    ".claude/skills/brainstorming/scripts/run.sh",
    ".claude/skills/using-superpowers/SKILL.md",
    ".claude/skills/using-superpowers/extra.md",
    "LICENSE",
  ]);
}));

test("each file of the maker folder keeps the upstream bytes, and the LICENSE is the license of the release", () => withBuild(async ({ releaseFile, sha256, out }) => {
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  assert.equal(readFileSync(join(out, "plugin", ".claude/skills/using-superpowers/SKILL.md"), "utf8"), "---\nname: using-superpowers\n---\nBody\n");
  assert.deepEqual(readFileSync(join(out, "plugin", ".claude/skills/brainstorming/scripts/run.sh")), readFileSync(join(FIXTURE, "skills/brainstorming/scripts/run.sh")));
  assert.equal(readFileSync(join(out, "plugin", "LICENSE"), "utf8"), "MIT fixture license\n");
}));

test("the built group holds no file of the release and names its maker folder and the one agent of the group", () => withBuild(async ({ releaseFile, sha256, out }) => {
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  const value = await dataOf(out);
  assert.deepEqual(Object.keys(value).sort(), ["agents", "clis", "folders", "id", "name", "plugin", "rules", "variables"]);
  assert.equal(value.plugin, "plugin");
  assert.deepEqual(value.folders, [".superpowers/"]);
  assert.deepEqual(value.agents, [{ name: "superpowers", path: ".claude/skills/using-superpowers/SKILL.md", cli: "claude" }]);
  assert.ok(existsSync(join(out, "plugin", value.agents[0].path)), "the agent file lies in the maker folder");
  assert.equal(readFileSync(join(out, "group", "superpowers.js"), "utf8").includes("name: using-superpowers"), false, "the module holds no skill text");
}));

test("the build ships no group/superpowers.LICENSE, because the module holds no text of the release", () => withBuild(async ({ releaseFile, sha256, out }) => {
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  assert.equal(existsSync(join(out, "group", "superpowers.LICENSE")), false);
}));

test("a release file whose sha256 differs from the pin is refused before anything is written", () => withBuild(async ({ releaseFile, out }) => {
  assert.throws(() => buildRelease({ releaseFile, sha256: "0".repeat(64), version: VERSION, out }), /sha256 .* does not match/);
  assert.equal(existsSync(out), false);
}));

test("a release without a LICENSE is refused before anything is written", () => withBuild(async ({ releaseFile, sha256, out }) => {
  assert.throws(() => buildRelease({ releaseFile, sha256, version: VERSION, out }), /LICENSE/);
  assert.equal(existsSync(out), false);
}, (top) => rmSync(join(top, "LICENSE"))));

test("a release without the agent skill file is refused before anything is written, and names the file", () => withBuild(async ({ releaseFile, sha256, out }) => {
  assert.throws(() => buildRelease({ releaseFile, sha256, version: VERSION, out }), /skills\/using-superpowers\/SKILL\.md/);
  assert.equal(existsSync(out), false);
}, (top) => rmSync(join(top, "skills", "using-superpowers", "SKILL.md"))));

test("a maker folder file keeps the execute bit of its upstream header mode, under any umask of the build", () => withBuild(async ({ releaseFile, sha256, out }) => {
  // A restrictive umask would clear the execute bit of an extraction without the header modes.
  const previous = process.umask(0o077);
  try {
    buildRelease({ releaseFile, sha256, version: VERSION, out });
  } finally {
    process.umask(previous);
  }
  assert.notEqual(statSync(join(out, "plugin", ".claude/skills/brainstorming/scripts/run.sh")).mode & 0o100, 0);
  assert.equal(statSync(join(out, "plugin", ".claude/skills/using-superpowers/SKILL.md")).mode & 0o111, 0);
}, (top) => chmodSync(join(top, "skills", "brainstorming", "scripts", "run.sh"), 0o755)));

test("a second build replaces the maker folder, so a skill that the release no longer holds is not shipped", () => withBuild(async ({ work, releaseFile, sha256, out }) => {
  mkdirSync(join(out, "plugin", ".claude", "skills", "removed"), { recursive: true });
  buildRelease({ releaseFile, sha256, version: VERSION, out });
  assert.equal(existsSync(join(out, "plugin", ".claude", "skills", "removed")), false);
}));

test("package.json ships plugin.json, the group module and the maker folder", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(pkg.files, ["plugin.json", "group/superpowers.js", "plugin"]);
});

test("package.json declares the license that the registry index requires", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.license, "MIT");
});
