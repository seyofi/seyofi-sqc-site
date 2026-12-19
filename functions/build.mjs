// Bundles the functions (and @sqc/shared) into functions/deploy, which is what Firebase deploys.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url)));
mkdirSync("deploy", { recursive: true });
await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "deploy/index.js",
  external: ["firebase-admin", "firebase-functions"],
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
});
writeFileSync(
  "deploy/package.json",
  JSON.stringify(
    {
      name: "sqc-functions-deploy",
      private: true,
      type: "module",
      main: "index.js",
      engines: { node: "22" },
      dependencies: {
        "firebase-admin": pkg.dependencies["firebase-admin"],
        "firebase-functions": pkg.dependencies["firebase-functions"],
      },
    },
    null,
    2,
  ),
);
console.log("functions bundled to deploy/");
