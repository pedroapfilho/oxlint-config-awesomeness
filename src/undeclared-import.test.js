import { describeRule } from "./rule-cases.js";

const MANIFEST = JSON.stringify({
  dependencies: { "@scope/kit": "workspace:*", react: "19.0.0" },
  devDependencies: {
    "@types/estree": "1.0.0",
    "@types/scope__typed": "1.0.0",
    vitest: "catalog:",
  },
  name: "@repo/app",
  optionalDependencies: { fsevents: "2.0.0" },
  peerDependencies: { typescript: ">=7" },
});

const inPackage = (code, settings = {}) => ({
  code,
  files: { "package.json": MANIFEST, ...settings.files },
  path: settings.path ?? "src/input.ts",
});

const undeclared = (name, code, pkg, settings) => ({
  ...inPackage(code, settings),
  expected: 1,
  message: `\`${pkg}\` is not declared in`,
  name,
});

const declared = (name, code, settings) => ({ ...inPackage(code, settings), expected: 0, name });

const HOISTED = {
  "package.json": JSON.stringify({ devDependencies: { tsdown: "1.0.0" }, name: "root" }),
  "packages/app/package.json": JSON.stringify({ dependencies: { react: "19" }, name: "app" }),
};

const ALIASED = {
  "tsconfig.base.json": JSON.stringify({ compilerOptions: { paths: { shared: ["./shared.ts"] } } }),
  "tsconfig.json": `{
  // Comments and trailing commas are legal here.
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "baseUrl": "./src", /* the root for bare paths */
    "paths": { "@app/*": ["./src/*"], },
  },
}`,
};

describeRule("no-undeclared-import", [
  {
    code: 'import { defineConfig } from "tsdown";\n\nexport default defineConfig({});',
    expected: 1,
    files: HOISTED,
    message: "`tsdown` is not declared in `case-0/packages/app/package.json`",
    name: "a package only the workspace root declares",
    path: "packages/app/tsdown.config.ts",
  },
  undeclared("a static import", 'import chunk from "lodash";\n\nexport { chunk };', "lodash"),
  undeclared("a subpath import", 'import chunk from "lodash/fp";\n\nexport { chunk };', "lodash"),
  undeclared(
    "a scoped subpath import",
    'import other from "@scope/other/sub/path";\n\nexport { other };',
    "@scope/other",
  ),
  undeclared("a side-effect import", 'import "server-only";', "server-only"),
  undeclared("export all from", 'export * from "zod";', "zod"),
  undeclared("export named from", 'export { z } from "zod";', "zod"),
  undeclared("a dynamic import", 'export const load = () => import("left-pad");', "left-pad"),
  undeclared(
    "require",
    'const pad = require("right-pad");\n\nmodule.exports = { pad };',
    "right-pad",
    {
      path: "src/input.cjs",
    },
  ),
  undeclared(
    "import equals require",
    'import pad = require("eq-pad");\n\nexport { pad };',
    "eq-pad",
  ),
  undeclared("an import type query", 'export type Pad = import("type-pad").Pad;', "type-pad"),
  undeclared(
    "a value import that only has its types declared",
    'import { walk } from "estree";\n\nexport { walk };',
    "estree",
  ),
  undeclared(
    "an undeclared package beside a malformed tsconfig",
    'import chunk from "lodash";\n\nexport { chunk };',
    "lodash",
    { files: { "tsconfig.json": '{ "compilerOptions": { "paths": ' } },
  ),
  declared(
    "packages from every dependency field",
    'import { createElement } from "react";\nimport { watch } from "fsevents";\nimport { it } from "vitest";\nimport ts from "typescript";\n\nexport { createElement, it, ts, watch };',
  ),
  declared(
    "a subpath of a declared package",
    'import { jsx } from "react/jsx-runtime";\nimport kit from "@scope/kit/button";\n\nexport { jsx, kit };',
  ),
  declared(
    "the package's own name",
    'import self from "@repo/app";\nimport part from "@repo/app/part";\n\nexport { part, self };',
  ),
  declared(
    "Node builtins",
    'import fs from "node:fs";\nimport path from "path";\nimport { readFile } from "fs/promises";\n\nexport { fs, path, readFile };',
  ),
  declared(
    "runtime and virtual modules",
    'import { s3 } from "bun";\nimport { test } from "bun:test";\nimport { env } from "cloudflare:workers";\nimport routes from "virtual:routes";\nimport { getCollection } from "astro:content";\n\nexport { env, getCollection, routes, s3, test };',
  ),
  declared(
    "relative, absolute and subpath imports",
    'import a from "./a";\nimport b from "../b";\nimport c from "/c";\nimport d from "#internal/d";\n\nexport { a, b, c, d };',
  ),
  declared(
    "specifiers that cannot name a package",
    'import a from "@/a";\nimport b from "~/b";\nimport c from "$lib/c";\n\nexport { a, b, c };',
  ),
  declared(
    "a type-only import covered by @types",
    'import type { Node } from "estree";\nexport type { Program } from "estree";\nimport type { Thing } from "@scope/typed";\n\nexport type { Node, Thing };',
  ),
  declared(
    "an import in a declaration file covered by @types",
    'import { Node } from "estree";\n\nexport type Tree = Node;',
    {
      path: "src/tree.d.ts",
    },
  ),
  declared(
    "tsconfig path aliases, read through comments and extends",
    'import a from "@app/a";\nimport shared from "shared";\n\nexport { a, shared };',
    { files: ALIASED },
  ),
  declared(
    "a bare path under baseUrl",
    'import button from "components/button";\n\nexport { button };',
    {
      files: { ...ALIASED, "src/components/button.ts": "export default 1;\n" },
    },
  ),
  declared(
    "an ambient module declaration",
    'declare module "ambient-only" {\n  export const value: number;\n}',
  ),
  declared(
    "an import whose specifier is computed",
    "export const load = (name: string) => import(name);",
  ),
  {
    code: 'import { defineConfig } from "tsdown";\n\nexport default defineConfig({});',
    expected: 0,
    files: HOISTED,
    name: "a root-level file, whose nearest manifest is the root",
    path: "scripts/build.ts",
  },
  {
    code: 'import { defineConfig } from "tsdown";\n\nexport default defineConfig({});',
    expected: 0,
    files: { ...HOISTED, "dist/package.json": JSON.stringify({ type: "module" }) },
    name: "a file under a package.json that only sets the module type",
    path: "dist/build.js",
  },
  {
    code: 'import chunk from "lodash";\n\nexport { chunk };',
    expected: 0,
    name: "a file with no package.json above it",
    path: "src/input.ts",
  },
]);
