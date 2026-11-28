// The source of the superpowers group of the agents.makers interface (agents docs/spec/makers.md). The release build writes
// group/superpowers.js: the constant DATA with the agent of the group, then this text, then group(), which returns groupFrom(DATA).
// The agents plugin imports that one module and calls group() for each connected item. Core grants the page of the providing plugin
// only the contributed module file (core docs/spec/plugins.md), so this text imports no module and the built module is self-contained.
// The skills of the pinned obra/superpowers release lie in the maker folder plugin/, which the release build fills and which a
// session reads with --plugin-dir and --add-dir; the group writes no file into a project.

// The maker folder of the release, relative to the installed folder of the plugin.
const PLUGIN = "plugin";
// The project folder of the plans, specs and worktrees of the group; it is the only folder that the group creates in a project.
const FOLDERS = [".superpowers/"];
// The location rules that the room appends to the agent prompt.
const RULES = [
  "Write plans to .superpowers/plans/ and specs to .superpowers/specs/.",
  "Create git worktrees in .superpowers/worktrees/.",
  "Do not write to docs/superpowers/ or .worktrees/; the project does not use these folders for this group.",
];

// Builds the group object from data with the one member agents. Data that does not match the shape is an error that names the field.
export function groupFrom(data) {
  if (!isObject(data)) fail("", "must hold agents");
  const unknown = Object.keys(data).find((key) => key !== "agents");
  if (unknown !== undefined) fail(unknown, "is not a member of the data");
  return Object.freeze({
    id: "superpowers",
    name: "Superpowers",
    plugin: PLUGIN,
    // The agent of the group is a claude agent, and Claude Code reads the skills of the added maker folder.
    clis: Object.freeze(["claude"]),
    agents: Object.freeze(checkAgents(data)),
    variables: Object.freeze({}),
    folders: Object.freeze([...FOLDERS]),
    rules: Object.freeze([...RULES]),
  });
}

function fail(field, reason) {
  throw new Error(`group/superpowers.js: DATA.${field} ${reason}`);
}

// Each agent names a Markdown file under .claude/ of the maker folder; the agent is claude, as the group runs claude only.
function checkAgents(data) {
  if (!Array.isArray(data.agents) || data.agents.length === 0) fail("agents", "must be a non-empty array");
  return data.agents.map((agent, i) => {
    const field = `agents[${i}]`;
    if (!isObject(agent)) fail(field, "must be an object");
    if (typeof agent.name !== "string" || agent.name === "") fail(`${field}.name`, "must be a non-empty string");
    if (typeof agent.path !== "string" || !agent.path.startsWith(".claude/") || !agent.path.endsWith(".md") || !hasPlainSegments(agent.path)) {
      fail(`${field}.path`, `${String(agent.path)} is not a Markdown file under .claude/ of the maker folder`);
    }
    if (agent.cli !== "claude") fail(`${field}.cli`, "must be claude");
    return Object.freeze({ name: agent.name, path: agent.path, cli: agent.cli });
  });
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A path is relative, has no empty, . or .. segment and no leading slash.
function hasPlainSegments(value) {
  return !value.startsWith("/") && value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}
