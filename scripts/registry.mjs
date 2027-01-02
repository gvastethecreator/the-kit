// Writes public/r/v1/<name>.json from src. `--check` only compares.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public/r/v1");
const site = "https://ui.gvaste.dev/r/v1/";
const theme = "the-kit-theme";
const ui = "src/components/ui/";

const versions = {
  "@ui-sdk/core": "0.1.0-beta.26",
  "@ui-sdk/react": "0.1.0-beta.26",
  animejs: "5.1.0",
  "class-variance-authority": "0.7.1",
  clsx: "2.1.1",
  gsap: "3.15.1",
  "lucide-react": "1.97.0",
  motion: "15.0.4",
  recharts: "3.11.3",
  "tailwind-merge": "3.7.3",
};

const read = (path) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
const code = (path) => read(path).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
const imports = (path) =>
  path.endsWith(".css")
    ? []
    : [...code(path).matchAll(/(?<![-\w])(?:from|import)\s*\(?\s*["']([^"'\n]+)["']/g)].map(
        (found) => found[1],
      );

function locate(from, name) {
  const base = name.startsWith("@/")
    ? `src/${name.slice(2)}`
    : posix.join(posix.dirname(from), name);
  const found = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find(
    (path) => /\.\w+$/.test(path) && existsSync(join(root, path)),
  );
  if (!found) throw new Error(`${from}: cannot find ${name}`);
  return found;
}

const names = [...read("COMPONENTS.md").matchAll(/^\| ([a-z][a-z-]*) +\|/gm)].map((row) => row[1]);
const pieces = new Map(names.map((name) => [`${ui}${name}.tsx`, name]));

/** Every file a piece needs, the packages those files use and the other pieces it installs as entries of their own. */
function closure(own, links = new Set()) {
  const files = new Set();
  const packages = new Set();
  const visit = (path) => {
    if (files.has(path)) return;
    if (path !== own && pieces.has(path)) return void links.add(pieces.get(path));
    files.add(path);
    for (const wanted of imports(path)) {
      if (/^(\.|@\/)/.test(wanted)) visit(locate(path, wanted));
      else {
        const bare = wanted
          .split("/")
          .slice(0, wanted.startsWith("@") ? 2 : 1)
          .join("/");
        if (bare === "react" || bare === "react-dom") continue;
        if (!versions[bare]) throw new Error(`${path}: no version for ${bare}`);
        packages.add(`${bare}@${versions[bare]}`);
      }
    }
  };
  visit(own);
  return {
    files: [...files].sort(),
    packages: [...packages].sort(),
    links: [...links].sort(),
  };
}

const file = (path, target = path) => ({
  path,
  type: "registry:file",
  target,
  content: read(path),
});
const item = (type, name, dependencies, registryDependencies, files) =>
  `${JSON.stringify({
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    type,
    name,
    dependencies,
    registryDependencies,
    files,
  })}\n`;

const items = new Map([
  [
    theme,
    item(
      "registry:style",
      theme,
      [
        "@fontsource-variable/funnel-display@6.0.1",
        "@fontsource-variable/funnel-sans@6.0.1",
        "@fontsource/commit-mono@6.0.2",
        `@ui-sdk/core@${versions["@ui-sdk/core"]}`,
      ],
      [],
      [
        file("src/lib/accent.ts"),
        file("src/the-kit.css"),
        file("src/the-kit-core.css"),
        file("LICENSE.md", "licenses/the-kit/LICENSE.md"),
        file("THIRD_PARTY_NOTICES.md", "licenses/the-kit/THIRD_PARTY_NOTICES.md"),
      ],
    ),
  ],
]);
for (const name of names) {
  const { files, packages, links } = closure(`${ui}${name}.tsx`, new Set([theme]));
  items.set(
    name,
    item(
      "registry:ui",
      name,
      packages,
      links.map((other) => `${site}${other}.json`),
      files.map((path) => file(path)),
    ),
  );
}

// What a piece can do with more code or another library. Nobody gets one without asking for it.
const addOns = ["chart-recharts", "command-dialog"];
for (const name of addOns) {
  const { files, packages, links } = closure(`src/lib/${name}.tsx`, new Set([theme]));
  items.set(
    name,
    item(
      "registry:lib",
      name,
      packages,
      links.map((other) => `${site}${other}.json`),
      files.map((path) => file(path)),
    ),
  );
}

// The libraries that can move a piece with an animationEngine. Each brings its package.
const engines = "src/lib/animation/engines/";
for (const engine of readdirSync(join(root, engines)).map((path) => path.replace(/\.ts$/, ""))) {
  const { files, packages } = closure(`${engines}${engine}.ts`);
  const name = `animation-engine-${engine}`;
  items.set(
    name,
    item(
      "registry:lib",
      name,
      packages,
      [],
      files.map((path) => file(path)),
    ),
  );
}

const check = process.argv.includes("--check");
const stale = [];
for (const [name, content] of items) {
  const path = join(out, `${name}.json`);
  if (
    existsSync(path) &&
    isDeepStrictEqual(JSON.parse(readFileSync(path, "utf8")), JSON.parse(content))
  )
    continue;
  stale.push(name);
  if (!check) writeFileSync(path, content);
}
const extra = readdirSync(out).filter((path) => !items.has(path.replace(/\.json$/, "")));
console.log(`${items.size} entries, ${stale.length} ${check ? "out of date" : "written"}`);
if (stale.length) console.log(stale.join(" "));
if (extra.length) console.log(`Not in COMPONENTS.md: ${extra.join(" ")}`);
if (extra.length || (check && stale.length)) process.exitCode = 1;
