// Builds the in-browser demo of the portal into demo-dist/ (static files, no server, no Firebase).
// Usage: pnpm --filter @sqc/web build && node demo/build.mjs
import { build } from "esbuild";
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, "..");
const out = path.join(web, "demo-dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, "photos"), { recursive: true });

const alias = {
  "firebase/app": path.join(here, "fake/app.ts"),
  "firebase/auth": path.join(here, "fake/auth.ts"),
  "firebase/firestore": path.join(here, "fake/firestore.ts"),
  "firebase/functions": path.join(here, "fake/functions.ts"),
  "firebase/storage": path.join(here, "fake/storage.ts"),
  "next/link": path.join(here, "fake/link.tsx"),
};
const swap = {
  name: "demo-swaps",
  setup(b) {
    b.onResolve({ filter: /^@\/lib\/nav$/ }, () => ({ path: path.join(here, "nav.ts") }));
    b.onResolve({ filter: /^@\// }, (a) => ({ path: require_resolve(path.join(web, "src", a.path.slice(2))) }));
  },
};
function require_resolve(p) {
  for (const ext of [".tsx", ".ts", "/index.ts", "/index.tsx", "/page.tsx"]) {
    try {
      readFileSync(p + ext);
      return p + ext;
    } catch {}
  }
  return p;
}

await build({
  entryPoints: [path.join(here, "main.tsx")],
  bundle: true,
  format: "esm",
  target: "es2022",
  jsx: "automatic",
  outfile: path.join(out, "app.js"),
  alias,
  plugins: [swap],
  define: { "process.env.NEXT_PUBLIC_USE_EMULATORS": '"true"', "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
  // React and zod load from the CDN (see the import map in index.html), so app.js holds only this project's code.
  external: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "zod"],
  minify: false,
  legalComments: "none",
});

// Tailwind CSS compiled by the Next build
function cssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? cssFiles(path.join(dir, e.name)) : e.name.endsWith(".css") ? [path.join(dir, e.name)] : [],
  );
}
const css = cssFiles(path.join(web, "out/_next/static")).map((f) => readFileSync(f, "utf8")).join("\n");
writeFileSync(path.join(out, "app.css"), css);

for (let i = 1; i <= 4; i++) copyFileSync(path.join(web, `../../scripts/assets/demo-${i}.jpg`), path.join(out, `photos/demo-${i}.jpg`));
cpSync(path.join(here, "index.html"), path.join(out, "index.html"));
console.log("demo built to", out);
