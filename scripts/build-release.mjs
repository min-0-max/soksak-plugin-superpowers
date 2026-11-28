#!/usr/bin/env node
// Builds the generated files of the superpowers group from the obra/superpowers release pinned in release/upstream.json:
//   plugin/.claude/skills/<name>/   the maker folder: each skill folder of the release (skills/<name> with SKILL.md), copied with
//                                   every file it holds and its mode, unchanged; a session reads it with --plugin-dir and
//                                   --add-dir (agents docs/spec/makers.md), and Claude Code loads the skills of the added folder
//                                   under their own names
//   plugin/LICENSE                  the LICENSE of the release
//   group/superpowers.js            the contributed module: the constant DATA with the agent (the main skill file of
//                                   using-superpowers in the maker folder), then the text of src/group.js, then group(). Core grants
//                                   the page of the providing plugin only this file (core docs/spec/plugins.md), so the module
//                                   imports nothing, and it holds no file of the release.
// The plugin manifest and the hooks of the release are not copied: the hook of the release reads the skills at the plugin root,
// and the maker folder holds them under .claude/skills/, where the added folder gives them their own names.
// The release file must equal its sha256 pin before anything is extracted or written. Every check runs before the first write.
// The build reads no other network address.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// The maker folder of the release, the folder of the skills in it, and the agent: the main skill file of the using-superpowers skill.
const PLUGIN = "plugin";
const SKILL_FOLDER = ".claude/skills";
const AGENT_FILE = `${SKILL_FOLDER}/using-superpowers/SKILL.md`;

// buildRelease checks the release file and writes the maker folder plugin/ and group/superpowers.js under out. Every check runs
// before the first write, and the maker folder is replaced as a whole, so it holds only the skills of this release.
export function buildRelease({ releaseFile, sha256, version, out }) {
  if (typeof version !== "string" || version === "") throw new Error("buildRelease requires the release version");
  const digest = createHash("sha256").update(readFileSync(releaseFile)).digest("hex");
  if (digest !== sha256) throw new Error(`release file sha256 ${digest} does not match the pinned ${sha256}: ${releaseFile}`);

  const work = mkdtempSync(join(tmpdir(), "superpowers-release-"));
  try {
    // -p restores the header modes exactly. Without it, the umask of the build clears the execute bit of an upstream file.
    execFileSync("tar", ["-xzpf", releaseFile, "-C", work]);
    const top = readdirSync(work);
    if (top.length !== 1) throw new Error(`release file must hold one top folder, found: ${top.join(", ")}`);
    const source = join(work, top[0]);

    const license = join(source, "LICENSE");
    if (!existsSync(license)) throw new Error(`release file holds no LICENSE at its top: ${releaseFile}`);

    const skillSource = join(source, "skills");
    const skills = readdirSync(skillSource, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(skillSource, entry.name, "SKILL.md")))
      .map((entry) => entry.name)
      .sort();
    if (!skills.includes("using-superpowers")) throw new Error(`release file holds no skills/using-superpowers/SKILL.md`);

    const agents = [{ name: "superpowers", path: AGENT_FILE, cli: "claude" }];
    const module = `const DATA = ${JSON.stringify({ agents }, null, 2)};\n\n${readFileSync(join(ROOT, "src", "group.js"), "utf8")}\n// Returns the group object of the data that the release build wrote.\nexport async function group() {\n  return groupFrom(DATA);\n}\n`;

    const maker = join(out, PLUGIN);
    rmSync(maker, { recursive: true, force: true });
    for (const name of skills) cpSync(join(skillSource, name), join(maker, SKILL_FOLDER, name), { recursive: true });
    cpSync(license, join(maker, "LICENSE"));
    mkdirSync(join(out, "group"), { recursive: true });
    writeFileSync(join(out, "group", "superpowers.js"), module);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith("--") || argv[i + 1] === undefined) throw new Error("usage: build-release.mjs [--release-file <file>] [--out <folder>]");
    args[argv[i].slice(2)] = argv[i + 1];
  }
  return args;
}

async function main(argv) {
  const args = parseArgs(argv);
  const pin = JSON.parse(readFileSync(join(ROOT, "release", "upstream.json"), "utf8"));
  let releaseFile = args["release-file"];
  if (!releaseFile) {
    const response = await fetch(pin.url);
    if (!response.ok) throw new Error(`fetch ${pin.url}: HTTP ${response.status}`);
    const folder = mkdtempSync(join(tmpdir(), "superpowers-release-file-"));
    releaseFile = join(folder, basename(pin.url));
    writeFileSync(releaseFile, Buffer.from(await response.arrayBuffer()));
  }
  buildRelease({ releaseFile, sha256: pin.sha256, version: pin.tag, out: args.out ?? ROOT });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
