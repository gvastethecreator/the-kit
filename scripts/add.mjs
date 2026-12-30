// Copies pieces into a project, with everything they need:
// node scripts/add.mjs <project> <name>... [--src src] [--alias @/] [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    src: { type: "string", default: "src" },
    alias: { type: "string", default: "@/" },
    force: { type: "boolean", default: false },
  },
});
const [project, ...names] = positionals;
if (!project || !names.length) throw new Error("Say the project and at least one piece.");

const registry = join(dirname(fileURLToPath(import.meta.url)), "../public/r/v1");
const files = new Map();
const packages = new Set();
const seen = new Set();
function take(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const item = JSON.parse(readFileSync(join(registry, `${name}.json`), "utf8"));
  for (const dependency of item.dependencies) packages.add(dependency);
  for (const link of item.registryDependencies) take(link.split("/").pop().replace(".json", ""));
  for (const { target, content } of item.files)
    files.set(
      target.startsWith("src/") ? join(values.src, target.slice(4)) : join(values.src, target),
      content.replace(/(["'])@\//g, `$1${values.alias}`),
    );
}
names.forEach(take);

const kept = [];
let written = 0;
for (const [target, content] of files) {
  const path = join(project, target);
  if (existsSync(path)) {
    if (readFileSync(path, "utf8").replaceAll("\r\n", "\n") === content) continue;
    // The project edits its theme. Name it to replace it.
    const own = target.endsWith("the-kit.css") && !names.includes("the-kit-theme");
    if (!values.force || own) {
      kept.push(target);
      continue;
    }
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  written++;
}

const { dependencies = {} } = JSON.parse(readFileSync(join(project, "package.json"), "utf8"));
const missing = [...packages].filter(
  (dependency) => !(dependency.slice(0, dependency.lastIndexOf("@")) in dependencies),
);
console.log(`${written} files written`);
if (kept.length) console.log(`Different in the project, not touched:\n  ${kept.join("\n  ")}`);
if (missing.length) console.log(`To install: ${missing.sort().join(" ")}`);
