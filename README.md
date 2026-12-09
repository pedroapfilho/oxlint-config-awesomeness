# oxlint-config-awesomeness

Opinionated Oxlint config for software houses that want all their apps to feel the same.

<!-- summary:start -->

All five oxlint rule categories at `error`, plus **565 rules** enabled by name, across **17 plugins**.

<!-- summary:end -->

Built for full-stack TypeScript monorepos with React, Next.js, Hono, Prisma, and more.

## Installation

```
npm install -D oxlint-config-awesomeness oxlint-plugin-react-doctor tsrs
```

> [!NOTE]
> The JS plugins are peer dependencies, which npm and pnpm install for you. The
> config resolves them from this package rather than your project root, so they
> load even where your package manager keeps them out of the root `node_modules`.

> [!TIP]
> `eslint-plugin-perfectionist` pulls in `@typescript-eslint/utils`, and the
> shadcn preset's `@shadcn/lint` pulls in `@typescript-eslint/parser`. Both still
> cap TypeScript at `<6.1.0` and have no release allowing 7 yet. Since this config
> requires TypeScript 7, that range can never be satisfied and pnpm reports an
> unmet peer. Installs still succeed; only `strict-peer-dependencies` repos fail.
> To silence it, add to your `pnpm-workspace.yaml`:
>
> ```yaml
> peerDependencyRules:
>   allowedVersions:
>     "@typescript-eslint/utils>typescript": "7"
>     "@typescript-eslint/parser>typescript": "7"
>     "@typescript-eslint/typescript-estree>typescript": "7"
>     "@typescript-eslint/project-service>typescript": "7"
>     "@typescript-eslint/tsconfig-utils>typescript": "7"
> ```

### Type-aware linting

This config sets `options.typeAware`, which turns on the typescript-eslint rules that need a type checker (`no-floating-promises`, `no-misused-promises`, `no-unnecessary-condition`, and the rest). Those rules run through [`tsrs`](https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs), the Rust port of TypeScript, which is why it is in the install line above. oxlint 1.94 or later picks `tsrs` over `oxlint-tsgolint` when both are installed, and `tsrs` implements every rule tsgolint 7.0.2007 has.

`tsrs` is only an _optional_ backend of oxlint itself, so if it is missing you do not get an error: type-aware rules are skipped silently and your lint still exits zero. If you want to confirm they are running, add a floating promise to a file and check that `typescript(no-floating-promises)` fires.

`tsrs` is still a beta, and its version names the TypeScript release it ports: `0.25.0-ts7.1.0-beta` checks against TypeScript 7.1 beta. TypeScript 7 is therefore a peer dependency: `tsrs` carries its own TypeScript 7 checker, so a repo still on TypeScript 6 would be linted by a different compiler than the one that builds it.

Every `tsrs` release fails pnpm's `trustPolicy: no-downgrade`, because its early releases used staged publishing and later ones use trusted publishing. List the installed version in `pnpm-workspace.yaml`:

```yaml
trustPolicy: no-downgrade
trustPolicyExclude:
  - tsrs@0.25.0-ts7.1.0-beta
```

### Replacing `tsc --noEmit`

oxlint can report TypeScript compiler diagnostics directly via `options.typeCheck`, which raises the question of whether a separate `tsc --noEmit` step is still needed. On a whole-project run the two agree: the same errors, the same TypeScript error codes, at the same positions.

Three things to know before dropping the `tsc` step:

- oxlint calls `typeCheck` **experimental** in its own configuration schema.
- Type diagnostics follow the files being linted. `oxlint .` covers the same ground as `tsc`, but a targeted run (lint-staged, or linting one package) only type-checks what it lints, whereas `tsc` always checks the whole program.
- `tsc` is still required wherever it emits, such as building declaration files. Only the `--noEmit` check is a candidate for removal.

`typeCheck` is on by default here. The reason is the single diagnostic stream: one oxlint run reports type errors and lint errors in one format, which is what automated fixers consume, and it reuses the program `tsrs` already built instead of starting a second `tsc` process.

The type-aware backend carries its own TypeScript 7 checker, which is why TypeScript 7 is a peer dependency. On a repo still on TypeScript 6 this surfaces the TypeScript 7 upgrade work early rather than reporting anything false: checked against a TypeScript 6 codebase whose own `tsc` exits clean, the diagnostics oxlint reported were reproduced exactly, same codes and same positions, by running real TypeScript 7 `tsc` over the same files.

To opt out, set it back in your own `oxlint.config.ts`:

```ts
export default defineConfig({
  extends: [config],
  options: { typeCheck: false },
});
```

Type-aware rules only see types for files inside your tsconfig program. Plain `.js`, `.jsx`, `.mjs`, and `.cjs` files are usually outside it, where every expression resolves to `any` and the `no-unsafe-*` family would fire on every line, so this config turns those rules off for JavaScript.

### Unused suppressions

This config sets `options.reportUnusedDisableDirectives` to `error`. An `oxlint-disable` or `eslint-disable` comment that no longer suppresses anything is reported, whether the rule was turned off, renamed, or the code it covered was fixed. That includes directives naming rules oxlint does not know, such as `react-hooks-js/*` or `@next/next/*` left over from an ESLint setup.

`oxlint --fix` deletes the directives it reports. Pass `--report-unused-disable-directives-severity` on the command line to override the severity for one run.

## Usage

This package ships an oxlint config object — installing it does **not** generate a config file. You opt in by importing it from your own `oxlint.config.ts`.

The fastest way is the included scaffolder:

```
npx oxlint-config-awesomeness init
```

This creates `oxlint.config.ts` in the current directory with the extends boilerplate already wired up. Pass `--force` to overwrite an existing config.

If you'd rather write the file yourself, here's all it needs to be:

<!-- template:start -->

```ts
import awesomeness from "oxlint-config-awesomeness";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [awesomeness],
});
```

<!-- template:end -->

Then run `pnpm oxlint` or `npx oxlint`.

### shadcn/ui projects

Projects built on shadcn/ui can also extend the design-system preset, which registers [`@shadcn/lint`](https://github.com/shadcn-ui/lint) and enables its six rules as errors (known Tailwind classes, theme colors, scale values, no inline styles, static class names, and component restyling limited to layout):

```
npm install -D @shadcn/lint
```

```ts
import awesomeness from "oxlint-config-awesomeness";
import shadcn from "oxlint-config-awesomeness/shadcn";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [awesomeness, shadcn],
  settings: {
    // Only needed when the components are imported from a package.
    shadcn: { componentImports: ["^@acme/ui/components/"] },
  },
});
```

`@shadcn/lint` is an optional peer dependency, so projects that skip the preset never load it. To give specific components more room, redefine `shadcn/no-restyle` with `contracts`; your setting replaces the preset's.

### Interaction and motion rules

React projects can also extend the interaction preset, which registers [`systomic`](https://systomic.dev) and enables 17 of its 25 rules at upstream severities: keyboard-only focus styles, hit areas, layout shift from missing skeletons, animation duration and origin, overlays that unmount before their exit animation, and numbers that change width.

```
npm install -D systomic
```

```ts
import awesomeness from "oxlint-config-awesomeness";
import systomic from "oxlint-config-awesomeness/systomic";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [awesomeness, systomic],
  settings: {
    // Limits which packages are read for component annotations.
    systomic: { packages: ["@acme/*"] },
  },
});
```

`systomic` is an optional peer dependency, so projects that skip the preset never load it. `src/systomic.ts` gives the reason for each rule the preset turns off; set one back to `warn` to opt in.

`systomic/concentric-radius` and `systomic/no-hardcoded-values` measure `rounded-*` classes with Tailwind's default radius scale, and neither reads your theme. A theme that redefines the scale needs its values in px on both rules, or the first reports corners that are concentric and the second autofixes `rounded-[8px]` to a class with another radius. The preset leaves this to each project because the scale follows the theme's `--radius`. For shadcn's `--radius: 0.625rem`:

```ts
const radii = { sm: 6, md: 8, lg: 10, xl: 14 };

export default defineConfig({
  extends: [awesomeness, systomic],
  rules: {
    "systomic/concentric-radius": ["warn", { radii }],
    "systomic/no-hardcoded-values": ["warn", { radii }],
  },
});
```

List every `--radius-*` step the theme sets, `2xl` to `4xl` included; the steps you leave out keep Tailwind's values.

### Design-system structure rules

Projects on the design-system preset can add [`outtrue`](https://github.com/jakubkrehel/outtrue), which the preset registers as `design-system` and runs with 21 of its 23 rules as errors. It covers what `@shadcn/lint` does not: the `!` modifier, `w-4 h-4` where `size-4` fits, `dark:` colors at the call site, selectors that reach inside a primitive, a raw `<button>` where a primitive exists, a library the design system wraps imported outside it, imports that go up a layer or across product surfaces, and primitives with open `variant` types or boolean variants. It also reports every `className` built with a template literal, where `shadcn/require-static-classes` lets most through.

```
npm install -D outtrue
```

```ts
import awesomeness from "oxlint-config-awesomeness";
import outtrue from "oxlint-config-awesomeness/outtrue";
import shadcn from "oxlint-config-awesomeness/shadcn";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [awesomeness, shadcn, outtrue],
  settings: {
    // The import prefix of the UI package, or a folder such as "src/components/ui".
    "design-system": { primitives: "@acme/ui/components" },
  },
});
```

`outtrue` is an optional peer dependency, so projects that skip the preset never load it. Set `primitives` or the rules that tell primitives apart report nothing; a project with no `src` folder also sets `alias` to `{ "@/": "" }`. The two rules the preset turns off have their reason in `src/outtrue.ts`: `layout-only-classname` repeats `shadcn/no-restyle`, and `index-in-sync` wants a hand-kept index of the primitives.

`complete-composition` and `no-deprecated` report nothing until you redefine them with your own `parts` or `components`. With `primitives` set to an import prefix, `no-rebuilt-primitives` and `no-duplicate-primitives` cannot read the folder and stay quiet; give `no-rebuilt-primitives` its `elements` to turn it on. To adopt the preset in a codebase that already breaks the rules, run `oxlint --fix` and record the rest in a [baseline](https://github.com/jakubkrehel/outtrue/blob/main/OPTIONS.md#existing-codebases).

### Astro templates

oxlint lints the frontmatter of an `.astro` file and never reads its template, so the shadcn preset does not see the classes written there. `lint-astro` runs the preset over every tracked `.astro` file through ESLint. It adds one rule of its own, `astro/verifiable-attributes`, which rejects a string `style` attribute and `class:list`, because the preset can check neither.

```
npm install -D @shadcn/lint @typescript-eslint/parser astro-eslint-parser @typescript/typescript6
```

```json
{
  "scripts": {
    "lint": "oxlint . && lint-astro"
  }
}
```

Run it from the repo root, inside a git checkout. It reads the `shadcn/*` rules and the `settings` of the root `oxlint.config.ts`, so a rule you redefine there applies to templates too. It takes no arguments and exits 1 on any error or warning.

All four packages are optional peer dependencies, so projects without Astro never load them.

typescript-eslint cannot load TypeScript 7, so `lint-astro` resolves `typescript` to `@typescript/typescript6` inside its own process. That hook is exported as `oxlint-config-awesomeness/typescript6` for other tools with the same limit:

```json
{
  "scripts": {
    "typecheck": "NODE_OPTIONS=--import=oxlint-config-awesomeness/typescript6 astro check"
  }
}
```

The ESLint config is exported as a function of your oxlint config, for an editor or your own runner. Import the hook before it:

```js
import "oxlint-config-awesomeness/typescript6";
import astro from "oxlint-config-awesomeness/astro";

import config from "./oxlint.config.ts";

export default astro(config);
```

## FAQ

### I installed the package but no `.oxlintrc.json` was created. What did I miss?

Nothing — that's by design. This package is an oxlint config you `import` from a JS/TS config file, not a scaffolder that runs on install (postinstall scaffolders are widely considered hostile to consumers). Run `npx oxlint-config-awesomeness init` to create `oxlint.config.ts`, or write the four-line file yourself per the Usage section above. Once that file exists, oxlint will discover it automatically.

### Can I keep using `.oxlintrc.json` and still consume this package?

No. Oxlint's JSON config format only supports file-path `extends`, not package imports — so you can't extend a JS-shipped config from JSON. Migrating to `oxlint.config.ts` is the supported path; the file is small enough to author by hand if you don't want the scaffolder.

### How do I add per-project overrides?

`defineConfig` merges the `awesomeness` config with anything else you pass. Add overrides alongside `extends`:

```ts
import awesomeness from "oxlint-config-awesomeness";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [awesomeness],
  overrides: [{ files: ["scripts/**/*.ts"], rules: { "no-console": "off" } }],
});
```

## Philosophy

- **Error by Default.** A rule warns only where the config source says why: an advisory upstream severity, a heuristic with known false positives, or a rollout the managed repos have not finished.
- **Category-Based, Future-Proof.** Five rule categories (`correctness`, `suspicious`, `pedantic`, `perf`, `style`) are enabled at `error`. Restriction and nursery rules are enabled by name, each with its own section under [All Rules](#all-rules). New rules from categories are automatically included as oxlint evolves.
- **Opinionated for Consistency.** When multiple approaches exist, this config enforces the strictest option. All apps in your organization will feel the same.
- **Smart Overrides.** Test files, Storybook stories, seed scripts, config files, and E2E fixtures get relaxed rules where strict enforcement creates noise.
- **Formatter-Safe.** No rule fights the formatter. Pair with [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) for formatting.
- **Prevent Bugs.** Debug-only code like `console.log` or `test.only` are errors. Missing `throw`, bad comparisons, and floating promises are caught automatically.

## Plugins

<!-- plugins:start -->

- **eslint**: JavaScript best practices and error prevention
- **typescript**: Strict type safety and TypeScript conventions
- **import**: Module hygiene and import/export conventions
- **react**: React component rules, hooks, and the React Compiler checks
- **unicorn**: Modern JavaScript patterns and idioms
- **jsx-a11y**: Accessibility enforcement for JSX
- **promise**: Async/promise handling
- **nextjs**: Next.js framework best practices
- **oxc**: Bug-catching rules unique to oxlint
- **node**: Node.js environment rules
- **vitest**: Test correctness, in test files only
- **@nkzw** (JS plugin): `useEffect` dependency arrays
- **no-only-tests** (JS plugin): Focused tests left behind
- **perfectionist** (JS plugin): Sorting
- **react-doctor** (JS plugin): React, Next.js, security, and performance diagnostics
- **anti-slop** (JS plugin): Vendored, low-evidence TypeScript patterns
- **awesomeness** (JS plugin): The first-party plugin

<!-- plugins:end -->

## File-Type Overrides

The config includes smart overrides so strict rules don't create noise in files that need flexibility. Each entry lists every rule the override changes:

<!-- overrides:start -->

- `**/*.ts`, `**/*.tsx`, `**/*.mts`, `**/*.cts`: TypeScript files — turn off rules the TS compiler already enforces via its type system. Running them again would be pure overhead and occasionally produce false positives.
  - `constructor-super` is off: TS enforces `super()` requirements via class hierarchy checks.
  - `getter-return` is off: TS catches missing returns via the function's declared return type.
  - `no-class-assign` is off: Class bindings are const in TS — reassignment is a compile error.
  - `no-const-assign` is off: `const` bindings can't be reassigned — TS catches this.
  - `no-dupe-class-members` is off: Duplicate class members produce a TS compile error.
  - `no-dupe-keys` is off: Duplicate object keys are reported by TS.
  - `new-cap` is `["error",{"capIsNew":false}]`: TS rejects calling a class without `new`, so the capitalized-call half of the rule only ever fires on factories (`next/font` loaders).
  - `no-func-assign` is off: Function declarations are const-bound in TS.
  - `no-import-assign` is off: Imports are read-only bindings — TS catches reassignment.
  - `no-new-native-nonconstructor` is off: TS signatures prevent calling non-constructors with `new`.
  - `no-obj-calls` is off: `Math()` / `JSON()` aren't callable per TS lib types.
  - `no-redeclare` is off: Redeclaration is a TS compile error.
  - `no-setter-return` is off: TS enforces setter signatures must not return values.
  - `no-this-before-super` is off: TS catches `this` before `super()` in derived constructors.
  - `no-undef` is off: TS resolves all references — unresolved identifiers fail to compile.
  - `no-unreachable` is off: TS reports unreachable code as a diagnostic.
  - `no-unsafe-negation` is off: TS narrows operators; `!a instanceof B` becomes a type error.
  - `no-with` is off: `with` statements aren't allowed in strict mode or TS at all.
  - `prefer-rest-params` is `"error"`: Not type-checked by TS — prefer `...args` over `arguments`.
  - `prefer-spread` is `"error"`: Not type-checked by TS — prefer spread over `.apply()`.
  - `require-await` is off: The type-aware `@typescript-eslint/require-await` reports the same functions and understands thenables; both on reports every hit twice.
- `**/*.d.ts`: Ambient declarations merge into existing interfaces (`declare global`, module augmentation), which a `type` alias cannot do.
  - Set to off: `@typescript-eslint/consistent-indexed-object-style`, `@typescript-eslint/consistent-type-definitions`.
- `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs`: JavaScript files: type-aware rules see no types here. A `.js` file outside the tsconfig program resolves every expression to `any`, so the rules that report on `any` fire on every line. Rules needing a known type (such as no-floating-promises) simply stay quiet, which is the correct outcome.
  - `@typescript-eslint/no-confusing-void-expression` is off: Needs a resolved return type to tell void from value.
  - `@typescript-eslint/strict-boolean-expressions` is off: Every condition is `any` without types.
  - Also off: `@typescript-eslint/no-unsafe-argument`, `@typescript-eslint/no-unsafe-assignment`, `@typescript-eslint/no-unsafe-call`, `@typescript-eslint/no-unsafe-member-access`, `@typescript-eslint/no-unsafe-return`, `@typescript-eslint/no-unsafe-type-assertion`, `@typescript-eslint/strict-void-return`.
- `**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`: Test files — relax strict rules that generate noise in mocks, fixtures, describe blocks, and add Vitest rules. Playwright imports need their own framework-specific linter. Adds the `vitest` plugin.
  - `vitest/no-focused-tests` is off: `no-only-tests/no-only-tests` already reports `.only`, in every file.
  - `@typescript-eslint/no-unnecessary-condition` is off: Tests probe runtime shapes the types promise, so `?.` inside an assertion is how a missing value fails the test instead of crashing it.
  - `vitest/expect-expect` is `["error",{"assertFunctionNames":["**.findBy*","**.getBy*","assert","assert*","assertType","expect","expect*","expectTypeOf","findBy*","getBy*","waitFor"]}]`: A test that asserts nothing passes whatever the code does. Shared helpers (`expectInvalidLinkState`, `assertShape`), Testing Library queries that throw when nothing matches (`getBy*`, `findBy*`), and `waitFor`, which throws on timeout, count as assertions.
  - `awesomeness/no-class-assertions-in-tests` is `"warn"`: A class token is styling: the assertion breaks on a restyle and passes on broken behaviour. Allowed where the class is the behaviour: `print:*`, `motion-reduce:*`, `sr-only`, `ph-no-capture`, a class on `<html>` or `<body>`, and a class the test passed in itself.
  - `vitest/require-to-throw-message` is `"warn"`: A bare `toThrow()` passes on any error, including the `TypeError` a typo throws. Warn, not error: 136 existing assertions across the fleet.
  - `@typescript-eslint/no-explicit-any` is off: Mocks are commonly typed `any` for speed.
  - `@typescript-eslint/no-non-null-asserted-nullish-coalescing` is off: Fixtures chain `!` + `??` for narrowing.
  - `@typescript-eslint/no-non-null-assertion` is off: Fixtures narrow via `!` on known-populated test data.
  - `@typescript-eslint/no-require-imports` is off: `jest.mock` / `vi.mock` factories use `require()`.
  - `@typescript-eslint/no-var-requires` is off: Legacy `var x = require(...)` still appears in older test setups.
  - `@typescript-eslint/promise-function-async` is off: Mock implementations may return bare promises without `async`.
  - `import/no-cycle` is off: Test utilities can legitimately form small local cycles.
  - `max-lines` is off: `describe`/`it` blocks legitimately exceed size limits.
  - `node/no-sync` is off: Fixtures read files from disk; sync fs keeps setup readable.
  - `require-unicode-regexp` is off: Throwaway matching in assertions does not need the `v` flag.
  - `no-empty` is off: Empty test stubs are valid placeholders.
  - `awesomeness/no-silent-catch` is off: A test provokes a rejection to assert on what follows it, so the swallowed error is the stimulus and not a hidden failure.
  - `no-empty-function` is off: Empty mock implementations are common.
  - `no-use-before-define` is off: Test helpers are often defined after the `describe` that uses them.
  - Also off: `@typescript-eslint/no-unsafe-argument`, `@typescript-eslint/no-unsafe-assignment`, `@typescript-eslint/no-unsafe-call`, `@typescript-eslint/no-unsafe-member-access`, `@typescript-eslint/no-unsafe-return`, `@typescript-eslint/no-unsafe-type-assertion`, `anti-slop/no-chained-type-assertions`, `anti-slop/no-known-value-widening`, `anti-slop/no-unknown-type-aliases`, `anti-slop/no-unsafe-dictionary-type`, `anti-slop/no-widen-then-assert`, `anti-slop/require-safety-comment-for-type-assertion`, `react/error-boundaries`, `react/globals`, `react/immutability`, `react/incompatible-library`, `react/preserve-manual-memoization`, `react/purity`, `react/refs`, `react/set-state-in-effect`, `react/set-state-in-render`, `react/static-components`, `react/unsupported-syntax`, `react/use-memo`, `react/void-use-memo`, `vitest/no-conditional-expect`, `vitest/no-conditional-in-test`, `vitest/no-standalone-expect`, `vitest/require-mock-type-parameters`, `vitest/warn-todo`, `vitest/consistent-test-filename`, `vitest/consistent-test-it`, `vitest/max-expects`, `vitest/no-hooks`, `vitest/no-import-node-test`, `vitest/no-importing-vitest-globals`, `vitest/padding-around-after-all-blocks`, `vitest/padding-around-test-blocks`, `vitest/prefer-called-exactly-once-with`, `vitest/prefer-called-once`, `vitest/prefer-called-times`, `vitest/prefer-called-with`, `vitest/prefer-describe-function-title`, `vitest/prefer-each`, `vitest/prefer-equality-matcher`, `vitest/prefer-expect-assertions`, `vitest/prefer-expect-resolves`, `vitest/prefer-expect-type-of`, `vitest/prefer-hooks-in-order`, `vitest/prefer-hooks-on-top`, `vitest/prefer-import-in-mock`, `vitest/prefer-importing-vitest-globals`, `vitest/prefer-lowercase-title`, `vitest/prefer-mock-promise-shorthand`, `vitest/prefer-mock-return-shorthand`, `vitest/prefer-spy-on`, `vitest/prefer-strict-boolean-matchers`, `vitest/prefer-strict-equal`, `vitest/prefer-to-be`, `vitest/prefer-to-be-falsy`, `vitest/prefer-to-be-truthy`, `vitest/prefer-to-contain`, `vitest/prefer-to-have-been-called-times`, `vitest/prefer-to-have-length`, `vitest/require-hook`, `vitest/require-top-level-describe`, `max-nested-callbacks`.
  - Also `"error"`: `vitest/require-awaited-expect-poll`.
- `**/*.stories.ts`, `**/*.stories.tsx`: Storybook stories — component documentation has its own idioms.
  - `no-console` is off: `console.log` is a valid teaching tool in stories.
- `**/seed.ts`, `**/seed.js`, `**/migrate.ts`, `**/migrate.js`: Seed and migration scripts — one-shot CLI tools with log output.
  - `no-console` is off: CLI tools print progress to stdout.
- `**/bin/**`, `**/scripts/**`, `tools/**`: CLI entry points — `process.exit` and console output are the whole point. `**/scripts/**` reaches the per-app script folders of a monorepo; a glob containing a slash is anchored at the repo root.
  - `node/no-sync` is off: One-shot CLI tools run sequentially; sync fs is the simpler, correct choice.
  - `@typescript-eslint/no-unsafe-type-assertion` is off: One-shot scripts parse their own local JSON output; a schema at that boundary is ceremony when the producer is the same script.
  - Also off: `anti-slop/no-chained-type-assertions`, `anti-slop/no-known-value-widening`, `anti-slop/no-unknown-type-aliases`, `anti-slop/no-unsafe-dictionary-type`, `anti-slop/no-widen-then-assert`, `anti-slop/require-safety-comment-for-type-assertion`, `no-console`, `require-unicode-regexp`, `unicorn/no-process-exit`.
- `*.config.ts`, `*.config.js`, `*.config.mjs`, `*.config.mts`, `**/.storybook/**`, `vitest.config.*`, `playwright.config.*`, `tailwind.config.*`, `postcss.config.*`, `next.config.*`: Config files — build tooling is allowed anonymous defaults and long files.
  - `@typescript-eslint/strict-boolean-expressions` is off: Config files branch on optional env vars (`if (process.env.CI)`); spelling out the nullish/empty cases there is ceremony, not safety.
  - `max-lines` is off: Big configs (webpack, next) routinely exceed 400 lines.
  - `node/no-sync` is off: Build config reads files at startup; sync fs is correct there.
  - `require-unicode-regexp` is off: Throwaway matching in build config does not need the `v` flag.
- `**/e2e/**/fixtures/**`, `**/e2e/**/*.ts`: Playwright/Cypress E2E fixtures — test harness code, not React components.
  - `@typescript-eslint/no-unnecessary-condition` is off: Harness code checks page and API state the types cannot see.
  - `@typescript-eslint/strict-boolean-expressions` is off: Harness code branches on optional env vars (`if (process.env.CI)`).
  - `no-empty-pattern` is off: A fixture with no dependencies must be written `async ({}, use) =>`; Playwright reads the destructuring pattern to resolve fixtures.
  - `react-hooks/rules-of-hooks` is off: Playwright fixtures use hook-like names (`test.extend`) that trip the rule.
  - `require-unicode-regexp` is off: Playwright's selector engine rejects `v`-flagged regex literals at runtime.
  - Also off: `@typescript-eslint/no-unsafe-argument`, `@typescript-eslint/no-unsafe-assignment`, `@typescript-eslint/no-unsafe-call`, `@typescript-eslint/no-unsafe-member-access`, `@typescript-eslint/no-unsafe-return`, `@typescript-eslint/no-unsafe-type-assertion`, `anti-slop/no-chained-type-assertions`, `anti-slop/no-known-value-widening`, `anti-slop/no-unknown-type-aliases`, `anti-slop/no-unsafe-dictionary-type`, `anti-slop/no-widen-then-assert`, `anti-slop/require-safety-comment-for-type-assertion`, `react/error-boundaries`, `react/globals`, `react/immutability`, `react/incompatible-library`, `react/preserve-manual-memoization`, `react/purity`, `react/refs`, `react/set-state-in-effect`, `react/set-state-in-render`, `react/static-components`, `react/unsupported-syntax`, `react/use-memo`, `react/void-use-memo`.
- `**/*.astro`: Astro components: the frontmatter runs per render, not at module init.
  - Set to off: `react-doctor/no-impure-call-at-module-scope`.
- `**/middleware.ts`, `**/middleware.js`, `**/proxy.ts`, `**/proxy.js`: Next.js middleware (`proxy.ts` since Next 16): `config.matcher` must be a plain string literal. Next reads it statically at build time and cannot evaluate the `String.raw` template this rule rewrites escapes into.
  - Set to off: `unicorn/prefer-string-raw`.

<!-- overrides:end -->

## Disabled by Intent

The five categories are enabled at `error`, and the config turns these rules off by name because they fight modern React, Next.js, and ESM conventions:

<!-- disabled:start -->

- `one-var`: Lives in `style`, which we bulk-enable, so it needs an explicit "off" — deleting this line would restore the upstream default ("always"), which demands comma-combined declarations.
- `@typescript-eslint/prefer-readonly-parameter-types`: Requires `Readonly<>` on virtually every object/array parameter and fights React, Playwright, and Hono signatures. Upstream keeps it out of every preset.
- `@typescript-eslint/unbound-method`: Fires on idiomatic destructuring of library hooks (`const { push } = useRouter()`) because their types lack `this: void` annotations; false positives dominate. Most peer configs enable it; measured on the fleet, 11 of 12 sampled hits were this.
- `react/hook-use-state`: Three-way deadlock: `[v, setV]` trips `no-unused-vars` if setter unused; `[v, _setV]` trips this rule's strict `[thing, setThing]` naming; `[v]` trips this rule's "must destructure both" requirement. TypeScript already catches setter-name typos via type errors, so the value is low.
- `react/jsx-max-depth`: JSX depth is constrained by composition, not by a magic number.
- `react/jsx-no-constructed-context-values`: React Compiler handles memoization, so pre-extracting context values is moot.
- `react/jsx-props-no-spreading`: Prop spreading is a valid composition pattern with proper types.
- `react/no-array-index-key`: Static lists have stable indices — false positives outweigh real catches.
- `react/react-in-jsx-scope`: React 17+ automatic JSX runtime — no import needed.
- `import/consistent-type-specifier-style`: Mixing `import type` styles in one project is fine.
- `import/exports-last`: "Exports at end" is style preference, not correctness.
- `import/first`: Side-effect imports (CSS, polyfills) must come first — conflicts with this rule.
- `import/group-exports`: Grouping exports isn't meaningful with named exports.
- `import/max-dependencies`: Dependency count caps don't catch real problems.
- `import/no-anonymous-default-export`: Anonymous default exports are normal in configs and utilities.
- `import/no-named-export`: Named exports are the modern ESM norm.
- `import/no-namespace`: `import * as Sentry from '@sentry/node'` is the canonical API for Sentry/Prisma/etc.
- `import/no-nodejs-modules`: Node built-ins (`node:fs`) are legitimate in Node code.
- `import/no-unassigned-import`: Side-effect imports for CSS and polyfills are required.
- `import/prefer-default-export`: Modern codebases prefer named exports; default exports are the exception.
- `arrow-body-style`: Block bodies are sometimes clearer (breakpoints, multi-statement arrows).
- `capitalized-comments`: Capitalization of comments is noise.
- `func-names`: Anonymous arrows are canonical in modern code.
- `func-style`: Mixing declarations and expressions is a project's call.
- `id-length`: `i`, `x`, `n` are fine in small scopes.
- `init-declarations`: `let x; ... x = compute();` is a real pattern.
- `max-lines-per-function`: Too blunt — well-factored functions can still be long.
- `max-statements`: Too blunt — modern async code has many statements by design.
- `no-await-in-loop`: Off: the rule assumes loop bodies are independent and should be parallelised, but the dominant patterns here are inherently sequential: cursor pagination, rate-limited fan-out, and retry backoff. Measured across the fleet it was suppressed 105 times and disabled outright in 6 repos. `react-doctor/async-await-in-loop` is off for the same reason.
- `no-continue`: `continue` is often clearer than extra nesting.
- `no-inferrable-types`: Explicit types on simple assignments is a style choice, not an error.
- `no-inline-comments`: Inline `// ...` comments are sometimes the clearest option.
- `no-magic-numbers`: Too noisy — most numbers in UI code have obvious meaning.
- `no-negated-condition`: `if (!done)` is often clearer than `if (done === false)`.
- `no-ternary`: Ternaries are fine in expressions.
- `parameter-properties`: TS parameter properties (`constructor(private x: T)`) are a valid shorthand.
- `prefer-destructuring`: Destructuring isn't always clearer — `arr[0]` can be better than `const [first] = arr`.
- `unicorn/custom-error-definition`: Over-prescribes a specific custom-error shape.
- `unicorn/escape-case`: Escape-case fights non-English strings and regex literals.
- `unicorn/explicit-length-check`: `if (arr.length)` is a valid idiom for "has elements".
- `unicorn/no-array-callback-reference`: `.map(fn)` is the canonical callback pattern.
- `unicorn/no-array-for-each`: `forEach` is fine for side effects.
- `unicorn/no-array-reduce`: `reduce` is fine — the rule is ideological, not mechanical.
- `unicorn/no-nested-ternary`: Nested ternaries are sometimes the clearest expression.
- `unicorn/no-useless-undefined`: `return undefined` is sometimes explicit and intentional.
- `unicorn/no-zero-fractions`: `1.0` can signal "this is a floating-point value" in domain code.
- `unicorn/prefer-global-this`: `window` and `self` are fine in clearly-browser code.
- `promise/avoid-new`: `new Promise` is required when wrapping event emitters, streams, or callback APIs.
- `promise/param-names`: `(resolve, reject)` is the idiomatic parameter naming.
- `promise/prefer-await-to-callbacks`: Event emitters and streams are callback-based and stay that way.
- `sort-imports`: oxfmt sorts imports.
- `sort-keys`: `perfectionist/sort-objects` sorts keys.
- `sort-vars`: Ordering belongs to perfectionist and oxfmt.
- `unicorn/number-literal-case`: oxfmt lowercases hex digits (`0xFF` -> `0xff`) and this rule then demands uppercase, so no hex literal with letters can satisfy both. Number casing belongs to the formatter.
- `unicorn/no-null`: `null` is a legitimate, distinct value — don't force `undefined` everywhere.
- `react/capitalized-calls`: React ships it off in its own presets, and it flags schema factories (`onSubmit: SignUpWizardSchema(t)`).
- `react/exhaustive-effect-dependencies`: React ships it off in its own presets, and it repeats `react-hooks/exhaustive-deps` with worse messages.
- `react/hooks`: React ships it off in its own presets, and it flags agent DSLs whose functions are named `use*`.
- `react/memo-dependencies`: React ships it off in its own presets, and it misfires on non-React code.
- `react/no-deriving-state-in-effects`: React ships it off in its own presets, and it misfires on non-React code.
- `anti-slop/no-runtime-typeof`: Flags every `typeof` unary, including the `typeof window` SSR guards the react-doctor browser-global rules steer toward and ordinary `typeof x === "string"` narrowing. shortcut: off while upstream flags every `typeof`, turn on once it scopes the rule.
- `anti-slop/no-unknown-parameters`: `unknown` is the correct parameter type for a parser, a type guard and a catch callback (`use-unknown-in-catch-callback-variable` autofixes to it), and upstream only exempts parameters named `cause`. As a warning it fired 328 times across the managed repos and was suppressed inline 49 times.
- `awesomeness/no-class-assertions-in-tests`: Only test files assert on rendered output; the test override turns it on.
- `react-doctor/async-await-in-loop`: Off, like core `no-await-in-loop`: the awaits it flags are sequential on purpose (one transaction connection, a request limiter, a hardware transport that takes one exchange at a time). Measured across the fleet it carried 58 reasoned suppressions in 9 repos.

<!-- disabled:end -->

A few of these are particularly worth calling out because they form **contradictory pairs** when both fire on the same code:

- `unicorn/explicit-length-check` ↔ `no-magic-numbers` — the first asks you to write `arr.length === 0`, the second then flags the `0`. No way to satisfy both.
- `import/no-named-export` and `import/prefer-default-export` — both push toward default exports, against the named exports modern ESM code uses.
- `import/no-namespace` ↔ canonical patterns from Sentry, Prisma, lodash that recommend namespace imports — the rule doesn't know about library conventions.
- `unicorn/no-zero-fractions` ↔ float-math code that uses `1.0` for type-clarity intent — the rule has no signal about why the `.0` is there.

If you want any of these back on for your project, add them to your `oxlint.config.ts` overrides.

## Suggestions

This configuration is meant to be used with:

- [TypeScript](https://www.typescriptlang.org/) with strict mode and [`noUnusedLocals`](https://www.typescriptlang.org/tsconfig#noUnusedLocals)
- [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) for code formatting
- [Turborepo](https://turbo.build/) for monorepo orchestration

## Credits

Based on [`@nkzw/oxlint-config`](https://github.com/nkzw-tech/oxlint-config) by [Christoph Nakazawa](https://github.com/cpojer).

---

## All Rules

Every rule this config runs, with its severity. Every rule it turns off by name is in [Disabled by Intent](#disabled-by-intent). `pnpm readme` writes this list from `src/index.ts` and the installed oxlint; a rule nobody has described yet links to its upstream documentation.

<!-- rules:start -->

## ESLint Core Rules

### accessor-pairs

Enforce getter/setter pairs in objects and classes. Severity: `error`.

```js
// bad
const obj = {
  set value(val) {
    this._value = val;
  },
};

// good
const obj = {
  get value() {
    return this._value;
  },
  set value(val) {
    this._value = val;
  },
};
```

### array-callback-return

Enforce return statements in array method callbacks. Severity: `error`.

```js
// bad
[1, 2, 3].map((x) => {
  x * 2;
});

// good
[1, 2, 3].map((x) => x * 2);
```

### block-scoped-var

Enforce that `var` declarations are used within their defined scope. Severity: `error`.

```js
// bad
if (true) {
  var x = 1;
}
console.log(x);

// good
if (true) {
  let x = 1;
  console.log(x);
}
```

### constructor-super

Require `super()` calls in constructors of derived classes. Severity: `error`.

```js
// bad
class Child extends Parent {
  constructor() {
    this.x = 1;
  }
}

// good
class Child extends Parent {
  constructor() {
    super();
    this.x = 1;
  }
}
```

### curly

Require braces around all control-flow bodies. Severity: `error`.

```js
// bad
if (foo) bar();

// good
if (foo) {
  bar();
}
```

### default-case

Require a `default` case in `switch` statements. Severity: `error`.

```js
// bad
switch (action) {
  case "run":
    run();
    break;
}

// good
switch (action) {
  case "run":
    run();
    break;
  default:
    idle();
    break;
}
```

### default-case-last

Enforce `default` clause to be the last case in `switch`. Severity: `error`.

```js
// bad
switch (action) {
  default:
    idle();
    break;
  case "run":
    run();
    break;
}

// good
switch (action) {
  case "run":
    run();
    break;
  default:
    idle();
    break;
}
```

### default-param-last

Enforce default parameters to be last in the parameter list. Severity: `error`.

```js
// bad
function fn(a = 1, b) {}

// good
function fn(b, a = 1) {}
```

### eqeqeq

Require `===` and `!==` instead of `==` and `!=`. Severity: `error`.

```js
// bad
if (x == 1) {
}

// good
if (x === 1) {
}
```

### for-direction

Enforce that a `for` loop update clause moves in the correct direction. Severity: `error`.

```js
// bad
for (let i = 0; i < 10; i--) {}

// good
for (let i = 0; i < 10; i++) {}
```

### func-name-matching

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/func-name-matching.html). Severity: `error`.

### getter-return

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/getter-return.html). Severity: `error`.

### grouped-accessor-pairs

Require getter and setter pairs to be adjacent in objects. Severity: `error`.

```js
// bad
const obj = {
  get a() {},
  b: 1,
  set a(val) {},
};

// good
const obj = {
  get a() {},
  set a(val) {},
  b: 1,
};
```

### guard-for-in

Require `hasOwnProperty` checks in `for...in` loops. Severity: `error`.

```js
// bad
for (const key in obj) {
  doSomething(key);
}

// good
for (const key in obj) {
  if (Object.hasOwn(obj, key)) doSomething(key);
}
```

### id-denylist

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/id-denylist.html). Severity: `error`.

### id-match

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/id-match.html). Severity: `error`.

### logical-assignment-operators

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/logical-assignment-operators.html). Severity: `error`.

### max-classes-per-file

Enforce a maximum of one class per file. Severity: `error`.

```js
// bad
class Foo {}
class Bar {}

// good
// foo.js
class Foo {}
```

### max-depth

Enforce a maximum nesting depth of 4. Severity: `error`.

```js
// bad
if (a) {
  if (b) {
    if (c) {
      if (d) {
        if (e) {
        }
      }
    }
  }
}

// good
if (!a || !b) return;
if (c && d) handle();
```

### max-lines

Enforce a maximum of 400 lines per file (excluding blanks and comments). Severity: `error`.

```js
// bad
// A file with 500+ lines of code

// good
// Split into focused modules under 400 lines
```

### max-nested-callbacks

Enforce a maximum of 3 nested callbacks. Severity: `error`.

```js
// bad
fn(() => {
  fn(() => {
    fn(() => {
      fn(() => {});
    });
  });
});

// good
const inner = () => {};
const middle = () => fn(inner);
fn(middle);
```

### max-params

Enforce a maximum of 4 parameters per function. Severity: `error`.

```js
// bad
function fn(a, b, c, d, e) {}

// good
function fn({ a, b, c, d, e }) {}
```

### new-cap

Require constructor names to begin with a capital letter. Severity: `error`.

```js
// bad
const thing = new myObject();

// good
const thing = new MyObject();
```

### no-alert

Disallow `alert`, `confirm`, and `prompt`. Severity: `error`.

```js
// bad
alert("done");

// good
showNotification("done");
```

### no-array-constructor

Disallow the `Array` constructor. Severity: `error`.

```js
// bad
const arr = new Array(1, 2, 3);

// good
const arr = [1, 2, 3];
```

### no-async-promise-executor

Disallow using `async` function as a Promise executor. Severity: `error`.

```js
// bad
const p = new Promise(async (resolve) => {
  resolve(await fetch(url));
});

// good
const p = fetch(url);
```

### no-caller

Disallow `arguments.caller` and `arguments.callee`. Severity: `error`.

```js
// bad
function fn() {
  return arguments.callee;
}

// good
function fn() {
  return fn;
}
```

### no-case-declarations

Disallow lexical declarations in `case` clauses without blocks. Severity: `error`.

```js
// bad
switch (x) {
  case 0:
    let result = calc();
}

// good
switch (x) {
  case 0: {
    let result = calc();
  }
}
```

### no-class-assign

Disallow reassigning class declarations. Severity: `error`.

```js
// bad
class Foo {}
Foo = "bar";

// good
class Foo {}
const bar = "bar";
```

### no-compare-neg-zero

Disallow comparing against `-0`. Severity: `error`.

```js
// bad
if (x === -0) {
}

// good
if (Object.is(x, -0)) {
}
```

### no-cond-assign

Disallow assignment operators in conditional statements. Severity: `error`.

```js
// bad
if ((x = 0)) {
}

// good
if (x === 0) {
}
```

### no-console

Disallow `console` usage in production code. Severity: `error`.

```js
// bad
console.log("debug");

// good
logger.info("debug");
```

### no-const-assign

Disallow reassigning `const` variables. Severity: `error`.

```js
// bad
const x = 1;
x = 2;

// good
let x = 1;
x = 2;
```

### no-constant-binary-expression

Disallow expressions where the operation does not affect the value. Severity: `error`.

```js
// bad
const result = x ?? 'default' || 'fallback';

// good
const result = (x ?? 'default') || 'fallback';
```

### no-constant-condition

Disallow constant expressions in conditions. Severity: `error`.

```js
// bad
if (true) {
}

// good
if (isReady) {
}
```

### no-constructor-return

Disallow returning a value from a constructor. Severity: `error`.

```js
// bad
class Foo {
  constructor() {
    return {};
  }
}

// good
class Foo {
  constructor() {
    this.x = 1;
  }
}
```

### no-control-regex

Disallow control characters in regular expressions. Severity: `error`.

```js
// bad
const re = /\x1f/;

// good
const re = /\n/;
```

### no-debugger

Disallow the `debugger` statement. Severity: `error`.

```js
// bad
debugger;

// good
// Use browser devtools breakpoints instead
```

### no-delete-var

Disallow deleting variables. Severity: `error`.

```js
// bad
let x = 1;
delete x;

// good
let x = 1;
x = undefined;
```

### no-dupe-class-members

Disallow duplicate class members. Severity: `error`.

```js
// bad
class Foo {
  bar() {}
  bar() {}
}

// good
class Foo {
  bar() {}
  baz() {}
}
```

### no-dupe-else-if

Disallow duplicate conditions in `else-if` chains. Severity: `error`.

```js
// bad
if (a) {
} else if (a) {
}

// good
if (a) {
} else if (b) {
}
```

### no-dupe-keys

Disallow duplicate keys in object literals. Severity: `error`.

```js
// bad
const obj = { a: 1, a: 2 };

// good
const obj = { a: 1, b: 2 };
```

### no-duplicate-case

Disallow duplicate `case` labels in `switch`. Severity: `error`.

```js
// bad
switch (x) {
  case 1:
    break;
  case 1:
    break;
}

// good
switch (x) {
  case 1:
    break;
  case 2:
    break;
}
```

### no-duplicate-imports

Disallow duplicate module imports. Severity: `error`.

```js
// bad
import { a } from "mod";
import { b } from "mod";

// good
import { a, b } from "mod";
```

### no-else-return

Disallow `else` blocks after `return` in `if`. Severity: `error`.

```js
// bad
if (x) {
  return a;
} else {
  return b;
}

// good
if (x) {
  return a;
}
return b;
```

### no-empty

Disallow empty block statements. Severity: `error`.

```js
// bad
if (condition) {
}

// good
if (condition) {
  handleCase();
}
```

### no-empty-character-class

Disallow empty character classes in regular expressions. Severity: `error`.

```js
// bad
const re = /abc[]/;

// good
const re = /abc[a-z]/;
```

### no-empty-pattern

Disallow empty destructuring patterns. Severity: `error`.

```js
// bad
const {} = obj;

// good
const { a } = obj;
```

### no-empty-static-block

Disallow empty static blocks in classes. Severity: `error`.

```js
// bad
class Foo {
  static {}
}

// good
class Foo {
  static {
    this.count = 0;
  }
}
```

### no-eval

Disallow `eval()`. Severity: `error`.

```js
// bad
eval('alert("hi")');

// good
alert("hi");
```

### no-ex-assign

Disallow reassigning exceptions in `catch` clauses. Severity: `error`.

```js
// bad
try {
} catch (e) {
  e = new Error();
}

// good
try {
} catch (e) {
  const wrapped = new Error();
}
```

### no-extend-native

Disallow extending native objects. Severity: `error`.

```js
// bad
Array.prototype.first = function () {};

// good
function first(arr) {
  return arr[0];
}
```

### no-extra-bind

Disallow unnecessary `.bind()` calls. Severity: `error`.

```js
// bad
const fn = function () {
  return 1;
}.bind(this);

// good
const fn = function () {
  return 1;
};
```

### no-extra-boolean-cast

Disallow unnecessary boolean casts. Severity: `error`.

```js
// bad
if (!!x) {
}

// good
if (x) {
}
```

### no-extra-label

Disallow unnecessary labels. Severity: `error`.

```js
// bad
outer: while (true) {
  break outer;
}

// good
while (true) {
  break;
}
```

### no-fallthrough

Disallow fallthrough of `case` statements. Severity: `error`.

```js
// bad
switch (x) {
  case 1:
    doA();
  case 2:
    doB();
}

// good
switch (x) {
  case 1:
    doA();
    break;
  case 2:
    doB();
    break;
}
```

### no-func-assign

Disallow reassigning `function` declarations. Severity: `error`.

```js
// bad
function foo() {}
foo = bar;

// good
function foo() {}
const baz = bar;
```

### no-global-assign

Disallow assignments to native objects or read-only global variables. Severity: `error`.

```js
// bad
undefined = 1;

// good
const myUndefined = 1;
```

### no-implicit-coercion

Disallow shorthand type conversions. Severity: `error`.

```js
// bad
const str = "" + value;
const num = +value;

// good
const str = String(value);
const num = Number(value);
```

### no-implied-eval

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-implied-eval.html). Severity: `error`.

### no-import-assign

Disallow assigning to imported bindings. Severity: `error`.

```js
// bad
import { x } from "mod";
x = 1;

// good
import { x } from "mod";
const y = 1;
```

### no-inner-declarations

Disallow variable or `function` declarations in nested blocks. Severity: `error`.

```js
// bad
if (test) {
  function doSomething() {}
}

// good
function doSomething() {}
if (test) {
  doSomething();
}
```

### no-invalid-regexp

Disallow invalid regular expression strings in `RegExp` constructors. Severity: `error`.

```js
// bad
new RegExp("[");

// good
new RegExp("[a-z]");
```

### no-irregular-whitespace

Disallow irregular whitespace characters. Severity: `error`.

```js
// bad
const desc = "foo\u00A0bar";

// good
const desc = "foo bar";
```

### no-iterator

Disallow the `__iterator__` property. Severity: `error`.

```js
// bad
Foo.prototype.__iterator__ = function () {};

// good
Foo.prototype[Symbol.iterator] = function () {};
```

### no-label-var

Disallow labels that share a name with a variable. Severity: `error`.

```js
// bad
let x = 1;
x: while (true) {
  break x;
}

// good
loop: while (true) {
  break loop;
}
```

### no-labels

Disallow labeled statements. Severity: `error`.

```js
// bad
outer: for (;;) {
  break outer;
}

// good
for (;;) {
  break;
}
```

### no-lone-blocks

Disallow unnecessary nested blocks. Severity: `error`.

```js
// bad
{
  const x = 1;
}

// good
const x = 1;
```

### no-lonely-if

Disallow `if` as the only statement in an `else` block. Severity: `error`.

```js
// bad
if (a) {
} else {
  if (b) {
  }
}

// good
if (a) {
} else if (b) {
}
```

### no-loop-func

Disallow functions inside loops that reference loop variables. Severity: `error`.

```js
// bad
for (var i = 0; i < 5; i++) {
  fns.push(() => i);
}

// good
for (let i = 0; i < 5; i++) {
  fns.push(() => i);
}
```

### no-loss-of-precision

Disallow number literals that lose precision. Severity: `error`.

```js
// bad
const x = 9007199254740993;

// good
const x = 9007199254740992n;
```

### no-misleading-character-class

Disallow characters composed of multiple code points in character classes. Severity: `error`.

```js
// bad
const re = /[👶🏻]/;

// good
const re = /👶🏻/u;
```

### no-multi-assign

Disallow chained assignment expressions. Severity: `error`.

```js
// bad
let a = (b = c = 1);

// good
let a = 1;
let b = 1;
let c = 1;
```

### no-multi-str

Disallow multiline strings using backslash. Severity: `error`.

```js
// bad
const str =
  "line1 \
line2";

// good
const str = "line1\nline2";
```

### no-nested-ternary

Disallow nested ternary expressions. Severity: `error`.

```js
// bad
const x = a ? (b ? c : d) : e;

// good
const inner = b ? c : d;
const x = a ? inner : e;
```

### no-new

Disallow `new` operators outside of assignments or comparisons. Severity: `error`.

```js
// bad
new SideEffect();

// good
const instance = new SideEffect();
```

### no-new-func

Disallow the `Function` constructor. Severity: `error`.

```js
// bad
const fn = new Function("a", "return a");

// good
const fn = (a) => a;
```

### no-new-native-nonconstructor

Disallow `new` operators with `Symbol` and `BigInt`. Severity: `error`.

```js
// bad
const sym = new Symbol("desc");

// good
const sym = Symbol("desc");
```

### no-new-wrappers

Disallow primitive wrapper instances (`new String`, `new Number`, `new Boolean`). Severity: `error`.

```js
// bad
const str = new String("hello");

// good
const str = "hello";
```

### no-nonoctal-decimal-escape

Disallow `\8` and `\9` escape sequences in string literals. Severity: `error`.

```js
// bad
const str = "\8";

// good
const str = "8";
```

### no-obj-calls

Disallow calling global objects as functions. Severity: `error`.

```js
// bad
const math = Math();

// good
const pi = Math.PI;
```

### no-object-constructor

Disallow the `Object` constructor without arguments. Severity: `error`.

```js
// bad
const obj = new Object();

// good
const obj = {};
```

### no-param-reassign

Disallow reassigning function parameters. Severity: `error`.

```js
// bad
function fn(x) {
  x = 10;
}

// good
function fn(x) {
  const y = 10;
}
```

### no-promise-executor-return

Disallow returning values from Promise executor functions. Severity: `error`.

```js
// bad
new Promise((resolve) => resolve(1));

// good
new Promise((resolve) => {
  resolve(1);
});
```

### no-proto

Disallow the `__proto__` property. Severity: `error`.

```js
// bad
const proto = obj.__proto__;

// good
const proto = Object.getPrototypeOf(obj);
```

### no-prototype-builtins

Disallow calling `Object.prototype` methods directly on objects. Severity: `error`.

```js
// bad
obj.hasOwnProperty("key");

// good
Object.hasOwn(obj, "key");
```

### no-redeclare

Disallow variable redeclaration. Severity: `error`.

```js
// bad
var x = 1;
var x = 2;

// good
let x = 1;
x = 2;
```

### no-regex-spaces

Disallow multiple spaces in regular expressions. Severity: `error`.

```js
// bad
const re = /foo   bar/;

// good
const re = /foo {3}bar/;
```

### no-return-assign

Disallow assignment operators in `return` statements. Severity: `error`.

```js
// bad
const fn = () => (result = value);

// good
const fn = () => {
  result = value;
};
```

### no-script-url

Disallow `javascript:` URLs. Severity: `error`.

```js
// bad
location.href = "javascript:void(0)";

// good
location.href = "#";
```

### no-self-assign

Disallow assignments where both sides are exactly the same. Severity: `error`.

```js
// bad
x = x;

// good
x = y;
```

### no-self-compare

Disallow comparisons where both sides are exactly the same. Severity: `error`.

```js
// bad
if (x === x) {
}

// good
if (Number.isNaN(x)) {
}
```

### no-sequences

Disallow comma operators. Severity: `error`.

```js
// bad
const x = (doSomething(), val);

// good
doSomething();
const x = val;
```

### no-setter-return

Disallow returning values from setters. Severity: `error`.

```js
// bad
const obj = {
  set x(val) {
    return val;
  },
};

// good
const obj = {
  set x(val) {
    this._x = val;
  },
};
```

### no-shadow

Disallow variable declarations from shadowing outer scope variables. Severity: `error`.

```js
// bad
const x = 1;
function fn() {
  const x = 2;
}

// good
const x = 1;
function fn() {
  const y = 2;
}
```

### no-shadow-restricted-names

Disallow shadowing restricted identifiers like `undefined`, `NaN`, `Infinity`. Severity: `error`.

```js
// bad
const undefined = "foo";

// good
const undef = "foo";
```

### no-sparse-arrays

Disallow sparse arrays. Severity: `error`.

```js
// bad
const arr = [1, , 3];

// good
const arr = [1, undefined, 3];
```

### no-template-curly-in-string

Disallow template literal placeholder syntax in regular strings. Severity: `error`.

```js
// bad
const msg = "Hello ${name}";

// good
const msg = `Hello ${name}`;
```

### no-this-before-super

Disallow `this`/`super` before calling `super()` in constructors. Severity: `error`.

```js
// bad
class A extends B {
  constructor() {
    this.x = 1;
    super();
  }
}

// good
class A extends B {
  constructor() {
    super();
    this.x = 1;
  }
}
```

### no-throw-literal

Require throwing `Error` objects only. Severity: `error`.

```js
// bad
throw "error";

// good
throw new Error("error");
```

### no-unassigned-vars

Disallow variables that are declared but never assigned. Severity: `error`.

```js
// bad
let x;
console.log(x);

// good
const x = 0;
console.log(x);
```

### no-underscore-dangle

Disallow dangling underscores in identifiers. Prisma's aggregate and relation-count keys (`_count`, `_sum`, `_avg`, `_min`, `_max`, `_all`) are allowed. Severity: `error`.

```js
// bad
const _secret = load();

// good
const secret = load();
const total = result._count.posts;
```

### no-unexpected-multiline

Disallow confusing multiline expressions. Severity: `error`.

```js
// bad
const foo = bar(1 + 2).toString();

// good
const foo = bar;
(1 + 2).toString();
```

### no-unmodified-loop-condition

Disallow unmodified conditions in loops. Severity: `error`.

```js
// bad
let x = true;
while (x) {
  doSomething();
}

// good
let x = true;
while (x) {
  x = doSomething();
}
```

### no-unneeded-ternary

Disallow ternary operators when simpler alternatives exist. Severity: `error`.

```js
// bad
const isYes = answer === 1 ? true : false;

// good
const isYes = answer === 1;
```

### no-unreachable

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-unreachable.html). Severity: `error`.

### no-unreachable-loop

Disallow loops whose body always exits on the first iteration. Severity: `error`.

```js
// bad
for (const item of items) {
  return item.id;
}

// good
const [first] = items;
return first?.id;
```

### no-unsafe-finally

Disallow control flow statements in `finally` blocks. Severity: `error`.

```js
// bad
try {
} finally {
  return 1;
}

// good
try {
} finally {
  cleanup();
}
```

### no-unsafe-negation

Disallow negating the left operand of relational operators. Severity: `error`.

```js
// bad
if ((!key) in object) {
}

// good
if (!(key in object)) {
}
```

### no-unsafe-optional-chaining

Disallow optional chaining in contexts where `undefined` is not allowed. Severity: `error`.

```js
// bad
const result = (obj?.foo)();

// good
const result = obj?.foo?.();
```

### no-unused-expressions

Disallow unused expressions. Severity: `error`.

```js
// bad
x + 1;

// good
const result = x + 1;
```

### no-unused-labels

Disallow unused labels. Severity: `error`.

```js
// bad
OUTER: for (;;) {
  break;
}

// good
for (;;) {
  break;
}
```

### no-unused-private-class-members

Disallow unused private class members. Severity: `error`.

```js
// bad
class Foo {
  #unused = 1;
}

// good
class Foo {
  #count = 0;
  increment() {
    this.#count += 1;
  }
}
```

### no-unused-vars

Disallow unused variables. `--fix` deletes unused imports. Severity: `error`.

```js
// bad
const unused = 1;

// good
const used = 1;
console.log(used);
```

### no-use-before-define

Disallow using variables before they are defined. Severity: `error`.

```js
// bad
console.log(x);
const x = 1;

// good
const x = 1;
console.log(x);
```

### no-useless-assignment

Disallow assigning a value that is overwritten before it is read. Severity: `warn`. Warn, not error: the nursery implementation cannot see a read that happens inside a callback, so `let captured = null` filled in by a render probe reads as dead even though TypeScript needs the initializer.

```js
// bad
let status = "idle";
status = "loading";

// good
const status = "loading";
```

### no-useless-backreference

Disallow useless backreferences in regular expressions. Severity: `error`.

```js
// bad
const re = /(?:a)\1/;

// good
const re = /(a)\1/;
```

### no-useless-call

Disallow unnecessary `.call()` and `.apply()`. Severity: `error`.

```js
// bad
fn.call(undefined, arg);

// good
fn(arg);
```

### no-useless-catch

Disallow `catch` clauses that only rethrow. Severity: `error`.

```js
// bad
try {
  doSomething();
} catch (e) {
  throw e;
}

// good
doSomething();
```

### no-useless-computed-key

Disallow unnecessary computed property keys. Severity: `error`.

```js
// bad
const obj = { ["a"]: 1 };

// good
const obj = { a: 1 };
```

### no-useless-concat

Disallow unnecessary concatenation of strings. Severity: `error`.

```js
// bad
const str = "a" + "b";

// good
const str = "ab";
```

### no-useless-constructor

Disallow unnecessary constructors. Severity: `error`.

```js
// bad
class Foo {
  constructor() {}
}

// good
class Foo {}
```

### no-useless-escape

Disallow unnecessary escape characters. Severity: `error`.

```js
// bad
const str = '\"';

// good
const str = '"';
```

### no-useless-rename

Disallow renaming import, export, and destructured assignments to the same name. Severity: `error`.

```js
// bad
import { foo as foo } from "mod";

// good
import { foo } from "mod";
```

### no-useless-return

Disallow redundant return statements. Severity: `error`.

```js
// bad
function fn() {
  doSomething();
  return;
}

// good
function fn() {
  doSomething();
}
```

### no-var

Require `let` or `const` instead of `var`. Severity: `error`.

```js
// bad
var x = 1;

// good
const x = 1;
```

### no-void

Disallow the `void` operator in expressions. As a statement it stays allowed, to mark a promise as deliberately ignored. Severity: `error`.

```js
// bad
const nothing = void 0;

// good
const nothing = undefined;
void sendAnalytics(event);
```

### no-warning-comments

Disallow `@nocommit`, `TODO`, `FIXME`, and `XXX` comments. A placeholder in generated code ships unfinished behavior behind a comment; track the follow-up in an issue instead. Severity: `error`.

```js
// bad
// TODO: handle the empty state
const items = data ?? [];

// good
const items = data ?? [];
```

### no-with

Disallow `with` statements. Severity: `error`.

```js
// bad
with (obj) {
  foo = 1;
}

// good
obj.foo = 1;
```

### object-shorthand

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/object-shorthand.html). Severity: `error`.

### operator-assignment

Require shorthand operators where possible. Severity: `error`.

```js
// bad
x = x + 1;

// good
x += 1;
```

### prefer-arrow-callback

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/prefer-arrow-callback.html). Severity: `error`.

### prefer-const

Require `const` for variables that are never reassigned. Severity: `error`.

```js
// bad
let x = 1;

// good
const x = 1;
```

### prefer-exponentiation-operator

Require `**` instead of `Math.pow()`. Severity: `error`.

```js
// bad
const sq = Math.pow(x, 2);

// good
const sq = x ** 2;
```

### prefer-named-capture-group

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/prefer-named-capture-group.html). Severity: `error`.

### prefer-numeric-literals

Require binary, octal, and hexadecimal literals instead of `parseInt()`. Severity: `error`.

```js
// bad
const x = parseInt("111110111", 2);

// good
const x = 0b111110111;
```

### prefer-object-has-own

Require `Object.hasOwn()` over `Object.prototype.hasOwnProperty.call()`. Severity: `error`.

```js
// bad
Object.prototype.hasOwnProperty.call(obj, "key");

// good
Object.hasOwn(obj, "key");
```

### prefer-object-spread

Require spread syntax instead of `Object.assign()`. Severity: `error`.

```js
// bad
const obj = Object.assign({}, defaults, overrides);

// good
const obj = { ...defaults, ...overrides };
```

### prefer-promise-reject-errors

Require `Error` objects as Promise rejection reasons. Severity: `error`.

```js
// bad
Promise.reject("error");

// good
Promise.reject(new Error("error"));
```

### prefer-regex-literals

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/eslint/prefer-regex-literals.html). Severity: `error`.

### prefer-rest-params

Require rest parameters instead of `arguments`. Severity: `error`.

```js
// bad
function fn() {
  return arguments;
}

// good
function fn(...args) {
  return args;
}
```

### prefer-spread

Require spread syntax instead of `.apply()`. Severity: `error`.

```js
// bad
Math.max.apply(Math, nums);

// good
Math.max(...nums);
```

### prefer-template

Require template literals instead of string concatenation. Severity: `error`.

```js
// bad
const msg = "Hello " + name;

// good
const msg = `Hello ${name}`;
```

### preserve-caught-error

Require a parameter in `catch` clauses. Severity: `error`.

```js
// bad
try {
} catch {
  handleError();
}

// good
try {
} catch (error) {
  handleError(error);
}
```

### radix

Require the radix parameter in `parseInt()`. Severity: `error`.

```js
// bad
parseInt("071");

// good
parseInt("071", 10);
```

### require-await

Disallow `async` functions that have no `await` expression. Severity: `error`.

```js
// bad
async function fn() {
  return 1;
}

// good
async function fn() {
  return await fetchData();
}
```

### require-unicode-regexp

Require the `v` flag on regular expressions for Unicode-aware matching with set notation. Severity: `error`.

```js
// bad
const re = /[a-z]/;

// good
const re = /[a-z]/v;
```

### require-yield

Require `yield` in generator functions. Severity: `error`.

```js
// bad
function* gen() {
  return 1;
}

// good
function* gen() {
  yield 1;
}
```

### symbol-description

Require a description when creating `Symbol`. Severity: `error`.

```js
// bad
const sym = Symbol();

// good
const sym = Symbol("id");
```

### unicode-bom

Disallow Unicode byte order mark (BOM). Severity: `error`.

```js
// bad
\uFEFFconst x = 1;

// good
const x = 1;
```

### use-isnan

Require `Number.isNaN()` instead of comparison with `NaN`. Severity: `error`.

```js
// bad
if (x === NaN) {
}

// good
if (Number.isNaN(x)) {
}
```

### valid-typeof

Enforce comparing `typeof` expressions against valid strings. Severity: `error`.

```js
// bad
typeof x === "strig";

// good
typeof x === "string";
```

### vars-on-top

Require `var` declarations to be at the top of their scope. Severity: `error`.

```js
// bad
function fn() {
  doSomething();
  var x = 1;
}

// good
function fn() {
  var x = 1;
  doSomething();
}
```

### yoda

Disallow Yoda conditions. Severity: `error`.

```js
// bad
if ("red" === color) {
}

// good
if (color === "red") {
}
```

## TypeScript Rules

### @typescript-eslint/adjacent-overload-signatures

Require overload signatures to be consecutive. Severity: `error`.

```ts
// bad
declare function foo(x: string): void;
declare function bar(): void;
declare function foo(x: number): void;

// good
declare function foo(x: string): void;
declare function foo(x: number): void;
declare function bar(): void;
```

### @typescript-eslint/array-type

Enforce using generic `Array<T>` syntax over `T[]`. Severity: `error`.

```ts
// bad
const items: string[] = [];

// good
const items: Array<string> = [];
```

### @typescript-eslint/await-thenable

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/await-thenable.html). Severity: `error`.

### @typescript-eslint/ban-ts-comment

Disallow `@ts-ignore`, `@ts-nocheck`, and `@ts-check` comments. Severity: `error`.

```ts
// bad
// @ts-ignore
const x: number = "hello";

// good
const x: number = Number("hello");
```

### @typescript-eslint/ban-tslint-comment

Disallow `// tslint:<rule>` comments. Severity: `error`.

```ts
// bad
// tslint:disable-next-line

// good
// eslint-disable-next-line
```

### @typescript-eslint/ban-types

Disallow certain types like `Object`, `String`, `Number`, `Boolean`. Severity: `error`.

```ts
// bad
const fn = (x: Object) => {};

// good
const fn = (x: Record<string, unknown>) => {};
```

### @typescript-eslint/class-literal-property-style

Enforce using readonly fields over getters that return literals. Severity: `error`.

```ts
// bad
class Foo {
  get name() {
    return "foo";
  }
}

// good
class Foo {
  readonly name = "foo";
}
```

### @typescript-eslint/consistent-generic-constructors

Enforce specifying type parameters on the constructor call, not the variable type. Severity: `error`.

```ts
// bad
const map: Map<string, number> = new Map();

// good
const map = new Map<string, number>();
```

### @typescript-eslint/consistent-indexed-object-style

Enforce using `Record<K, V>` over index signatures. Severity: `error`.

```ts
// bad
type Foo = { [key: string]: number };

// good
type Foo = Record<string, number>;
```

### @typescript-eslint/consistent-return

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-return.html). Severity: `error`.

### @typescript-eslint/consistent-type-assertions

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-assertions.html). Severity: `error`.

### @typescript-eslint/consistent-type-definitions

Enforce using `type` over `interface`. Severity: `error`.

```ts
// bad
interface User {
  name: string;
}

// good
type User = {
  name: string;
};
```

### @typescript-eslint/consistent-type-exports

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-exports.html). Severity: `error`.

### @typescript-eslint/consistent-type-imports

Enforce consistent usage of type imports. Severity: `error`.

```ts
// bad
import { User } from "./types";

// good
import type { User } from "./types";
```

### @typescript-eslint/dot-notation

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/dot-notation.html). Severity: `error`.

### @typescript-eslint/method-signature-style

Enforce using property-style method signatures. Severity: `error`.

```ts
// bad
type Foo = {
  bar(x: number): void;
};

// good
type Foo = {
  bar: (x: number) => void;
};
```

### @typescript-eslint/no-array-delete

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-array-delete.html). Severity: `error`.

### @typescript-eslint/no-base-to-string

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-base-to-string.html). Severity: `error`.

### @typescript-eslint/no-confusing-non-null-assertion

Disallow non-null assertions in confusing positions. Severity: `error`.

```ts
// bad
const x = foo!.bar;

// good
const x = foo?.bar;
```

### @typescript-eslint/no-confusing-void-expression

Require expressions of type `void` to appear in statement position. Severity: `error`.

```ts
// bad
const x = alert("hi");

// good
alert("hi");
```

### @typescript-eslint/no-deprecated

Disallow usage of deprecated APIs. Severity: `error`.

```ts
// bad
/** @deprecated Use newFn instead */
declare function oldFn(): void;
oldFn();

// good
newFn();
```

### @typescript-eslint/no-duplicate-enum-values

Disallow duplicate enum member values. Severity: `error`.

```ts
// bad
enum E {
  A = 1,
  B = 1,
}

// good
enum E {
  A = 1,
  B = 2,
}
```

### @typescript-eslint/no-duplicate-type-constituents

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-duplicate-type-constituents.html). Severity: `error`.

### @typescript-eslint/no-dynamic-delete

Disallow using the `delete` operator on computed key expressions. Severity: `error`.

```ts
// bad
delete obj[key];

// good
Reflect.deleteProperty(obj, key);
```

### @typescript-eslint/no-empty-interface

Disallow empty interfaces. Severity: `error`.

```ts
// bad
interface Empty {}

// good
type Empty = Record<string, never>;
```

### @typescript-eslint/no-empty-object-type

Disallow `{}` as a type. Severity: `error`.

```ts
// bad
type Foo = {};

// good
type Foo = Record<string, unknown>;
```

### @typescript-eslint/no-explicit-any

Disallow the `any` type. Severity: `error`.

```ts
// bad
const x: any = {};

// good
const x: unknown = {};
```

### @typescript-eslint/no-extra-non-null-assertion

Disallow extra non-null assertions. Severity: `error`.

```ts
// bad
const x = foo!!.bar;

// good
const x = foo!.bar;
```

### @typescript-eslint/no-extraneous-class

Disallow classes with only static members. Severity: `error`.

```ts
// bad
class Utils {
  static format() {}
}

// good
export const format = () => {};
```

### @typescript-eslint/no-floating-promises

Require Promise-like statements to be handled. Severity: `error`.

```ts
// bad
fetchData();

// good
await fetchData();
```

### @typescript-eslint/no-for-in-array

Disallow iterating over arrays with `for...in`. Severity: `error`.

```ts
// bad
for (const i in arr) {
}

// good
for (const item of arr) {
}
```

### @typescript-eslint/no-generated-empty-object-type

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-generated-empty-object-type.html). Severity: `error`.

### @typescript-eslint/no-implied-eval

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-implied-eval.html). Severity: `error`.

### @typescript-eslint/no-import-type-side-effects

Enforce that type-only imports have inline `type` qualifiers. Severity: `error`.

```ts
// bad
import type { A, B } from "mod";

// good
import { type A, type B } from "mod";
```

### @typescript-eslint/no-invalid-void-type

Disallow `void` outside of return types and generic type arguments. Severity: `error`.

```ts
// bad
const log = (message: void) => {};

// good
const log = (message: string): void => {};
```

### @typescript-eslint/no-meaningless-void-operator

Disallow the `void` operator except where it is useful. Severity: `error`.

```ts
// bad
void someValue;

// good
void someAsyncOperation();
```

### @typescript-eslint/no-misused-new

Enforce valid definitions of `new` and `constructor`. Severity: `error`.

```ts
// bad
interface Foo {
  new (): Foo;
}

// good
class Foo {
  constructor() {}
}
```

### @typescript-eslint/no-misused-promises

Disallow Promises in places not designed to handle them. Severity: `error`.

```ts
// bad
if (fetchData()) {
}

// good
if (await fetchData()) {
}
```

### @typescript-eslint/no-misused-spread

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-misused-spread.html). Severity: `error`.

### @typescript-eslint/no-mixed-enums

Disallow enums from mixing string and number members. Severity: `error`.

```ts
// bad
enum E {
  A = 0,
  B = "b",
}

// good
enum E {
  A = "a",
  B = "b",
}
```

### @typescript-eslint/no-namespace

Disallow TypeScript namespaces. Severity: `error`.

```ts
// bad
namespace Foo {
  export const x = 1;
}

// good
export const x = 1;
```

### @typescript-eslint/no-non-null-asserted-nullish-coalescing

Disallow non-null assertions with nullish coalescing. Severity: `error`.

```ts
// bad
const x = foo! ?? bar;

// good
const x = foo ?? bar;
```

### @typescript-eslint/no-non-null-asserted-optional-chain

Disallow non-null assertions after optional chaining. Severity: `error`.

```ts
// bad
const x = foo?.bar!;

// good
const x = foo?.bar;
```

### @typescript-eslint/no-non-null-assertion

Disallow non-null assertions using `!`. Severity: `error`.

```ts
// bad
const x = value!;

// good
const x = value ?? fallback;
```

### @typescript-eslint/no-redundant-type-constituents

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-redundant-type-constituents.html). Severity: `error`.

### @typescript-eslint/no-require-imports

Disallow `require()` calls. Severity: `error`.

```ts
// bad
const fs = require("fs");

// good
import fs from "fs";
```

### @typescript-eslint/no-this-alias

Disallow aliasing `this`. Severity: `error`.

```ts
// bad
const self = this;

// good
const fn = () => this.value;
```

### @typescript-eslint/no-unnecessary-boolean-literal-compare

Disallow unnecessary equality comparison against boolean literals. Severity: `error`.

```ts
// bad
if (isReady === true) {
}

// good
if (isReady) {
}
```

### @typescript-eslint/no-unnecessary-condition

Disallow conditions, optional chains, and `??` fallbacks on values whose type already rules the case out. Off in test and e2e files. Severity: `warn`. Defensive checks the types rule out (`user?.name ?? "anonymous"` on a required field) hide a wrong type instead of fixing it. Warn, not error: 721 existing sites, and a flag flipped inside a callback (`cancelled`) reads as constant to the checker. Nursery-classified, so enabled by name.

```ts
// bad
const label = (user: { name: string }) => user?.name ?? "anonymous";

// good
const label = (user: { name?: string }) => user.name ?? "anonymous";
```

### @typescript-eslint/no-unnecessary-parameter-property-assignment

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unnecessary-parameter-property-assignment.html). Severity: `error`.

### @typescript-eslint/no-unnecessary-qualifier

Disallow unnecessary namespace qualifiers. Severity: `error`.

```ts
// bad
namespace Foo {
  export type Bar = string;
  const x: Foo.Bar = "hi";
}

// good
namespace Foo {
  export type Bar = string;
  const x: Bar = "hi";
}
```

### @typescript-eslint/no-unnecessary-template-expression

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unnecessary-template-expression.html). Severity: `error`.

### @typescript-eslint/no-unnecessary-type-arguments

Disallow type arguments that are equal to the default. Severity: `error`.

```ts
// bad
const p = new Promise<unknown>((resolve) => resolve());

// good
const p = new Promise((resolve) => resolve());
```

### @typescript-eslint/no-unnecessary-type-assertion

Disallow type assertions that do not change the type. Severity: `error`.

```ts
// bad
const x = "hello" as string;

// good
const x = "hello";
```

### @typescript-eslint/no-unnecessary-type-constraint

Disallow unnecessary constraints on generic types. Severity: `error`.

```ts
// bad
type Foo<T extends unknown> = T;

// good
type Foo<T> = T;
```

### @typescript-eslint/no-unnecessary-type-conversion

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unnecessary-type-conversion.html). Severity: `error`.

### @typescript-eslint/no-unnecessary-type-parameters

Disallow type parameters that are only used once. Severity: `error`.

```ts
// bad
function fn<T>(x: T): void {}

// good
function fn(x: unknown): void {}
```

### @typescript-eslint/no-unsafe-argument

Disallow calling a function with a value of type `any`. Severity: `error`.

```ts
// bad
const x: any = {};
fn(x);

// good
const x: unknown = {};
fn(x as ExpectedType);
```

### @typescript-eslint/no-unsafe-assignment

Disallow assigning a value with type `any`. Severity: `error`.

```ts
// bad
const x: string = someAny;

// good
const x: string = someAny as string;
```

### @typescript-eslint/no-unsafe-call

Disallow calling a value with type `any`. Severity: `error`.

```ts
// bad
const x: any = () => {};
x();

// good
const x: () => void = () => {};
x();
```

### @typescript-eslint/no-unsafe-declaration-merging

Disallow unsafe declaration merging. Severity: `error`.

```ts
// bad
interface Foo {}
class Foo {}

// good
class Foo {}
```

### @typescript-eslint/no-unsafe-enum-assignment

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-enum-assignment.html). Severity: `error`.

### @typescript-eslint/no-unsafe-enum-comparison

Disallow comparing an enum value with a non-enum value. Severity: `error`.

```ts
// bad
enum Status {
  Active,
}
if (status === 0) {
}

// good
enum Status {
  Active,
}
if (status === Status.Active) {
}
```

### @typescript-eslint/no-unsafe-function-type

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-function-type.html). Severity: `error`.

### @typescript-eslint/no-unsafe-member-access

Disallow member access on a value with type `any`. Severity: `error`.

```ts
// bad
const x: any = {};
x.foo;

// good
const x: Record<string, unknown> = {};
x.foo;
```

### @typescript-eslint/no-unsafe-return

Disallow returning a value with type `any`. Severity: `error`.

```ts
// bad
function fn(): string {
  return anyValue;
}

// good
function fn(): string {
  return String(anyValue);
}
```

### @typescript-eslint/no-unsafe-type-assertion

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-type-assertion.html). Severity: `error`.

### @typescript-eslint/no-unsafe-unary-minus

Disallow unary minus on non-numeric types. Severity: `error`.

```ts
// bad
const x: any = "5";
const y = -x;

// good
const x = 5;
const y = -x;
```

### @typescript-eslint/no-useless-default-assignment

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-useless-default-assignment.html). Severity: `error`.

### @typescript-eslint/no-useless-empty-export

Disallow empty exports that do not change anything in a module file. Severity: `error`.

```ts
// bad
export const x = 1;
export {};

// good
export const x = 1;
```

### @typescript-eslint/no-var-requires

Disallow `require` statements except in import statements. Severity: `error`.

```ts
// bad
const fs = require("fs");

// good
import fs from "fs";
```

### @typescript-eslint/no-wrapper-object-types

Disallow `String`, `Number`, `Boolean` as types. Severity: `error`.

```ts
// bad
const fn = (x: String) => {};

// good
const fn = (x: string) => {};
```

### @typescript-eslint/only-throw-error

Require throwing `Error` objects only (TypeScript version). Severity: `error`.

```ts
// bad
throw "error";

// good
throw new Error("error");
```

### @typescript-eslint/prefer-as-const

Enforce the use of `as const` over literal types. Severity: `error`.

```ts
// bad
const x: "hello" = "hello";

// good
const x = "hello" as const;
```

### @typescript-eslint/prefer-enum-initializers

Require initializers for each enum member. Severity: `error`.

```ts
// bad
enum Status {
  Active,
  Inactive,
}

// good
enum Status {
  Active = 0,
  Inactive = 1,
}
```

### @typescript-eslint/prefer-find

Enforce using `Array.find` over `Array.filter` + index access. Severity: `error`.

```ts
// bad
const item = items.filter((i) => i.id === 1)[0];

// good
const item = items.find((i) => i.id === 1);
```

### @typescript-eslint/prefer-for-of

Enforce using `for...of` loops over standard `for` loops when the index is unused. Severity: `error`.

```ts
// bad
for (let i = 0; i < arr.length; i++) {
  console.log(arr[i]);
}

// good
for (const item of arr) {
  console.log(item);
}
```

### @typescript-eslint/prefer-function-type

Enforce using function types instead of interfaces with call signatures. Severity: `error`.

```ts
// bad
interface Fn {
  (): void;
}

// good
type Fn = () => void;
```

### @typescript-eslint/prefer-includes

Enforce using `includes()` over `indexOf() !== -1`. Severity: `error`.

```ts
// bad
if (arr.indexOf(item) !== -1) {
}

// good
if (arr.includes(item)) {
}
```

### @typescript-eslint/prefer-literal-enum-member

Enforce that enum members are literal values. Severity: `error`.

```ts
// bad
enum E {
  A = computed(),
}

// good
enum E {
  A = "a",
}
```

### @typescript-eslint/prefer-namespace-keyword

Enforce using `namespace` keyword over `module` keyword. Severity: `error`.

```ts
// bad
module Foo {}

// good
namespace Foo {}
```

### @typescript-eslint/prefer-nullish-coalescing

Enforce using `??` instead of `||` for nullable values. Severity: `error`.

```ts
// bad
const x = value || "default";

// good
const x = value ?? "default";
```

### @typescript-eslint/prefer-optional-chain

Enforce using optional chaining over nested conditions. Severity: `error`.

```ts
// bad
const x = foo && foo.bar && foo.bar.baz;

// good
const x = foo?.bar?.baz;
```

### @typescript-eslint/prefer-promise-reject-errors

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/prefer-promise-reject-errors.html). Severity: `error`.

### @typescript-eslint/prefer-readonly

Enforce that class members not modified after construction are marked `readonly`. Severity: `error`.

```ts
// bad
class Foo {
  private x = 1;
}

// good
class Foo {
  private readonly x = 1;
}
```

### @typescript-eslint/prefer-reduce-type-parameter

Enforce using type parameter over casting in `Array.reduce`. Severity: `error`.

```ts
// bad
const sum = arr.reduce((a, b) => a + b, 0 as number);

// good
const sum = arr.reduce<number>((a, b) => a + b, 0);
```

### @typescript-eslint/prefer-regexp-exec

Enforce using `RegExp.exec()` over `String.match()` when no global flag. Severity: `error`.

```ts
// bad
"hello".match(/ell/);

// good
/ell/.exec("hello");
```

### @typescript-eslint/prefer-return-this-type

Enforce that `this` is used as the return type when a class method returns `this`. Severity: `error`.

```ts
// bad
class Builder {
  set(): Builder {
    return this;
  }
}

// good
class Builder {
  set(): this {
    return this;
  }
}
```

### @typescript-eslint/prefer-string-starts-ends-with

Enforce using `startsWith()` and `endsWith()` over equivalent string methods. Severity: `error`.

```ts
// bad
if (str.indexOf("abc") === 0) {
}

// good
if (str.startsWith("abc")) {
}
```

### @typescript-eslint/prefer-ts-expect-error

Enforce using `@ts-expect-error` over `@ts-ignore`. Severity: `error`.

```ts
// bad
// @ts-ignore
const x: number = "hello";

// good
// @ts-expect-error -- testing invalid input
const x: number = "hello";
```

### @typescript-eslint/promise-function-async

Require functions that return Promises to be marked `async`. Severity: `error`.

```ts
// bad
function fn(): Promise<void> {
  return doWork();
}

// good
async function fn(): Promise<void> {
  return doWork();
}
```

### @typescript-eslint/related-getter-setter-pairs

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/related-getter-setter-pairs.html). Severity: `error`.

### @typescript-eslint/require-array-sort-compare

Require a compare function for `Array.sort()`. Severity: `error`.

```ts
// bad
items.sort();

// good
items.sort((a, b) => a - b);
```

### @typescript-eslint/require-await

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/require-await.html). Severity: `error`.

### @typescript-eslint/restrict-plus-operands

Require both operands of `+` to be the same type. Severity: `error`.

```ts
// bad
const x = "count: " + 5;

// good
const x = `count: ${5}`;
```

### @typescript-eslint/restrict-template-expressions

Enforce template literal expressions to be of string type. Severity: `error`.

```ts
// bad
const msg = `value: ${obj}`;

// good
const msg = `value: ${String(obj)}`;
```

### @typescript-eslint/return-await

Enforce returning awaited values in specific contexts. Severity: `error`.

```ts
// bad
async function fn() {
  return promise;
}

// good
async function fn() {
  return await promise;
}
```

### @typescript-eslint/strict-boolean-expressions

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/strict-boolean-expressions.html). Severity: `error`.

### @typescript-eslint/strict-void-return

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/typescript/strict-void-return.html). Severity: `error`.

### @typescript-eslint/switch-exhaustiveness-check

Require switch statements over unions to be exhaustive. Severity: `error`.

```ts
// bad
type T = "a" | "b";
switch (x as T) {
  case "a":
    break;
}

// good
type T = "a" | "b";
switch (x as T) {
  case "a":
    break;
  case "b":
    break;
}
```

### @typescript-eslint/triple-slash-reference

Disallow triple-slash reference directives. Severity: `error`.

```ts
// bad
/// <reference path="foo" />

// good
import foo from "foo";
```

### @typescript-eslint/unified-signatures

Enforce unified signatures for overloads that could be unified. Severity: `error`.

```ts
// bad
function fn(x: string): void;
function fn(x: number): void;

// good
function fn(x: string | number): void;
```

### @typescript-eslint/use-unknown-in-catch-callback-variable

Require `unknown` for the error parameter of Promise `.catch()` and `.then()` rejection callbacks. Severity: `error`.

```ts
// bad
promise.catch((err: Error) => log(err.message));

// good
promise.catch((err: unknown) => {
  if (err instanceof Error) log(err.message);
});
```

## React Rules

### react/button-has-type

Require explicit `type` attribute on `<button>` elements. Severity: `error`.

```tsx
// bad
<button>Click</button>

// good
<button type="button">Click</button>
```

### react/checked-requires-onchange-or-readonly

Require `onChange` or `readOnly` when `checked` is used. Severity: `error`.

```tsx
// bad
<input type="checkbox" checked={true} />

// good
<input type="checkbox" checked={true} onChange={handleChange} />
```

### react/display-name

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/display-name.html). Severity: `error`.

### react/exhaustive-deps

Verify the list of dependencies for Hooks like `useEffect` and `useCallback`. Severity: `error`.

```tsx
// bad
useEffect(() => {
  fetchData(id);
}, []);

// good
useEffect(() => {
  fetchData(id);
}, [id]);
```

### react/forward-ref-uses-ref

Require `forwardRef` components to use the `ref` parameter. Severity: `error`.

```tsx
// bad
const Comp = forwardRef((props, ref) => <div />);

// good
const Comp = forwardRef((props, ref) => <div ref={ref} />);
```

### react/function-component-definition

Enforce arrow-function components for both named and unnamed components. Severity: `error`.

```tsx
// bad
function Card() {
  return <div />;
}

// good
const Card = () => <div />;
```

### react/iframe-missing-sandbox

Require `sandbox` attribute on `<iframe>` elements. Severity: `error`.

```tsx
// bad
<iframe src="https://example.com" />

// good
<iframe src="https://example.com" sandbox="allow-scripts" />
```

### react/jsx-boolean-value

Enforce boolean attributes notation in JSX. Severity: `error`.

```tsx
// bad
<Component disabled={true} />

// good
<Component disabled />
```

### react/jsx-curly-brace-presence

Enforce curly braces or disallow unnecessary curly braces in JSX. Severity: `error`.

```tsx
// bad
<Component name={'hello'} />

// good
<Component name="hello" />
```

### react/jsx-fragments

Enforce shorthand Fragment syntax. Severity: `error`.

```tsx
// bad
<React.Fragment><Child /></React.Fragment>

// good
<><Child /></>
```

### react/jsx-handler-names

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/jsx-handler-names.html). Severity: `error`.

### react/jsx-key

Require `key` props on elements in iterators. Severity: `error`.

```tsx
// bad
items.map((item) => <li>{item}</li>);

// good
items.map((item) => <li key={item.id}>{item.name}</li>);
```

### react/jsx-no-comment-textnodes

Disallow comments as text nodes in JSX. Severity: `error`.

```tsx
// bad
<div>// comment</div>

// good
<div>{/* comment */}</div>
```

### react/jsx-no-duplicate-props

Disallow duplicate props in JSX. Severity: `error`.

```tsx
// bad
<Component name="a" name="b" />

// good
<Component name="a" title="b" />
```

### react/jsx-no-script-url

Disallow `javascript:` URLs in JSX. Severity: `error`.

```tsx
// bad
<a href="javascript:void(0)">Click</a>

// good
<a href="#" onClick={handleClick}>Click</a>
```

### react/jsx-no-target-blank

Require `rel="noreferrer"` with `target="_blank"`. Severity: `error`.

```tsx
// bad
<a href={url} target="_blank">Link</a>

// good
<a href={url} target="_blank" rel="noreferrer">Link</a>
```

### react/jsx-no-undef

Disallow undeclared variables in JSX. Severity: `error`.

```tsx
// bad
const App = () => <MissingComponent />;

// good
import { MyComponent } from "./my-component";
const App = () => <MyComponent />;
```

### react/jsx-no-useless-fragment

Disallow unnecessary fragments. Severity: `error`.

```tsx
// bad
<>{child}</>;

// good
{
  child;
}
```

### react/jsx-pascal-case

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/jsx-pascal-case.html). Severity: `error`.

### react/jsx-props-no-spread-multi

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/jsx-props-no-spread-multi.html). Severity: `error`.

### react/no-children-prop

Disallow passing children as props. Severity: `error`.

```tsx
// bad
<Component children={<Child />} />

// good
<Component><Child /></Component>
```

### react/no-clone-element

Disallow `cloneElement`, a legacy API that injects props a child cannot see in its own call site. Pass the data as a prop instead. Severity: `error`.

```tsx
// bad
const Disabled = ({ child }) => cloneElement(child, { disabled: true });

// good
const Field = ({ disabled }) => <input disabled={disabled} />;
```

### react/no-danger

Disallow `dangerouslySetInnerHTML`. Severity: `error`.

```tsx
// bad
<div dangerouslySetInnerHTML={{ __html: html }} />

// good
<div>{sanitizedContent}</div>
```

### react/no-danger-with-children

Disallow `dangerouslySetInnerHTML` alongside `children`. Severity: `error`.

```tsx
// bad
<div dangerouslySetInnerHTML={{ __html: 'hi' }}>Child</div>

// good
<div dangerouslySetInnerHTML={{ __html: 'hi' }} />
```

### react/no-did-mount-set-state

Disallow `setState` in `componentDidMount`. Severity: `error`.

```tsx
// bad
componentDidMount() { this.setState({ loaded: true }); }

// good
// Use useEffect with state initialization instead
```

### react/no-did-update-set-state

Disallow `setState` in `componentDidUpdate`. Severity: `error`.

```tsx
// bad
componentDidUpdate() { this.setState({ updated: true }); }

// good
// Derive state from props or use getDerivedStateFromProps
```

### react/no-direct-mutation-state

Disallow direct mutation of `this.state`. Severity: `error`.

```tsx
// bad
this.state.count = 1;

// good
this.setState({ count: 1 });
```

### react/no-find-dom-node

Disallow `ReactDOM.findDOMNode`. Severity: `error`.

```tsx
// bad
ReactDOM.findDOMNode(this);

// good
const ref = useRef<HTMLDivElement>(null);
```

### react/no-is-mounted

Disallow `isMounted`. Severity: `error`.

```tsx
// bad
if (this.isMounted()) {
  this.setState({});
}

// good
// Use an AbortController or cleanup in useEffect
```

### react/no-namespace

Disallow React namespace syntax (e.g., `<Foo:Bar />`). Severity: `error`.

```tsx
// bad
<Foo:Bar />

// good
<FooBar />
```

### react/no-object-type-as-default-prop

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/no-object-type-as-default-prop.html). Severity: `error`.

### react/no-redundant-should-component-update

Disallow `shouldComponentUpdate` when extending `PureComponent`. Severity: `error`.

```tsx
// bad
class Foo extends PureComponent {
  shouldComponentUpdate() {
    return true;
  }
}

// good
class Foo extends PureComponent {}
```

### react/no-render-return-value

Disallow using the return value of `ReactDOM.render`. Severity: `error`.

```tsx
// bad
const app = ReactDOM.render(<App />, el);

// good
ReactDOM.render(<App />, el);
```

### react/no-set-state

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/no-set-state.html). Severity: `error`.

### react/no-string-refs

Disallow string refs. Severity: `error`.

```tsx
// bad
<div ref="myDiv" />

// good
<div ref={myRef} />
```

### react/no-this-in-sfc

Disallow `this` in stateless function components. Severity: `error`.

```tsx
// bad
const Comp = () => <div>{this.props.name}</div>;

// good
const Comp = ({ name }: Props) => <div>{name}</div>;
```

### react/no-unescaped-entities

Disallow unescaped HTML entities in JSX. Severity: `error`.

```tsx
// bad
<div>Don't use "quotes"</div>

// good
<div>Don&apos;t use &quot;quotes&quot;</div>
```

### react/no-unknown-property

Disallow unknown DOM properties. Severity: `error`.

```tsx
// bad
<div class="foo" />

// good
<div className="foo" />
```

### react/no-unsafe

Disallow usage of unsafe lifecycle methods. Severity: `error`.

```tsx
// bad
UNSAFE_componentWillMount() {}

// good
componentDidMount() {}
```

### react/no-unstable-nested-components

Disallow creating unstable components inside components. Severity: `error`.

```tsx
// bad
const Parent = () => {
  const Child = () => <div />;
  return <Child />;
};

// good
const Child = () => <div />;
const Parent = () => <Child />;
```

### react/no-will-update-set-state

Disallow `setState` in `componentWillUpdate`. Severity: `error`.

```tsx
// bad
componentWillUpdate() { this.setState({}); }

// good
// Use getDerivedStateFromProps or componentDidUpdate
```

### react/prefer-es6-class

Enforce ES6 class syntax for React components. Severity: `error`.

```tsx
// bad
const Comp = createReactClass({ render() {} });

// good
class Comp extends Component {
  render() {}
}
```

### react/require-render-return

Require `render` method to return a value. Severity: `error`.

```tsx
// bad
class Foo extends Component {
  render() {
    <div />;
  }
}

// good
class Foo extends Component {
  render() {
    return <div />;
  }
}
```

### react/rules-of-hooks

Enforce Rules of Hooks. Severity: `error`.

```tsx
// bad
if (condition) {
  useState(0);
}

// good
const [count, setCount] = useState(0);
```

### react/self-closing-comp

Require self-closing tags when children are not needed. Severity: `error`.

```tsx
// bad
<Component></Component>

// good
<Component />
```

### react/state-in-constructor

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/react/state-in-constructor.html). Severity: `error`.

### react/style-prop-object

Enforce that the `style` prop value is an object. Severity: `error`.

```tsx
// bad
<div style="color: red" />

// good
<div style={{ color: 'red' }} />
```

### react/void-dom-elements-no-children

Disallow children on void DOM elements. Severity: `error`.

```tsx
// bad
<br>children</br>

// good
<br />
```

## React Compiler Rules

oxlint's native port of the React Compiler validation passes (oxlint 1.79+). These replace the `eslint-plugin-react-hooks` JS plugin: same passes, no JS bridge, and one less peer dependency to install.

Severities follow React's own presets. Five rules that oxlint files under enabled categories are turned off here because React ships them off and each misfires on non-React code: `react/capitalized-calls` flags schema factories, `react/hooks` flags agent DSLs whose functions are named `use*`, `react/exhaustive-effect-dependencies` duplicates `react-hooks/exhaustive-deps`, plus `react/memo-dependencies` and `react/no-deriving-state-in-effects`. The whole family is also off in test and e2e files, where throwaway probe components legitimately capture render state into outer variables.

`config` and `gating` have no native port (oxlint uses fixed compiler options), and `component-hook-factories` was not ported.

### react/error-boundaries

Enforce the error boundary invariants the compiler relies on. Severity: `error`.

### react/globals

Disallow reassigning variables declared outside a component or hook during render. Severity: `error`.

```tsx
// bad
let cached = null;
const Row = ({ item }) => {
  cached = item;
  return <li>{item.name}</li>;
};

// good
const Row = ({ item }) => <li>{item.name}</li>;
```

### react/immutability

Disallow mutating props or state; the compiler assumes both are immutable. Severity: `error`.

```tsx
// bad
const List = ({ items }) => {
  items.sort();
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id}>{i.name}</li>
      ))}
    </ul>
  );
};

// good
const List = ({ items }) => {
  const sorted = items.toSorted();
  return (
    <ul>
      {sorted.map((i) => (
        <li key={i.id}>{i.name}</li>
      ))}
    </ul>
  );
};
```

### react/incompatible-library

Flag libraries the compiler cannot safely optimize around. Severity: `error`.

### react/preserve-manual-memoization

Keep hand-written `useMemo` and `useCallback` intact; the compiler preserves that intent. Severity: `error`.

### react/purity

Require render to be pure: no side effects, no I/O, no randomness. Severity: `error`.

```tsx
// bad
const Stamp = () => <time>{Date.now()}</time>;

// good
const Stamp = ({ now }: { now: number }) => <time>{now}</time>;
```

### react/refs

Disallow reading or writing a ref during render. Severity: `error`.

```tsx
// bad
const show = isLoading && elapsed === epochRef.current;

// good
useEffect(() => {
  setShow(isLoading && elapsed === epochRef.current);
}, [isLoading, elapsed]);
```

### react/rule-suppression

Flag disabled React rules inside a component. Severity: `warn`. Disabling a React rule inside a component makes the compiler skip that component entirely, silently. Warn, not error: the opt-out can be right, but it should be visible. Restriction-classified, so enabled by name.

```tsx
// bad
const Search = ({ query }) => {
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- track only the first query
  useEffect(() => track(query), []);
};

// good
const Search = ({ query }) => {
  useEffect(() => track(query), [query]);
};
```

### react/set-state-in-effect

Disallow calling setState synchronously in an effect body; it causes cascading renders. Severity: `error`.

```tsx
// bad
useEffect(() => {
  setCount(Number(id));
}, [id]);

// good
const count = Number(id);
```

### react/set-state-in-render

Disallow setting state during render. Severity: `error`.

### react/static-components

Prefer static component definitions over components created dynamically at render time. Severity: `error`.

```tsx
// bad
const Page = () => {
  const Row = ({ item }) => <li>{item.name}</li>;
  return <Row item={item} />;
};

// good
const Row = ({ item }) => <li>{item.name}</li>;
const Page = () => <Row item={item} />;
```

### react/unsupported-syntax

Flag syntax the compiler cannot analyze, such as decorators. In oxlint's `restriction` category, so it is enabled by name. Severity: `error`.

### react/use-memo

Enforce the `useMemo` shape the compiler expects. Severity: `error`.

```tsx
// bad
const value = useMemo(() => expensive(a, b), [a]);

// good
const value = useMemo(() => expensive(a, b), [a, b]);
```

### react/void-use-memo

Disallow a `useMemo` callback that returns nothing. Severity: `error`.

```tsx
// bad
useMemo(() => {
  track(id);
}, [id]);

// good
useEffect(() => {
  track(id);
}, [id]);
```

## Unicorn Rules

### unicorn/catch-error-name

Enforce a specific parameter name in catch clauses. Severity: `error`.

```js
// bad
try {
} catch (e) {}

// good
try {
} catch (error) {}
```

### unicorn/consistent-assert

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/consistent-assert.html). Severity: `error`.

### unicorn/consistent-date-clone

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/consistent-date-clone.html). Severity: `error`.

### unicorn/consistent-empty-array-spread

Disallow spreading empty arrays. Severity: `error`.

```js
// bad
const arr = [...[], 1, 2];

// good
const arr = [1, 2];
```

### unicorn/consistent-existence-index-check

Enforce consistent style for checking element existence with `indexOf`. Severity: `error`.

```js
// bad
if (arr.indexOf(item) >= 0) {
}

// good
if (arr.includes(item)) {
}
```

### unicorn/consistent-function-scoping

Move functions to the highest possible scope. Severity: `error`.

```js
// bad
function outer() {
  function inner(x) {
    return x * 2;
  }
  return inner(5);
}

// good
function inner(x) {
  return x * 2;
}
function outer() {
  return inner(5);
}
```

### unicorn/consistent-template-literal-escape

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/consistent-template-literal-escape.html). Severity: `error`.

### unicorn/empty-brace-spaces

Enforce no spaces in empty braces. Severity: `error`.

```js
// bad
const obj = {};

// good
const obj = {};
```

### unicorn/error-message

Require `Error` messages. Severity: `error`.

```js
// bad
throw new Error();

// good
throw new Error("Something went wrong");
```

### unicorn/explicit-timer-delay

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/explicit-timer-delay.html). Severity: `error`.

### unicorn/filename-case

Enforce kebab-case filenames. Severity: `error`.

```js
// bad
// MyComponent.js

// good
// my-component.js
```

### unicorn/max-nested-calls

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/max-nested-calls.html). Severity: `error`.

### unicorn/new-for-builtins

Require `new` for builtins that need it, forbid for those that do not. Severity: `error`.

```js
// bad
const err = Error("fail");
const sym = new Symbol("x");

// good
const err = new Error("fail");
const sym = Symbol("x");
```

### unicorn/no-abusive-eslint-disable

Disallow `eslint-disable` without specifying rules. Severity: `error`.

```js
// bad
/* eslint-disable */

// good
/* eslint-disable no-console */
```

### unicorn/no-accessor-recursion

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-accessor-recursion.html). Severity: `error`.

### unicorn/no-array-fill-with-reference-type

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-array-fill-with-reference-type.html). Severity: `error`.

### unicorn/no-array-method-this-argument

Disallow using the `thisArg` argument in array methods. Severity: `error`.

```js
// bad
arr.map(fn, thisArg);

// good
arr.map((x) => fn.call(thisArg, x));
```

### unicorn/no-array-reverse

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-array-reverse.html). Severity: `error`.

### unicorn/no-array-sort

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-array-sort.html). Severity: `error`.

### unicorn/no-await-expression-member

Disallow member access on await expressions. Severity: `error`.

```js
// bad
const length = (await fetch(url)).length;

// good
const response = await fetch(url);
const length = response.length;
```

### unicorn/no-await-in-promise-methods

Disallow using `await` in `Promise.all`/`Promise.race` array items. Severity: `error`.

```js
// bad
await Promise.all([await fetch(a), await fetch(b)]);

// good
await Promise.all([fetch(a), fetch(b)]);
```

### unicorn/no-confusing-array-with

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-confusing-array-with.html). Severity: `error`.

### unicorn/no-console-spaces

Disallow leading/trailing spaces inside `console.log` parameters. Severity: `error`.

```js
// bad
console.log(" hello ");

// good
console.log("hello");
```

### unicorn/no-document-cookie

Disallow `document.cookie` direct access. Severity: `error`.

```js
// bad
document.cookie = "key=value";

// good
// Use a cookie library instead
```

### unicorn/no-empty-file

Disallow empty files. Severity: `error`.

```js
// bad
// empty file

// good
export const EMPTY = "";
```

### unicorn/no-hex-escape

Enforce using Unicode escapes instead of hexadecimal escapes. Severity: `error`.

```js
// bad
const str = "\x1B";

// good
const str = "\u001B";
```

### unicorn/no-immediate-mutation

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-immediate-mutation.html). Severity: `error`.

### unicorn/no-instanceof-array

Require `Array.isArray()` instead of `instanceof Array`. Severity: `error`.

```js
// bad
if (x instanceof Array) {
}

// good
if (Array.isArray(x)) {
}
```

### unicorn/no-instanceof-builtins

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-instanceof-builtins.html). Severity: `error`.

### unicorn/no-invalid-fetch-options

Disallow invalid options in `fetch()`. Severity: `error`.

```js
// bad
fetch(url, { timeout: 5000 });

// good
fetch(url, { signal: AbortSignal.timeout(5000) });
```

### unicorn/no-invalid-remove-event-listener

Prevent invalid `removeEventListener` calls. Severity: `error`.

```js
// bad
el.removeEventListener("click", () => {});

// good
const handler = () => {};
el.addEventListener("click", handler);
el.removeEventListener("click", handler);
```

### unicorn/no-length-as-slice-end

Disallow using `.length` as the end argument in `slice()`. Severity: `error`.

```js
// bad
const sub = arr.slice(1, arr.length);

// good
const sub = arr.slice(1);
```

### unicorn/no-lonely-if

Disallow `if` as the only statement in `else`. Severity: `error`.

```js
// bad
if (a) {
} else {
  if (b) {
  }
}

// good
if (a) {
} else if (b) {
}
```

### unicorn/no-magic-array-flat-depth

Disallow magic numbers as `flat()` depth argument. Severity: `error`.

```js
// bad
arr.flat(3);

// good
arr.flat(Infinity);
```

### unicorn/no-negated-condition

Simplify negated conditions. Severity: `error`.

```js
// bad
if (!x) {
  a();
} else {
  b();
}

// good
if (x) {
  b();
} else {
  a();
}
```

### unicorn/no-negation-in-equality-check

Disallow negation in equality checks. Severity: `error`.

```js
// bad
if (!x === y) {
}

// good
if (x !== y) {
}
```

### unicorn/no-new-array

Disallow `new Array()`. Severity: `error`.

```js
// bad
const arr = new Array(10);

// good
const arr = Array.from({ length: 10 });
```

### unicorn/no-new-buffer

Disallow `new Buffer()`. Severity: `error`.

```js
// bad
const buf = new Buffer("abc");

// good
const buf = Buffer.from("abc");
```

### unicorn/no-object-as-default-parameter

Disallow objects as default parameter values. Severity: `error`.

```js
// bad
function fn(opts = { x: 1 }) {}

// good
function fn({ x = 1 } = {}) {}
```

### unicorn/no-process-exit

Disallow `process.exit()`. Severity: `error`.

```js
// bad
process.exit(1);

// good
throw new Error("Fatal error");
```

### unicorn/no-single-promise-in-promise-methods

Disallow passing a single-element array to `Promise.all`. Severity: `error`.

```js
// bad
await Promise.all([fetchData()]);

// good
await fetchData();
```

### unicorn/no-static-only-class

Disallow classes with only static members. Severity: `error`.

```js
// bad
class Utils {
  static format() {}
}

// good
const format = () => {};
```

### unicorn/no-thenable

Disallow `then` property on objects. Severity: `error`.

```js
// bad
const obj = { then() {} };

// good
const obj = { resolve() {} };
```

### unicorn/no-this-assignment

Disallow assigning `this` to a variable. Severity: `error`.

```js
// bad
const self = this;

// good
const fn = () => this.value;
```

### unicorn/no-typeof-undefined

Prefer direct comparison over `typeof x === 'undefined'`. Severity: `error`.

```js
// bad
if (typeof x === "undefined") {
}

// good
if (x === undefined) {
}
```

### unicorn/no-unnecessary-array-flat-depth

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-unnecessary-array-flat-depth.html). Severity: `error`.

### unicorn/no-unnecessary-array-splice-count

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-unnecessary-array-splice-count.html). Severity: `error`.

### unicorn/no-unnecessary-await

Disallow awaiting non-promise values. Severity: `error`.

```js
// bad
const x = await "hello";

// good
const x = "hello";
```

### unicorn/no-unnecessary-slice-end

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-unnecessary-slice-end.html). Severity: `error`.

### unicorn/no-unreadable-array-destructuring

Disallow unreadable array destructuring. Severity: `error`.

```js
// bad
const [, , z] = arr;

// good
const z = arr[2];
```

### unicorn/no-unreadable-iife

Disallow unreadable IIFEs. Severity: `error`.

```js
// bad
const x = (()=>({}=>{})(1))();

// good
const fn = () => {};
const x = fn();
```

### unicorn/no-useless-collection-argument

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/no-useless-collection-argument.html). Severity: `error`.

### unicorn/no-useless-error-capture-stack-trace

Disallow `Error.captureStackTrace` in an `Error` subclass constructor, where the engine has already captured the stack. Severity: `error`.

```ts
// bad
class ApiError extends Error {
  constructor(message: string) {
    super(message);
    Error.captureStackTrace(this, ApiError);
  }
}

// good
class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}
```

### unicorn/no-useless-fallback-in-spread

Disallow useless fallback in spread. Severity: `error`.

```js
// bad
const obj = { ...(x || {}) };

// good
const obj = { ...x };
```

### unicorn/no-useless-length-check

Disallow useless `length` check before array iteration. Severity: `error`.

```js
// bad
if (arr.length > 0) arr.forEach(fn);

// good
arr.forEach(fn);
```

### unicorn/no-useless-promise-resolve-reject

Disallow unnecessary `Promise.resolve` or `Promise.reject`. Severity: `error`.

```js
// bad
async function fn() {
  return Promise.resolve(1);
}

// good
async function fn() {
  return 1;
}
```

### unicorn/no-useless-spread

Disallow unnecessary spread. Severity: `error`.

```js
// bad
const arr = [...[1, 2, 3]];

// good
const arr = [1, 2, 3];
```

### unicorn/no-useless-switch-case

Disallow useless switch cases. Severity: `error`.

```js
// bad
switch (x) {
  case 1:
  default:
    handle();
}

// good
switch (x) {
  case 1:
    handleOne();
    break;
  default:
    handle();
}
```

### unicorn/numeric-separators-style

Enforce consistent style for numeric separators. Severity: `error`.

```js
// bad
const x = 1000000;

// good
const x = 1_000_000;
```

### unicorn/prefer-add-event-listener

Prefer `addEventListener` over `on*` properties. Severity: `error`.

```js
// bad
el.onclick = handler;

// good
el.addEventListener("click", handler);
```

### unicorn/prefer-array-find

Prefer `.find()` over `.filter()[0]`. Severity: `error`.

```js
// bad
const item = arr.filter((x) => x.id === 1)[0];

// good
const item = arr.find((x) => x.id === 1);
```

### unicorn/prefer-array-flat

Prefer `.flat()` over legacy flattening. Severity: `error`.

```js
// bad
const flat = [].concat(...nested);

// good
const flat = nested.flat();
```

### unicorn/prefer-array-flat-map

Prefer `.flatMap()` over `.map().flat()`. Severity: `error`.

```js
// bad
const result = arr.map(fn).flat();

// good
const result = arr.flatMap(fn);
```

### unicorn/prefer-array-index-of

Prefer `.indexOf()` over `.findIndex()` for simple value lookups. Severity: `error`.

```js
// bad
arr.findIndex((x) => x === val);

// good
arr.indexOf(val);
```

### unicorn/prefer-array-some

Prefer `.some()` over `.find()` or `.filter().length`. Severity: `error`.

```js
// bad
if (arr.filter((x) => x > 0).length > 0) {
}

// good
if (arr.some((x) => x > 0)) {
}
```

### unicorn/prefer-at

Prefer `.at()` for index access. Severity: `error`.

```js
// bad
const last = arr[arr.length - 1];

// good
const last = arr.at(-1);
```

### unicorn/prefer-bigint-literals

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-bigint-literals.html). Severity: `error`.

### unicorn/prefer-blob-reading-methods

Prefer `Blob` reading methods over `FileReader`. Severity: `error`.

```js
// bad
const reader = new FileReader();
reader.readAsText(blob);

// good
const text = await blob.text();
```

### unicorn/prefer-class-fields

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-class-fields.html). Severity: `error`.

### unicorn/prefer-classlist-toggle

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-classlist-toggle.html). Severity: `error`.

### unicorn/prefer-code-point

Prefer `codePointAt` over `charCodeAt` and `String.fromCodePoint` over `String.fromCharCode`. Severity: `error`.

```js
// bad
str.charCodeAt(0);

// good
str.codePointAt(0);
```

### unicorn/prefer-date-now

Prefer `Date.now()` over `new Date().getTime()`. Severity: `error`.

```js
// bad
const now = new Date().getTime();

// good
const now = Date.now();
```

### unicorn/prefer-default-parameters

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-default-parameters.html). Severity: `error`.

### unicorn/prefer-dom-node-append

Prefer `Node.append()` over `Node.appendChild()`. Severity: `error`.

```js
// bad
parent.appendChild(child);

// good
parent.append(child);
```

### unicorn/prefer-dom-node-dataset

Prefer `dataset` over `setAttribute`/`getAttribute` for data attributes. Severity: `error`.

```js
// bad
el.setAttribute("data-id", "123");

// good
el.dataset.id = "123";
```

### unicorn/prefer-dom-node-remove

Prefer `childNode.remove()` over `parentNode.removeChild(childNode)`. Severity: `error`.

```js
// bad
parent.removeChild(child);

// good
child.remove();
```

### unicorn/prefer-dom-node-text-content

Prefer `textContent` over `innerText`. Severity: `error`.

```js
// bad
el.innerText = "hello";

// good
el.textContent = "hello";
```

### unicorn/prefer-event-target

Prefer `EventTarget` over `EventEmitter`. Severity: `error`.

```js
// bad
class Bus extends EventEmitter {}

// good
class Bus extends EventTarget {}
```

### unicorn/prefer-export-from

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-export-from.html). Severity: `error`.

### unicorn/prefer-import-meta-properties

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-import-meta-properties.html). Severity: `error`.

### unicorn/prefer-includes

Prefer `includes()` over `indexOf() !== -1`. Severity: `error`.

```js
// bad
if (arr.indexOf(x) !== -1) {
}

// good
if (arr.includes(x)) {
}
```

### unicorn/prefer-keyboard-event-key

Prefer `KeyboardEvent.key` over `keyCode`. Severity: `error`.

```js
// bad
if (event.keyCode === 13) {
}

// good
if (event.key === "Enter") {
}
```

### unicorn/prefer-logical-operator-over-ternary

Prefer logical operators over ternary when possible. Severity: `error`.

```js
// bad
const x = a ? a : b;

// good
const x = a || b;
```

### unicorn/prefer-math-min-max

Prefer `Math.min`/`Math.max` over ternaries for clamping. Severity: `error`.

```js
// bad
const clamped = x > max ? max : x;

// good
const clamped = Math.min(x, max);
```

### unicorn/prefer-math-trunc

Prefer `Math.trunc` over bitwise alternatives. Severity: `error`.

```js
// bad
const int = x | 0;

// good
const int = Math.trunc(x);
```

### unicorn/prefer-modern-dom-apis

Prefer modern DOM APIs. Severity: `error`.

```js
// bad
el.insertBefore(newNode, refNode);

// good
refNode.before(newNode);
```

### unicorn/prefer-modern-math-apis

Prefer modern `Math` APIs. Severity: `error`.

```js
// bad
const hyp = Math.sqrt(x * x + y * y);

// good
const hyp = Math.hypot(x, y);
```

### unicorn/prefer-native-coercion-functions

Prefer native coercion functions over wrappers. Severity: `error`.

```js
// bad
const toStr = (x) => String(x);

// good
const toStr = String;
```

### unicorn/prefer-negative-index

Prefer negative index over length-based index. Severity: `error`.

```js
// bad
const last = str.slice(str.length - 3);

// good
const last = str.slice(-3);
```

### unicorn/prefer-node-protocol

Prefer `node:` protocol for built-in modules. Severity: `error`.

```js
// bad
import fs from "fs";

// good
import fs from "node:fs";
```

### unicorn/prefer-number-coercion

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-number-coercion.html). Severity: `error`.

### unicorn/prefer-number-properties

Prefer `Number` static properties over global ones. Severity: `error`.

```js
// bad
if (isNaN(x)) {
}

// good
if (Number.isNaN(x)) {
}
```

### unicorn/prefer-object-from-entries

Prefer `Object.fromEntries` over manual construction. Severity: `error`.

```js
// bad
const obj = {};
pairs.forEach(([k, v]) => {
  obj[k] = v;
});

// good
const obj = Object.fromEntries(pairs);
```

### unicorn/prefer-optional-catch-binding

Prefer omitting the catch binding when unused. Severity: `error`.

```js
// bad
try {
} catch (error) {
  handleGenericError();
}

// good
try {
} catch {
  handleGenericError();
}
```

### unicorn/prefer-prototype-methods

Prefer borrowing methods from the prototype. Severity: `error`.

```js
// bad
const hasOwn = {}.hasOwnProperty;

// good
const hasOwn = Object.prototype.hasOwnProperty;
```

### unicorn/prefer-query-selector

Prefer `querySelector`/`querySelectorAll` over older methods. Severity: `error`.

```js
// bad
document.getElementById("app");

// good
document.querySelector("#app");
```

### unicorn/prefer-reflect-apply

Prefer `Reflect.apply` over `Function.prototype.apply`. Severity: `error`.

```js
// bad
fn.apply(ctx, args);

// good
Reflect.apply(fn, ctx, args);
```

### unicorn/prefer-regexp-test

Prefer `RegExp.test()` over `String.match()` for boolean results. Severity: `error`.

```js
// bad
if ("hello".match(/ell/)) {
}

// good
if (/ell/.test("hello")) {
}
```

### unicorn/prefer-response-static-json

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-response-static-json.html). Severity: `error`.

### unicorn/prefer-set-has

Prefer `Set.has()` over `Array.includes()` for large lists. Severity: `error`.

```js
// bad
const items = [1, 2, 3];
items.includes(2);

// good
const items = new Set([1, 2, 3]);
items.has(2);
```

### unicorn/prefer-set-size

Prefer `Set.size` over converting to array and checking length. Severity: `error`.

```js
// bad
[...set].length;

// good
set.size;
```

### unicorn/prefer-single-call

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/prefer-single-call.html). Severity: `error`.

### unicorn/prefer-spread

Prefer spread over `Array.from` and `concat`. Severity: `error`.

```js
// bad
Array.from(iterable);

// good
[...iterable];
```

### unicorn/prefer-string-raw

Prefer `String.raw` for strings with backslashes. Severity: `error`.

```js
// bad
const path = "C:\\Users\\foo";

// good
const path = String.raw`C:\Users\foo`;
```

### unicorn/prefer-string-replace-all

Prefer `replaceAll` over `replace` with global regex. Severity: `error`.

```js
// bad
str.replace(/foo/g, "bar");

// good
str.replaceAll("foo", "bar");
```

### unicorn/prefer-string-slice

Prefer `slice` over `substring`. Severity: `error`.

```js
// bad
str.substring(1, 3);

// good
str.slice(1, 3);
```

### unicorn/prefer-string-starts-ends-with

Prefer `startsWith`/`endsWith` over regex or index checks. Severity: `error`.

```js
// bad
if (str.indexOf("abc") === 0) {
}

// good
if (str.startsWith("abc")) {
}
```

### unicorn/prefer-string-trim-start-end

Prefer `trimStart`/`trimEnd` over `trimLeft`/`trimRight`. Severity: `error`.

```js
// bad
str.trimLeft();

// good
str.trimStart();
```

### unicorn/prefer-structured-clone

Prefer `structuredClone` over `JSON.parse(JSON.stringify())`. Severity: `error`.

```js
// bad
const copy = JSON.parse(JSON.stringify(obj));

// good
const copy = structuredClone(obj);
```

### unicorn/prefer-ternary

Prefer ternary over simple `if-else` assignments. Severity: `error`.

```js
// bad
let x;
if (cond) {
  x = "a";
} else {
  x = "b";
}

// good
const x = cond ? "a" : "b";
```

### unicorn/prefer-top-level-await

Prefer top-level await over IIFEs. Severity: `error`.

```js
// bad
(async () => {
  await setup();
})();

// good
await setup();
```

### unicorn/prefer-type-error

Throw `TypeError` for type-checking conditions. Severity: `error`.

```js
// bad
if (typeof x !== "string") throw new Error("Expected string");

// good
if (typeof x !== "string") throw new TypeError("Expected string");
```

### unicorn/relative-url-style

Enforce consistent style for relative URL strings. Severity: `error`.

```js
// bad
new URL("./foo", base);

// good
new URL("foo", base);
```

### unicorn/require-array-join-separator

Require a separator argument in `Array.join()`. Severity: `error`.

```js
// bad
arr.join();

// good
arr.join(",");
```

### unicorn/require-module-attributes

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/require-module-attributes.html). Severity: `error`.

### unicorn/require-module-specifiers

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/require-module-specifiers.html). Severity: `error`.

### unicorn/require-number-to-fixed-digits-argument

Require a digits argument in `Number.toFixed()`. Severity: `error`.

```js
// bad
num.toFixed();

// good
num.toFixed(2);
```

### unicorn/require-post-message-target-origin

Require a `targetOrigin` argument in `postMessage`. Severity: `error`.

```js
// bad
window.postMessage(data);

// good
window.postMessage(data, "https://example.com");
```

### unicorn/switch-case-braces

Require braces in `switch` cases. Severity: `error`.

```js
// bad
switch (x) {
  case 1:
    const y = 1;
    break;
}

// good
switch (x) {
  case 1: {
    const y = 1;
    break;
  }
}
```

### unicorn/switch-case-break-position

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/unicorn/switch-case-break-position.html). Severity: `error`.

### unicorn/text-encoding-identifier-case

Enforce correct case for text encoding identifiers. Severity: `error`.

```js
// bad
new TextDecoder("UTF-8");

// good
new TextDecoder("utf-8");
```

### unicorn/throw-new-error

Require `new` when throwing errors. Severity: `error`.

```js
// bad
throw Error("fail");

// good
throw new Error("fail");
```

## JSX Accessibility Rules

### jsx-a11y/alt-text

Require `alt` text on images and other elements. Severity: `error`.

```jsx
// bad
<img src="photo.jpg" />

// good
<img src="photo.jpg" alt="A sunset over the ocean" />
```

### jsx-a11y/anchor-ambiguous-text

Disallow ambiguous link text like "click here". Severity: `error`.

```jsx
// bad
<a href="/docs">click here</a>

// good
<a href="/docs">Read the documentation</a>
```

### jsx-a11y/anchor-has-content

Require anchors to have content. Severity: `error`.

```jsx
// bad
<a href="/home" />

// good
<a href="/home">Home</a>
```

### jsx-a11y/anchor-is-valid

Enforce valid `href` values on anchors. Severity: `error`.

```jsx
// bad
<a href="#" onClick={handleClick}>Go</a>

// good
<button type="button" onClick={handleClick}>Go</button>
```

### jsx-a11y/aria-activedescendant-has-tabindex

Require `tabIndex` on elements with `aria-activedescendant`. Severity: `error`.

```jsx
// bad
<div aria-activedescendant="item-1" />

// good
<div aria-activedescendant="item-1" tabIndex={0} />
```

### jsx-a11y/aria-props

Enforce valid ARIA props. Severity: `error`.

```jsx
// bad
<div aria-fake="true" />

// good
<div aria-label="Menu" />
```

### jsx-a11y/aria-proptypes

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/jsx_a11y/aria-proptypes.html). Severity: `error`.

### jsx-a11y/aria-role

Enforce valid ARIA roles. Severity: `error`.

```jsx
// bad
<div role="datepicker" />

// good
<div role="dialog" />
```

### jsx-a11y/aria-unsupported-elements

Disallow ARIA attributes on elements that do not support them. Severity: `error`.

```jsx
// bad
<meta aria-hidden="true" />

// good
<div aria-hidden="true" />
```

### jsx-a11y/autocomplete-valid

Enforce valid `autocomplete` attribute values. Severity: `error`.

```jsx
// bad
<input autocomplete="nope" />

// good
<input autocomplete="email" />
```

### jsx-a11y/click-events-have-key-events

Require keyboard event handlers alongside `onClick`. Severity: `error`.

```jsx
// bad
<div onClick={handleClick} />

// good
<div onClick={handleClick} onKeyDown={handleKeyDown} role="button" tabIndex={0} />
```

### jsx-a11y/control-has-associated-label

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/jsx_a11y/control-has-associated-label.html). Severity: `error`.

### jsx-a11y/heading-has-content

Require headings to have content. Severity: `error`.

```jsx
// bad
<h1 />

// good
<h1>Page Title</h1>
```

### jsx-a11y/html-has-lang

Require `lang` attribute on `<html>`. Severity: `error`.

```jsx
// bad
<html />

// good
<html lang="en" />
```

### jsx-a11y/iframe-has-title

Require `title` attribute on `<iframe>`. Severity: `error`.

```jsx
// bad
<iframe src="page.html" />

// good
<iframe src="page.html" title="Embedded content" />
```

### jsx-a11y/img-redundant-alt

Disallow "image" or "photo" in `alt` text. Severity: `error`.

```jsx
// bad
<img src="dog.jpg" alt="Image of a dog" />

// good
<img src="dog.jpg" alt="A golden retriever playing fetch" />
```

### jsx-a11y/interactive-supports-focus

Require focus support on interactive elements. Severity: `error`.

```jsx
// bad
<div role="button" onClick={handleClick} />

// good
<div role="button" onClick={handleClick} tabIndex={0} />
```

### jsx-a11y/label-has-associated-control

Require labels to be associated with a control. Severity: `error`.

```jsx
// bad
<label>Name</label>
<input />

// good
<label htmlFor="name">Name</label>
<input id="name" />
```

### jsx-a11y/lang

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/jsx_a11y/lang.html). Severity: `error`.

### jsx-a11y/media-has-caption

Require `<track>` elements for `<video>` and `<audio>`. Severity: `error`.

```jsx
// bad
<video src="clip.mp4" />

// good
<video src="clip.mp4">
  <track kind="captions" src="captions.vtt" />
</video>
```

### jsx-a11y/mouse-events-have-key-events

Require keyboard events alongside mouse events. Severity: `error`.

```jsx
// bad
<div onMouseOver={handleHover} />

// good
<div onMouseOver={handleHover} onFocus={handleFocus} />
```

### jsx-a11y/no-access-key

Disallow `accessKey` prop on elements. Severity: `error`.

```jsx
// bad
<button accessKey="s">Save</button>

// good
<button type="button">Save</button>
```

### jsx-a11y/no-aria-hidden-on-focusable

Disallow `aria-hidden` on focusable elements. Severity: `error`.

```jsx
// bad
<button aria-hidden="true">Click</button>

// good
<div aria-hidden="true">Decorative</div>
```

### jsx-a11y/no-autofocus

Disallow `autoFocus` prop. Severity: `error`.

```jsx
// bad
<input autoFocus />

// good
<input />
```

### jsx-a11y/no-distracting-elements

Disallow `<marquee>` and `<blink>`. Severity: `error`.

```jsx
// bad
<marquee>Scrolling text</marquee>

// good
<p>Static text</p>
```

### jsx-a11y/no-interactive-element-to-noninteractive-role

Disallow interactive elements with non-interactive roles. Severity: `error`.

```jsx
// bad
<button role="presentation">Click</button>

// good
<div role="presentation">Content</div>
```

### jsx-a11y/no-noninteractive-element-interactions

Disallow event handlers on non-interactive elements. Severity: `error`.

```jsx
// bad
<p onClick={handleClick}>Text</p>

// good
<button type="button" onClick={handleClick}>Text</button>
```

### jsx-a11y/no-noninteractive-element-to-interactive-role

Disallow non-interactive elements with interactive roles. Severity: `error`.

```jsx
// bad
<p role="button">Click me</p>

// good
<button type="button">Click me</button>
```

### jsx-a11y/no-noninteractive-tabindex

Disallow `tabIndex` on non-interactive elements. Severity: `error`.

```jsx
// bad
<p tabIndex={0}>Text</p>

// good
<button type="button" tabIndex={0}>Text</button>
```

### jsx-a11y/no-redundant-roles

Disallow redundant roles on elements. Severity: `error`.

```jsx
// bad
<button role="button">Click</button>

// good
<button type="button">Click</button>
```

### jsx-a11y/no-static-element-interactions

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/jsx_a11y/no-static-element-interactions.html). Severity: `error`.

### jsx-a11y/prefer-tag-over-role

Prefer semantic HTML elements over ARIA roles. Severity: `error`.

```jsx
// bad
<div role="navigation">...</div>

// good
<nav>...</nav>
```

### jsx-a11y/role-has-required-aria-props

Require ARIA props for roles that need them. Severity: `error`.

```jsx
// bad
<div role="checkbox" />

// good
<div role="checkbox" aria-checked="false" />
```

### jsx-a11y/role-supports-aria-props

Enforce ARIA props are valid for the element role. Severity: `error`.

```jsx
// bad
<button aria-required="true" />

// good
<input aria-required="true" />
```

### jsx-a11y/scope

Enforce `scope` prop is only used on `<th>`. Severity: `error`.

```jsx
// bad
<td scope="col">Header</td>

// good
<th scope="col">Header</th>
```

### jsx-a11y/tabindex-no-positive

Disallow positive `tabIndex` values. Severity: `error`.

```jsx
// bad
<button tabIndex={5}>Click</button>

// good
<button tabIndex={0}>Click</button>
```

## Import Rules

### import/default

Ensure a default export is present when importing default. Severity: `error`.

```js
// bad
import foo from "./no-default-export";

// good
import foo from "./has-default-export";
```

### import/export

Disallow duplicate or ambiguous exports. Severity: `error`.

```js
// bad
export const x = 1;
export const x = 2;

// good
export const x = 1;
export const y = 2;
```

### import/namespace

Ensure namespace imports do not dereference non-existent properties. Severity: `error`.

```js
// bad
import * as mod from "./module";
mod.notExported;

// good
import * as mod from "./module";
mod.exported;
```

### import/newline-after-import

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/import/newline-after-import.html). Severity: `error`.

### import/no-absolute-path

Disallow importing with absolute file paths. Severity: `error`.

```js
// bad
import foo from "/Users/me/project/foo";

// good
import foo from "./foo";
```

### import/no-amd

Disallow AMD `require` and `define` calls. Severity: `error`.

```js
// bad
define(["dep"], (dep) => {});

// good
import dep from "dep";
```

### import/no-cycle

Disallow a module from importing a module with a dependency path back to itself. Severity: `error`.

```js
// bad
// a.js imports b.js, b.js imports a.js

// good
// Break circular dependencies with a shared module
```

### import/no-duplicates

Merge imports from the same module. Severity: `error`.

```js
// bad
import { a } from "mod";
import { b } from "mod";

// good
import { a, b } from "mod";
```

### import/no-empty-named-blocks

Disallow empty named import blocks. Severity: `error`.

```js
// bad
import {} from "mod";

// good
import { something } from "mod";
```

### import/no-mutable-exports

Disallow `let` or `var` exports. Severity: `error`.

```js
// bad
export let count = 0;

// good
export const count = 0;
```

### import/no-named-as-default

Disallow using the default import name as a named import. Severity: `error`.

```js
// bad
import Foo from "./foo"; // Foo is also a named export

// good
import { Foo } from "./foo";
```

### import/no-named-as-default-member

Disallow accessing default export properties from a named import. Severity: `error`.

```js
// bad
import foo from "./foo";
foo.bar; // bar is a named export

// good
import { bar } from "./foo";
```

### import/no-named-default

Disallow named default exports. Severity: `error`.

```js
// bad
import { default as foo } from "./foo";

// good
import foo from "./foo";
```

### import/no-self-import

Disallow a module from importing itself. Severity: `error`.

```js
// bad
// In foo.js: import foo from './foo';

// good
// Import from other modules only
```

### import/no-webpack-loader-syntax

Disallow webpack loader syntax in imports. Severity: `error`.

```js
// bad
import styles from "style-loader!css!./styles.css";

// good
import styles from "./styles.css";
```

## Next.js Rules

### nextjs/google-font-display

Enforce `display` parameter on Google Fonts. Severity: `error`.

```jsx
// bad
<link href="https://fonts.googleapis.com/css2?family=Inter" />

// good
<link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" />
```

### nextjs/google-font-preconnect

Require `preconnect` for Google Fonts. Severity: `error`.

```jsx
// bad
<link href="https://fonts.googleapis.com" />

// good
<link rel="preconnect" href="https://fonts.googleapis.com" />
```

### nextjs/inline-script-id

Require `id` attribute on `next/script` with inline content. Severity: `error`.

```jsx
// bad
<Script>{`console.log('hi')`}</Script>

// good
<Script id="analytics">{`console.log('hi')`}</Script>
```

### nextjs/next-script-for-ga

Use `next/script` for Google Analytics. Severity: `error`.

```jsx
// bad
<script async src="https://www.googletagmanager.com/gtag/js" />

// good
<Script src="https://www.googletagmanager.com/gtag/js" strategy="afterInteractive" />
```

### nextjs/no-assign-module-variable

Disallow assigning to the `module` variable. Severity: `error`.

```jsx
// bad
let module = {};

// good
let myModule = {};
```

### nextjs/no-async-client-component

Disallow async client components. Severity: `error`.

```jsx
// bad
'use client';
export default async function Page() {}

// good
'use client';
export default function Page() {}
```

### nextjs/no-before-interactive-script-outside-document

Disallow `beforeInteractive` scripts outside `_document`. Severity: `error`.

```jsx
// bad
// In pages/index.js:
<Script strategy="beforeInteractive" src="/script.js" />

// good
// In pages/_document.js:
<Script strategy="beforeInteractive" src="/script.js" />
```

### nextjs/no-css-tags

Disallow manual `<link>` stylesheet tags. Severity: `error`.

```jsx
// bad
<link rel="stylesheet" href="/styles.css" />;

// good
import "/styles.css";
```

### nextjs/no-document-import-in-page

Disallow importing `next/document` outside `_document`. Severity: `error`.

```jsx
// bad
// In pages/index.js:
import Document from "next/document";

// good
// In pages/_document.js:
import Document from "next/document";
```

### nextjs/no-duplicate-head

Disallow duplicate `<Head>` components in `_document`. Severity: `error`.

```jsx
// bad
<Head><title>A</title></Head>
<Head><meta name="desc" /></Head>

// good
<Head><title>A</title><meta name="desc" /></Head>
```

### nextjs/no-head-element

Disallow `<head>` element; use `next/head` instead. Severity: `error`.

```jsx
// bad
<head><title>Page</title></head>

// good
<Head><title>Page</title></Head>
```

### nextjs/no-head-import-in-document

Disallow `next/head` in `_document`; use `<Head>` from `next/document`. Severity: `error`.

```jsx
// bad
// In _document.js:
import Head from "next/head";

// good
// In _document.js:
import { Head } from "next/document";
```

### nextjs/no-html-link-for-pages

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/nextjs/no-html-link-for-pages.html). Severity: `error`.

### nextjs/no-img-element

Disallow `<img>`; use `next/image` instead. Severity: `error`.

```jsx
// bad
<img src="/photo.jpg" alt="Photo" />

// good
<Image src="/photo.jpg" alt="Photo" width={200} height={200} />
```

### nextjs/no-page-custom-font

Disallow custom fonts in individual pages. Severity: `error`.

```jsx
// bad
// In pages/about.js:
<link href="https://fonts.googleapis.com/..." />

// good
// In pages/_document.js:
<link href="https://fonts.googleapis.com/..." />
```

### nextjs/no-script-component-in-head

Disallow `next/script` inside `next/head`. Severity: `error`.

```jsx
// bad
<Head><Script src="/script.js" /></Head>

// good
<Script src="/script.js" />
```

### nextjs/no-styled-jsx-in-document

Disallow styled-jsx in `_document`. Severity: `error`.

```jsx
// bad
// In _document.js:
<style jsx>{`
  p {
    color: red;
  }
`}</style>

// good
// Use global CSS or CSS modules instead
```

### nextjs/no-sync-scripts

Disallow synchronous scripts. Severity: `error`.

```jsx
// bad
<script src="/script.js" />

// good
<Script src="/script.js" strategy="afterInteractive" />
```

### nextjs/no-title-in-document-head

Disallow `<title>` inside `next/document` `<Head>`. Severity: `error`.

```jsx
// bad
// In _document.js:
<Head><title>App</title></Head>

// good
// In pages/_app.js:
<Head><title>App</title></Head>
```

### nextjs/no-typos

Detect common typos in Next.js data fetching functions. Severity: `error`.

```jsx
// bad
export async function getServerSideProp() {}

// good
export async function getServerSideProps() {}
```

### nextjs/no-unwanted-polyfillio

Disallow polyfills already shipped with Next.js. Severity: `error`.

```jsx
// bad
<script src="https://polyfill.io/v3/polyfill.min.js?features=Array.from" />

// good
// Array.from is already available in supported browsers
```

## Promise Rules

### promise/always-return

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/promise/always-return.html). Severity: `error`.

### promise/catch-or-return

Ensure promises are caught or returned. Severity: `error`.

```js
// bad
fetchData().then(handleData);

// good
fetchData().then(handleData).catch(handleError);
```

### promise/no-callback-in-promise

Disallow calling a callback inside a Promise. Severity: `error`.

```js
// bad
fetchData().then((data) => callback(null, data));

// good
fetchData().then((data) => data);
```

### promise/no-multiple-resolved

Disallow creating promises that can be resolved multiple times. Severity: `error`.

```js
// bad
new Promise((resolve) => {
  resolve(1);
  resolve(2);
});

// good
new Promise((resolve) => {
  resolve(1);
});
```

### promise/no-nesting

Disallow nesting promises. Severity: `error`.

```js
// bad
fetch(a).then(() => fetch(b).then(() => {}));

// good
const resultA = await fetch(a);
const resultB = await fetch(b);
```

### promise/no-new-statics

Disallow `new` on Promise static methods. Severity: `error`.

```js
// bad
new Promise.resolve(1);

// good
Promise.resolve(1);
```

### promise/no-promise-in-callback

Disallow using promises inside callbacks. Severity: `error`.

```js
// bad
app.get("/", (req, res) => {
  fetch(url).then((data) => res.json(data));
});

// good
app.get("/", async (req, res) => {
  const data = await fetch(url);
  res.json(data);
});
```

### promise/no-return-in-finally

Disallow return statements in `finally`. Severity: `error`.

```js
// bad
promise.finally(() => {
  return cleanup;
});

// good
promise.finally(() => {
  cleanup();
});
```

### promise/no-return-wrap

Disallow wrapping values in `Promise.resolve`/`Promise.reject` in `then`/`catch`. Severity: `error`.

```js
// bad
promise.then(() => Promise.resolve(1));

// good
promise.then(() => 1);
```

### promise/prefer-await-to-then

Prefer `await` over `.then()`. Severity: `error`.

```js
// bad
fetchData().then((data) => process(data));

// good
const data = await fetchData();
process(data);
```

### promise/prefer-catch

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/promise/prefer-catch.html). Severity: `error`.

### promise/spec-only

Disallow use of non-standard Promise methods. Severity: `error`.

```js
// bad
Promise.delay(100);

// good
await new Promise((resolve) => setTimeout(resolve, 100));
```

### promise/valid-params

Ensure correct number of arguments to Promise methods. Severity: `error`.

```js
// bad
Promise.all();

// good
Promise.all([p1, p2]);
```

## Oxc Rules

### oxc/approx-constant

Disallow approximate representations of mathematical constants. Severity: `error`.

```js
// bad
const pi = 3.141592;

// good
const pi = Math.PI;
```

### oxc/bad-array-method-on-arguments

Disallow calling array methods on `arguments`. Severity: `error`.

```js
// bad
function fn() {
  arguments.map((x) => x);
}

// good
function fn(...args) {
  args.map((x) => x);
}
```

### oxc/bad-bitwise-operator

Disallow bitwise operators where a logical operator was meant: `|` and `&` coerce to int32 and skip short-circuit evaluation. Severity: `error`.

```js
// bad
options = options | {};
if (obj & obj.prop) {
}

// good
options = options || {};
if (obj && obj.prop) {
}
```

### oxc/bad-char-at-comparison

Disallow incorrect `charAt` comparisons. Severity: `error`.

```js
// bad
if (str.charAt(0) === "ab") {
}

// good
if (str.charAt(0) === "a") {
}
```

### oxc/bad-comparison-sequence

Disallow comparison chains that do not work as intended. Severity: `error`.

```js
// bad
if (a < b < c) {
}

// good
if (a < b && b < c) {
}
```

### oxc/bad-match-all-arg

Require the global flag on regular expressions passed to `matchAll`; without it the call throws at runtime. Severity: `error`.

```js
// bad
str.matchAll(/x/);

// good
str.matchAll(/x/gv);
```

### oxc/bad-min-max-func

Disallow incorrect `Math.min`/`Math.max` combinations. Severity: `error`.

```js
// bad
Math.min(Math.max(x, 100), 0);

// good
Math.min(Math.max(x, 0), 100);
```

### oxc/bad-object-literal-comparison

Disallow comparing against object literals that always create new references. Severity: `error`.

```js
// bad
if (x === {}) {
}

// good
if (Object.keys(x).length === 0) {
}
```

### oxc/bad-replace-all-arg

Disallow incorrect arguments to `replaceAll`. Severity: `error`.

```js
// bad
str.replaceAll(/foo/, "bar");

// good
str.replaceAll(/foo/g, "bar");
```

### oxc/branches-sharing-code

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/oxc/branches-sharing-code.html). Severity: `error`.

### oxc/const-comparisons

Disallow redundant comparisons involving constants. Severity: `error`.

```js
// bad
if (x >= 0 && x >= 1) {
}

// good
if (x >= 1) {
}
```

### oxc/double-comparisons

Simplify double comparisons. Severity: `error`.

```js
// bad
if (x === y || x < y) {
}

// good
if (x <= y) {
}
```

### oxc/erasing-op

Disallow operations that always produce a constant result. Severity: `error`.

```js
// bad
const x = y * 0;

// good
const x = 0;
```

### oxc/misrefactored-assign-op

Detect mistaken compound assignment refactoring. Severity: `error`.

```js
// bad
x = x + x + 1; // Probably meant x += 1

// good
x += 1;
```

### oxc/missing-throw

Detect missing `throw` before `new Error()`. Severity: `error`.

```js
// bad
function fail() {
  new Error("fail");
}

// good
function fail() {
  throw new Error("fail");
}
```

### oxc/no-accumulating-spread

Disallow spreading in a loop that accumulates. Severity: `error`.

```js
// bad
let result = [];
for (const item of items) {
  result = [...result, item];
}

// good
const result = [];
for (const item of items) {
  result.push(item);
}
```

### oxc/no-async-endpoint-handlers

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/oxc/no-async-endpoint-handlers.html). Severity: `error`.

### oxc/no-map-spread

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/oxc/no-map-spread.html). Severity: `error`.

### oxc/no-this-in-exported-function

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/oxc/no-this-in-exported-function.html). Severity: `error`.

### oxc/number-arg-out-of-range

Disallow numeric arguments outside the allowed range. Severity: `error`.

```js
// bad
const x = Number.parseInt("ff", 37);

// good
const x = Number.parseInt("ff", 16);
```

### oxc/only-used-in-recursion

Flag parameters only used in recursive calls. Severity: `error`.

```js
// bad
function fn(a, b) {
  return fn(a, b - 1);
}

// good
function fn(b) {
  return fn(b - 1);
}
```

### oxc/uninvoked-array-callback

Detect array callbacks that are referenced but not invoked. Severity: `error`.

```js
// bad
arr.forEach(console.log);

// good
arr.forEach((x) => console.log(x));
```

## Node Rules

### node/callback-return

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/node/callback-return.html). Severity: `error`.

### node/exports-style

Require `module.exports` over the `exports` alias in CommonJS files. Severity: `error`.

```js
// bad
exports.foo = 1;

// good
module.exports = { foo: 1 };
```

### node/global-require

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/node/global-require.html). Severity: `error`.

### node/handle-callback-err

Require error handling in callbacks. Severity: `error`.

```js
// bad
fs.readFile("f", (err, data) => {
  use(data);
});

// good
fs.readFile("f", (err, data) => {
  if (err) throw err;
  use(data);
});
```

### node/no-exports-assign

Disallow assigning to `exports`. Severity: `error`.

```js
// bad
exports = { foo: 1 };

// good
module.exports = { foo: 1 };
```

### node/no-mixed-requires

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/node/no-mixed-requires.html). Severity: `error`.

### node/no-new-require

Disallow `new require()`. Severity: `error`.

```js
// bad
const app = new require("express")();

// good
const express = require("express");
const app = express();
```

### node/no-path-concat

Disallow string concatenation with `__dirname` and `__filename`; use `path.join` so paths work on every platform. Severity: `error`.

```js
// bad
const file = __dirname + "/config.json";

// good
const file = path.join(__dirname, "config.json");
```

### node/no-sync

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/node/no-sync.html). Severity: `error`.

## Vitest Rules

Enabled for test files matching `*.test.*`, `*.spec.*`, or `__tests__/**`. The assertion rules recognize Vitest imports and supported test globals. Imports from `@playwright/test` are outside that coverage even when the filename matches; Playwright projects need their own framework-specific assertion rules.

`vitest/no-restricted-matchers` and `vitest/no-restricted-vi-methods` are also on but inert until a project configures them.

### vitest/consistent-each-for

Inert unless configured; enforce one parameterized-test method (`.each` or `.for`) per block type (`test`, `it`, `describe`, `suite`), shown here with `{ test: "for" }`. Severity: `error`.

```ts
// bad
test.each([[1, 1, 2]])("adds %i + %i", (a, b, sum) => {
  expect(a + b).toBe(sum);
});

// good
test.for([[1, 1, 2]])("adds %i + %i", ([a, b, sum]) => {
  expect(a + b).toBe(sum);
});
```

### vitest/consistent-test-filename

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/consistent-test-filename.html). Severity: `error`.

### vitest/consistent-test-it

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/consistent-test-it.html). Severity: `error`.

### vitest/consistent-vitest-vi

Enforce `vi` over its `vitest` alias as the accessor for Vitest utilities. Severity: `error`.

```ts
// bad
vitest.mock("./api");

// good
vi.mock("./api");
```

### vitest/expect-expect

Require at least one assertion in every test; a test that asserts nothing passes whatever the code does. Calls to `expect*`, `assert*`, `expectTypeOf`, `assertType`, `waitFor`, and Testing Library's throwing `getBy*`/`findBy*` queries count, so shared assertion helpers work. Severity: `error`.

```ts
// bad
it("renders the button", () => {
  render(<Button />);
});

// good
it("renders the button", () => {
  expect(render(<Button />).text).toBe("Save");
});
```

### vitest/hoisted-apis-on-top

Require `vi.mock`, `vi.unmock`, and `vi.hoisted` at the top level of the file, since Vitest hoists them above the imports wherever they are written. Severity: `error`.

```ts
// bad
it("loads the client", async () => {
  vi.mock("./api");
  const { client } = await import("./api");
  expect(client).toBeDefined();
});

// good
vi.mock("./api");

it("loads the client", async () => {
  const { client } = await import("./api");
  expect(client).toBeDefined();
});
```

### vitest/max-expects

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/max-expects.html). Severity: `error`.

### vitest/max-nested-describe

Enforce a maximum nesting depth of 5 for `describe` blocks. Severity: `error`.

```ts
// bad
describe("a", () => {
  describe("b", () => {
    describe("c", () => {
      describe("d", () => {
        describe("e", () => {
          describe("f", () => {
            it("works", () => {
              expect(run()).toBe(true);
            });
          });
        });
      });
    });
  });
});

// good
describe("a", () => {
  describe("b", () => {
    it("works", () => {
      expect(run()).toBe(true);
    });
  });
});
```

### vitest/no-alias-methods

Disallow matcher aliases in favor of their canonical names. Severity: `error`.

```ts
// bad
expect(onSave).toBeCalledWith("draft");
expect(save).toThrowError();

// good
expect(onSave).toHaveBeenCalledWith("draft");
expect(save).toThrow();
```

### vitest/no-commented-out-tests

Disallow commented-out tests; restore or delete them instead. Severity: `error`.

```ts
// bad
// it("parses input", () => {
//   expect(parse("a")).toBe("a");
// });

// good
it("parses input", () => {
  expect(parse("a")).toBe("a");
});
```

### vitest/no-conditional-expect

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-conditional-expect.html). Severity: `error`.

### vitest/no-conditional-in-test

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-conditional-in-test.html). Severity: `error`.

### vitest/no-conditional-tests

Disallow declaring tests inside conditional statements, so the set of tests that runs is always the same. Severity: `error`.

```ts
// bad
describe("parser", () => {
  if (process.env.CI) {
    it("parses input", () => {
      expect(parse("a")).toBe("a");
    });
  }
});

// good
describe("parser", () => {
  it("parses input", () => {
    expect(parse("a")).toBe("a");
  });
});
```

### vitest/no-disabled-tests

Disallow skipped tests (`.skip`, `xit`, `xdescribe`) and tests declared without a body. Severity: `error`.

```ts
// bad
it.skip("parses input", () => {
  expect(parse("a")).toBe("a");
});

// good
it("parses input", () => {
  expect(parse("a")).toBe("a");
});
```

### vitest/no-duplicate-hooks

Disallow more than one hook of the same type in a `describe` block. Severity: `error`.

```ts
// bad
describe("store", () => {
  beforeEach(() => {
    resetStore();
  });
  beforeEach(() => {
    seedStore();
  });

  it("starts empty", () => {
    expect(store.size).toBe(0);
  });
});

// good
describe("store", () => {
  beforeEach(() => {
    resetStore();
    seedStore();
  });

  it("starts empty", () => {
    expect(store.size).toBe(0);
  });
});
```

### vitest/no-focused-tests

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-focused-tests.html). Severity: `error`.

### vitest/no-hooks

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-hooks.html). Severity: `error`.

### vitest/no-identical-title

Disallow two tests or two suites with the same title at the same level. Severity: `error`.

```ts
// bad
describe("parser", () => {
  it("parses input", () => {
    expect(parse("a")).toBe("a");
  });
  it("parses input", () => {
    expect(parse("b")).toBe("b");
  });
});

// good
describe("parser", () => {
  it("parses a letter", () => {
    expect(parse("a")).toBe("a");
  });
  it("parses another letter", () => {
    expect(parse("b")).toBe("b");
  });
});
```

### vitest/no-import-node-test

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-import-node-test.html). Severity: `error`.

### vitest/no-importing-vitest-globals

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-importing-vitest-globals.html). Severity: `error`.

### vitest/no-interpolation-in-snapshots

Disallow string interpolation in inline snapshots; use property matchers for values that change. Severity: `error`.

```ts
// bad
expect(user).toMatchInlineSnapshot(`{ "id": ${user.id} }`);

// good
expect(user).toMatchInlineSnapshot({ id: expect.any(Number) }, `{ "id": Any<Number> }`);
```

### vitest/no-large-snapshots

Disallow inline snapshots longer than 50 lines (oxlint does not lint `.snap` files, so external snapshots are not checked). Severity: `error`.

```ts
// bad
expect(renderPage()).toMatchInlineSnapshot(`
  ... 60 lines of markup
`);

// good
expect(renderPage().title).toMatchInlineSnapshot(`"Settings"`);
```

### vitest/no-mocks-import

Disallow importing from `__mocks__` directories; mock the real module with `vi.mock` instead. Severity: `error`.

```ts
// bad
import { client } from "./__mocks__/api";

// good
import { client } from "./api";

vi.mock("./api");
```

### vitest/no-restricted-matchers

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-restricted-matchers.html). Severity: `error`.

### vitest/no-restricted-vi-methods

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-restricted-vi-methods.html). Severity: `error`.

### vitest/no-standalone-expect

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-standalone-expect.html). Severity: `error`.

### vitest/no-test-prefixes

Require `.skip` and `.only` over the `x`- and `f`-prefixed aliases (`xit`, `xdescribe`, `fit`, ...). Severity: `error`.

```ts
// bad
xit("parses input", () => {
  expect(parse("a")).toBe("a");
});

// good
it("parses input", () => {
  expect(parse("a")).toBe("a");
});
```

### vitest/no-test-return-statement

Disallow returning a synchronous `expect` assertion from a test callback. Severity: `error`.

```ts
// bad
test("adds numbers", () => {
  return expect(add(1, 2)).toBe(3);
});

// good
test("adds numbers", () => {
  expect(add(1, 2)).toBe(3);
});
```

### vitest/no-unneeded-async-expect-function

Disallow wrapping a single awaited call in an async function passed to `expect`; pass the promise directly. Severity: `error`.

```ts
// bad
await expect(async () => {
  await save();
}).rejects.toThrow();

// good
await expect(save()).rejects.toThrow();
```

### vitest/padding-around-after-all-blocks

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/padding-around-after-all-blocks.html). Severity: `error`.

### vitest/padding-around-test-blocks

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/padding-around-test-blocks.html). Severity: `error`.

### vitest/prefer-called-exactly-once-with

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-called-exactly-once-with.html). Severity: `error`.

### vitest/prefer-called-once

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-called-once.html). Severity: `error`.

### vitest/prefer-called-times

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-called-times.html). Severity: `error`.

### vitest/prefer-called-with

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-called-with.html). Severity: `error`.

### vitest/prefer-comparison-matcher

Require the built-in comparison matchers (`toBeGreaterThan`, `toBeLessThanOrEqual`, ...) over asserting on the result of a comparison. Severity: `error`.

```ts
// bad
expect(items.length > 5).toBe(true);

// good
expect(items.length).toBeGreaterThan(5);
```

### vitest/prefer-describe-function-title

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-describe-function-title.html). Severity: `error`.

### vitest/prefer-each

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-each.html). Severity: `error`.

### vitest/prefer-equality-matcher

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-equality-matcher.html). Severity: `error`.

### vitest/prefer-expect-assertions

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-expect-assertions.html). Severity: `error`.

### vitest/prefer-expect-resolves

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-expect-resolves.html). Severity: `error`.

### vitest/prefer-expect-type-of

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-expect-type-of.html). Severity: `error`.

### vitest/prefer-hooks-in-order

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-hooks-in-order.html). Severity: `error`.

### vitest/prefer-hooks-on-top

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-hooks-on-top.html). Severity: `error`.

### vitest/prefer-import-in-mock

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-import-in-mock.html). Severity: `error`.

### vitest/prefer-importing-vitest-globals

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-importing-vitest-globals.html). Severity: `error`.

### vitest/prefer-lowercase-title

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-lowercase-title.html). Severity: `error`.

### vitest/prefer-mock-promise-shorthand

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-mock-promise-shorthand.html). Severity: `error`.

### vitest/prefer-mock-return-shorthand

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-mock-return-shorthand.html). Severity: `error`.

### vitest/prefer-snapshot-hint

Require a hint string on external snapshot matchers (`toMatchSnapshot`, `toThrowErrorMatchingSnapshot`) when a test has more than one, so reordering assertions does not renumber the snapshots. Severity: `error`.

```ts
// bad
it("renders the header", () => {
  expect(renderTitle()).toMatchSnapshot();
  expect(renderSubtitle()).toMatchSnapshot();
});

// good
it("renders the header", () => {
  expect(renderTitle()).toMatchSnapshot("title");
  expect(renderSubtitle()).toMatchSnapshot("subtitle");
});
```

### vitest/prefer-spy-on

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-spy-on.html). Severity: `error`.

### vitest/prefer-strict-boolean-matchers

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-strict-boolean-matchers.html). Severity: `error`.

### vitest/prefer-strict-equal

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-strict-equal.html). Severity: `error`.

### vitest/prefer-to-be

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-be.html). Severity: `error`.

### vitest/prefer-to-be-falsy

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-be-falsy.html). Severity: `error`.

### vitest/prefer-to-be-object

Require `expectTypeOf(...).toBeObject()` over `toBeInstanceOf(Object)` or an `instanceof Object` check. Severity: `error`.

```ts
// bad
expectTypeOf(config).toBeInstanceOf(Object);

// good
expectTypeOf(config).toBeObject();
```

### vitest/prefer-to-be-truthy

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-be-truthy.html). Severity: `error`.

### vitest/prefer-to-contain

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-contain.html). Severity: `error`.

### vitest/prefer-to-have-been-called-times

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-have-been-called-times.html). Severity: `error`.

### vitest/prefer-to-have-length

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-to-have-length.html). Severity: `error`.

### vitest/prefer-todo

Require `test.todo` for placeholder tests instead of an empty or missing callback. Severity: `error`.

```ts
// bad
test("parses nested input", () => {});

// good
test.todo("parses nested input");
```

### vitest/require-awaited-expect-poll

Require `expect.poll` and `expect.element` assertions to be awaited or returned; otherwise the test finishes before they settle. Severity: `error`.

```ts
// bad
test("shows the toast", () => {
  expect.poll(() => getToast()).toBe("Saved");
});

// good
test("shows the toast", async () => {
  await expect.poll(() => getToast()).toBe("Saved");
});
```

### vitest/require-hook

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/require-hook.html). Severity: `error`.

### vitest/require-local-test-context-for-concurrent-snapshots

Require concurrent tests that assert snapshots to use `expect` from the local test context. Severity: `error`.

```ts
// bad
test.concurrent("renders the card", () => {
  expect(renderCard()).toMatchSnapshot();
});

// good
test.concurrent("renders the card", ({ expect }) => {
  expect(renderCard()).toMatchSnapshot();
});
```

### vitest/require-mock-type-parameters

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/require-mock-type-parameters.html). Severity: `error`.

### vitest/require-to-throw-message

Require an expected message or error on `toThrow` and `rejects.toThrow`. Severity: `error`.

```ts
// bad
expect(() => parse("")).toThrow();

// good
expect(() => parse("")).toThrow("input is empty");
```

### vitest/require-top-level-describe

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/require-top-level-describe.html). Severity: `error`.

### vitest/valid-describe-callback

Require the `describe` callback to be a function that takes no parameters and returns nothing. Severity: `error`.

```ts
// bad
describe("parser", (done) => {
  it("parses input", () => {
    expect(parse("a")).toBe("a");
  });
});

// good
describe("parser", () => {
  it("parses input", () => {
    expect(parse("a")).toBe("a");
  });
});
```

### vitest/valid-expect

Require `expect` to take exactly one argument and end in a matcher call, and `.resolves`/`.rejects` assertions to be awaited or returned. Severity: `error`.

```ts
// bad
it("loads the user", () => {
  expect(user).toBeDefined;
  expect(loadUser()).resolves.toBe("Ada");
});

// good
it("loads the user", async () => {
  expect(user).toBeDefined();
  await expect(loadUser()).resolves.toBe("Ada");
});
```

### vitest/valid-expect-in-promise

Require promise chains that contain `expect` calls to be awaited or returned from the test. Severity: `error`.

```ts
// bad
test("loads the user", async () => {
  loadUser().then((user) => {
    expect(user.name).toBe("Ada");
  });
});

// good
test("loads the user", async () => {
  const user = await loadUser();
  expect(user.name).toBe("Ada");
});
```

### vitest/valid-title

Require test and suite titles to be non-empty strings, without leading or trailing spaces or a repeat of the block name (`it("it works")`). Severity: `error`.

```ts
// bad
describe("", () => {
  it(" parses input", () => {
    expect(parse("a")).toBe("a");
  });
});

// good
describe("parser", () => {
  it("parses input", () => {
    expect(parse("a")).toBe("a");
  });
});
```

### vitest/warn-todo

[oxlint documentation](https://oxc.rs/docs/guide/usage/linter/rules/vitest/warn-todo.html). Severity: `error`.

## Perfectionist Rules

### perfectionist/sort-enums

Sort enum members alphabetically by value, with partition-by-comment support. Severity: `error`.

### perfectionist/sort-heritage-clauses

Sort `extends` and `implements` clauses alphabetically. Severity: `error`.

### perfectionist/sort-interfaces

Sort interface and type members alphabetically. Severity: `error`.

### perfectionist/sort-jsx-props

Sort JSX props alphabetically. Severity: `error`.

### perfectionist/sort-object-types

Sort members of object type annotations alphabetically. Severity: `error`.

### perfectionist/sort-objects

Sort object keys alphabetically, with partition-by-comment support. Options passed to `createFileRoute`, `createRoute`, `createRootRoute`, or `createRootRouteWithContext` are left in TanStack Router's inference order (`validateSearch` before `beforeLoad` before `loader`), which `react-doctor/tanstack-start-route-property-order` enforces. Objects inside loaders and calls to unrelated factories still get sorted. Severity: `error`.

## Other JS Plugin Rules

### @nkzw/require-use-effect-arguments

Require an explicit dependency array on `useEffect`. Omitting it runs the effect after every render — always a deliberate choice, never an omission; `react-hooks/exhaustive-deps` validates the array's contents but cannot require its presence. Severity: `error`.

```tsx
// bad
useEffect(() => {
  subscribe(id);
});

// good
useEffect(() => {
  subscribe(id);
}, [id]);
```

### no-only-tests/no-only-tests

Disallow `.only` in test files to prevent accidentally committing focused tests that skip the rest of the suite. Severity: `error`.

## Anti-Slop Rules

Vendored from [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop) (MIT), which is meant to be vendored and publishes no npm package. These reject patterns that fake type evidence instead of establishing it: the assertion and widening escape hatches AI-generated code reaches for beyond plain `any`.

### anti-slop/no-array-filter-map

Disallow adjacent `.filter().map()` calls on known arrays to avoid an intermediate array and a second traversal. Severity: `error`.

```ts
// bad
const result = items.filter(isActive).map(toRow);

// good
const result = items.values().filter(isActive).map(toRow).toArray();
```

### anti-slop/no-chained-type-assertions

Disallow chained type assertions that launder a value into an unrelated type. Severity: `error`.

```ts
// bad
const user = JSON.parse(raw) as unknown as User;

// good
const user = userSchema.parse(JSON.parse(raw));
```

### anti-slop/no-conditional-empty-object-spread

Disallow spreading a conditional that falls back to an empty object to omit fields. Severity: `warn`. Warn, not error: `...(cond ? { key } : {})` is how an optional key is omitted in Next config objects and Better Auth options, where the alternative (build the object in separate statements) reads worse.

```ts
// bad
const payload = { ...(id !== undefined ? { id } : {}) };

// good
const payload = { id };
```

### anti-slop/no-known-value-widening

Disallow annotating a known value with a broad type that discards what TypeScript already inferred. Severity: `warn`. Warn, not error: fires on `const X: Record<Union, string> = {...}` lookup tables and on named-shape return annotations, which are deliberate contracts here rather than laundered types. 76 sites across four repos.

```ts
// bad
const mode: string = "dark";

// good
const mode = "dark";
```

### anti-slop/no-module-mocking

Disallow Vitest and Jest module mocks in favor of explicit dependency seams. Severity: `error`.

Rejected:

```ts
vi.mock("./user-store");
```

Preferred:

```ts
const service = createUserService({ store: fakeUserStore });
```

### anti-slop/no-object-parameters

Disallow the broad `object` type on function parameters. Severity: `error`.

```ts
// bad
const track = (event: object) => send(event);

// good
const track = (event: AnalyticsEvent) => send(event);
```

### anti-slop/no-reduce-accumulator-copy

Disallow copying the accumulator inside a `reduce` callback to avoid quadratic work as it grows. Severity: `error`.

```ts
// bad
const byId = rows.reduce((acc, row) => Object.assign({}, acc, { [row.id]: row }), {});

// good
const byId = rows.reduce((acc, row) => {
  acc[row.id] = row;
  return acc;
}, {});
```

### anti-slop/no-reflect-apply

Disallow `Reflect.apply` in favor of typed function calls. Severity: `error`.

Rejected:

```ts
const value = Reflect.apply(operation, owner, args);
```

Preferred:

```ts
const value = operation.call(owner, ...args);
```

### anti-slop/no-reflect-get

Disallow `Reflect.get` in favor of typed property access or boundary parsing. Severity: `error`.

Rejected:

```ts
const value = Reflect.get(owner, key);
```

Preferred:

```ts
const value = owner[key];
```

### anti-slop/no-shape-in-symbol-names

Disallow the case-insensitive substring "shape" in symbol names. Severity: `warn`. Warn, not error: matches any identifier containing "shape".

```ts
// bad
const responseShape = { id: 0 };

// good
const response = { id: 0 };
```

### anti-slop/no-unknown-returns

Disallow functions whose contracts return `unknown` or `Promise<unknown>`. Severity: `error`.

Rejected:

```ts
const loadUser = (): unknown => input;
```

Preferred:

```ts
const loadUser = (): User => userSchema.parse(input);
```

### anti-slop/no-unknown-type-aliases

Disallow type aliases that only rename `unknown`. Severity: `error`.

```ts
// bad
type Payload = unknown;

// good
type Payload = { id: string; body: string };
```

### anti-slop/no-unsafe-dictionary-type

Disallow dictionary value types that are `unknown`, `any`, `object`, or `{}`. Severity: `warn`. Warn, not error: `Record<string, unknown>` is the correct type at a real boundary (structured log context, a recursive deep-merge input), and the rule cannot tell those from a lazy escape hatch.

```ts
// bad
type Flags = Record<string, unknown>;

// good
type Flags = Record<string, boolean>;
```

### anti-slop/no-widen-then-assert

Disallow widening a known value and then asserting it back to a narrow type. Severity: `error`.

```ts
// bad
const status: string = "active";
use(status as "active");

// good
const status = "active";
use(status);
```

### anti-slop/require-readable-spacing

Require blank lines around multi-line statements, control flow, and documented declarations. The autofix only inserts blank lines, which oxfmt keeps. Severity: `error`.

```ts
// bad
export const first = 1;
/** Documentation stays attached to second. */
export const second = 2;

// good
export const first = 1;

/** Documentation stays attached to second. */
export const second = 2;
```

### anti-slop/require-safety-comment-for-type-assertion

Require every non-const type assertion to document the checked invariant that makes it safe. Severity: `error`.

Rejected:

```ts
const userId = value as UserId;
```

Preferred:

```ts
// SAFETY: parseUserId validated the identifier before branding it.
const userId = value as UserId;
```

## Awesomeness Rules

First-party rules that ship with this config.

### awesomeness/no-async-array-callback

Disallow an `async` function as the callback of an array method that does not await it. `forEach` is always reported, and so are `filter`, `some`, `every`, `find`, `findIndex`, `findLast`, `findLastIndex`, `flatMap`, `sort` and `toSorted`. `reduce` and `reduceRight` are reported unless the callback awaits its accumulator, which is how a reduce runs promises in sequence. `map` is reported unless its promises are collected: the call sits inside the arguments of `Promise.all`, `Promise.allSettled`, `Promise.any` or `Promise.race` (directly, spread into the array, at the end of a chain, or returned from a synchronous `flatMap` callback), it is what `for await` iterates, or it is assigned to a variable that one of those takes. A `map` that is returned or passed to any other function is reported. The rule runs without types, so it matches the method name on any receiver. It applies in test files too. Severity: `warn`. An array method does not await its callback: `forEach` drops the promise, `filter` and `some` read it as true, and a `map` outside `Promise.all` leaves every rejection unhandled. Warn, not error: the receiver's type is unknown, so a stream's `map` is reported too.

```ts
// bad
items.forEach(async (item) => {
  await save(item);
});

const visible = items.filter(async (item) => canSee(item));

items.map(async (item) => save(item));

// good
for (const item of items) {
  await save(item);
}

const saved = await Promise.all(items.map(async (item) => save(item)));
```

### awesomeness/no-class-assertions-in-tests

Disallow assertions on class names in test files: `toHaveClass`, `toHaveAttribute("class", …)`, and `className`, `classList` or `getAttribute("class")` read inside `expect`. A class the test passed to the component itself, a class on `<html>` or `<body>`, and the `allow` patterns are exempt. `allow` replaces the default list: `print:.*`, `(?:.+:)?sr-only`, `motion-(?:reduce|safe):.*`, `ph-no-capture`. Severity: `warn`. A class token is styling: the assertion breaks on a restyle and passes on broken behaviour. Allowed where the class is the behaviour: `print:*`, `motion-reduce:*`, `sr-only`, `ph-no-capture`, a class on `<html>` or `<body>`, and a class the test passed in itself.

```tsx
// bad
expect(screen.getByText("Declined")).toHaveClass("text-destructive");
expect(dialog.classList.contains("max-w-sm")).toBe(false);

// good
expect(screen.getByRole("alert")).toHaveTextContent("Declined");
expect(screen.getByRole("dialog")).toHaveAccessibleName("Photo gallery");
expect(footer).toHaveClass("print:table-footer-group");
```

### awesomeness/no-compat-shims

Disallow backward-compatibility layers: a `@deprecated` JSDoc tag, a comment that marks a compatibility path (backward compatibility, a legacy alias or export, an old name, a re-export that keeps importers unchanged), and an exported alias of a renamed symbol whose comment says so. An export with no such comment is not reported. A `shortcut:` comment is exempt. Severity: `warn`. A deprecated symbol, an alias for a renamed one or a re-export that spares the importers keeps the obsolete path alive next to its replacement. Warn, not error: a published library can owe its users one.

```ts
// bad
/** @deprecated Use createClient. */
export const makeClient = createClient;

// Re-exported here so the web importers stay unchanged.
export { payoutClient } from "@repo/wallet-client/bank";

// good
export { createClient };
```

### awesomeness/no-invisible-unicode

Disallow characters that do not show, or that reorder the text around them, anywhere in a file: bidi controls (U+202A to U+202E, U+2066 to U+2069, U+200E, U+200F, U+061C), zero-width and joiner characters (U+200B, U+200C, U+200D, U+2060, U+FEFF, U+180E, U+00AD), invisible operators (U+2061 to U+2064), deprecated format characters (U+206A to U+206F), the tag block (U+E0000 to U+E007F) and variation selectors (U+FE00 to U+FE0F, U+E0100 to U+E01EF). Each line gets one report that names its code points. Left alone: a byte order mark that opens the file, a joiner between two emoji, a joiner or non-joiner between letters of Arabic or an Indic script, a variation selector directly after an emoji, a non-ASCII symbol or a Han ideograph, a keycap, and a flag built from tag characters. A zero width space or a byte order mark in a comment or between tokens is left to `no-irregular-whitespace`, which already reports it there. There is no autofix, since deleting the character can change a string at runtime. Severity: `warn`. A bidi control reorders what a reviewer sees and a zero-width character hides in an identifier or a string, so the code that runs differs from the code that was read. Warn, not error: text in a script that needs one should say so with an escape, and that edit takes a release.

```ts
// bad: a raw U+FEFF sits between the quotes, and nothing shows it
const BOM = "";

// good
const BOM = "\uFEFF";
const label = "pay\u{200B}ment";
```

### awesomeness/no-narrative-comments

Disallow comments that narrate the code instead of explaining it: a short capitalised label alone in a JSX expression (`{/* Hero */}`), a step marker above a statement (`// 1.`, `// Step 2`, `// First,`, `// Then`), a comment made of the next line's own identifiers, and change history (`previously`, `used to … now`, `moved from`, `ported from`, `changed in PR`). A comment that gives a reason, JSDoc blocks, license headers, lint directives and `shortcut:` comments are exempt. Severity: `warn`. A comment that labels, sequences, restates or dates the code goes stale while the code stays right. Warn, not error: the match is a heuristic.

```tsx
// bad
// 1. Fetch the user
const user = getUser();

// A typo used to coerce to 1; it now fails parsing.
const hops = parseHops(env);

{
  /* Hero */
}
<section>…</section>;

// good
const user = getUser();

// A typo fails parsing, so the process cannot boot trusting the wrong hop.
const hops = parseHops(env);

<Hero />;
```

### awesomeness/no-novel-comments

Disallow block comments or contiguous runs of line comments longer than 5 lines. Directive comments (`eslint-`, `oxlint-`, `@ts-`, and similar) and license headers are exempt. Severity: `warn`. Comments longer than 5 lines narrate instead of inform. Warn, not error: length is a proxy for narration, and after a comment sweep the long survivors are the load-bearing ones (external-system behavior, e2e helper contracts). Blocking a build on prose is the wrong trade; the warning still surfaces every one of them.

```ts
// bad
// This helper takes the list of users we fetched earlier,
// checks each one to see whether the account is active,
// then maps over the remaining users to pull out their emails,
// lowercases each email so comparisons behave consistently,
// sorts the result alphabetically for stable output,
// and finally returns the deduplicated list to the caller.
const activeEmails = (users: Array<User>) => dedupe(sortedEmails(users));

// good
// Dedupe AFTER lowercasing: the upstream CRM exports mixed-case duplicates.
const activeEmails = (users: Array<User>) => dedupe(sortedEmails(users));
```

### awesomeness/no-silent-catch

Disallow a `catch` clause or a `.catch()` handler that swallows the error. Three shapes are reported: a body that does nothing (a comment that only says `ignore` or `no-op`, `void 0`, `void error`, a bare `return` or `continue`, or `.catch(() => {})`), a body that only calls `console`, `log` or a `logger`, and a body that returns a placeholder (`null`, `undefined`, a literal, `[]`, `{}`), with or without a comment. A body that throws, calls any other function, assigns, or returns a named value or the error is not reported. Also left alone: an empty catch with no comment, which `no-empty` reports; an empty catch, a bare `return` or a `continue` whose comment gives the reason; any catch with a `shortcut:` comment inside; a `try` that awaits nothing and calls a parser, a decoder or web storage (`JSON.parse`, `new URL`, `decodeURIComponent`, `parse*`, `decode*`, `localStorage`, `getItem`); a `try` that ends by returning one literal while the catch returns another (`return true` and `return false`), and `.then(() => true).catch(() => false)`; and `.catch` directly on `.json()`, `.text()` or `.formData()`. Off in test files. Severity: `warn`. A catch that is empty, only logs or returns a placeholder makes a failure read as success to the caller. Warn, not error: a best-effort call is a real thing, and the rule cannot tell one from a swallowed bug.

```ts
// bad
try {
  return await loadUser(id);
} catch (error) {
  console.error(error);

  return null;
}

await sendReceipt(order).catch(() => undefined);

// good
try {
  return await loadUser(id);
} catch (error) {
  throw new Error(`User ${id} did not load.`, { cause: error });
}

try {
  await navigator.share({ url });
} catch {
  // Cancelled or refused: the copy button stays right there.
}

const body: unknown = await response.json().catch(() => null);
```

### awesomeness/no-undeclared-import

Disallow importing a package that the nearest `package.json` does not list under `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies`. It checks `import`, `export … from`, `import()` and `require()` with a string, `import x = require()` and `import("x")` types, and takes the package name from the specifier (`@scope/pkg/sub` is `@scope/pkg`). The nearest manifest decides alone: a package only the workspace root declares is reported in an app or a package below it, and a root-level file answers to the root manifest. A `package.json` with no `name` and no dependencies, such as one that only sets `"type"`, is skipped. Any version counts, `workspace:*` and `catalog:` included, and so does the package's own name. Never reported, because they are not packages: relative and absolute paths, `#imports`, Node builtins with or without `node:`, `bun`, any `scheme:` specifier (`bun:test`, `cloudflare:workers`, `virtual:…`, `astro:content`), a specifier that cannot be a package name (`@/x`, `~/x`, `$lib/x`), a tsconfig `paths` alias and a bare path under `baseUrl`. The tsconfig is the nearest `tsconfig*.json` or `jsconfig*.json`, read through comments, trailing commas and relative `extends`. A type-only import, or any import in a `.d.ts` file, is also satisfied by `@types/<name>`; a value import is not. Nothing is resolved or installed: the rule reads manifests and caches them per directory. Severity: `warn`. A package the nearest `package.json` does not declare resolves only because another workspace package hoists it, and breaks on an isolated install. Warn, not error: an alias a bundler defines outside tsconfig looks the same.

```ts
// packages/ui/package.json declares react; tsdown is only in the root package.json

// bad
import { defineConfig } from "tsdown";
import { createRoot } from "react-dom/client";

// good
import { useState } from "react";
import type { Node } from "estree"; // @types/estree is declared
import { Button } from "@/components/button";
```

### awesomeness/require-disable-reason

Require a `-- reason` on every `oxlint-disable` and `eslint-disable` directive, the lint counterpart of `@typescript-eslint/ban-ts-comment` requiring a description on `@ts-expect-error`. Without a reason, a reviewer cannot tell a considered exception from a silenced bug. Severity: `warn`. shortcut: warn while the managed repos still carry unexplained directives, promote to error once they are clean.

```ts
// bad
// oxlint-disable-next-line no-console
console.log(report);

// good
// oxlint-disable-next-line no-console -- the CLI prints its report to stdout
console.log(report);
```

### awesomeness/require-shortcut-format

Require a stopgap comment to be written as `shortcut: <the limit>, <when to upgrade>`. Reports stopgap wording outside that form (`for now`, `temporary fix`, `workaround`, `hack`, `quick fix`, `stopgap`, `placeholder implementation`, `until the migration lands`) and a `shortcut:` comment with no upgrade condition after a comma or semicolon. Complements `no-warning-comments`, which bans `todo` and `fixme`. Severity: `warn`. An unfinished path with no stated limit and no upgrade condition never gets finished. Warn, not error: the match is a heuristic.

```ts
// bad
// Hardcoded for now.
const PAGE_SIZE = 20;

// shortcut: one request per row
const rows = await Promise.all(visible.map(load));

// good
// shortcut: one request per row on screen (20 at most), batch them when the page size grows.
const rows = await Promise.all(visible.map(load));
```

## React Doctor Rules

Original diagnostics from [oxlint-plugin-react-doctor](https://www.npmjs.com/package/oxlint-plugin-react-doctor), enabled at upstream severities: `warn` means advisory, `error` means definite bug. Ports of native react/jsx-a11y/react-hooks rules already covered above are excluded, as are rules gated on libraries the fleet does not ship and rules upstream has retired. Library-specific rules (Base UI, shadcn, TanStack, Motion, Zustand, Ink, React Native) only act on code that imports the library, and the Ink rules also need `ink` in the nearest `package.json`.

## React Doctor: Accessibility

### react-doctor/anchor-target-exists

Require in-page anchor links to point at an element that exists. Severity: `warn`.

```tsx
// bad
<a href="#pricing">Pricing</a>
// no element with id="pricing" is rendered

// good
<a href="#pricing">Pricing</a>
<section id="pricing">…</section>
```

### react-doctor/aria-braille-equivalent

Require elements using `aria-braillelabel` or `aria-brailleroledescription` to also have a matching non-braille equivalent. Severity: `warn`.

```tsx
// bad
<button aria-braillelabel="btn">Save</button>

// good
<button aria-label="Save" aria-braillelabel="Save">Save</button>
```

### react-doctor/base-ui-dialog-popup-requires-title

Require Base UI `Dialog.Popup` and `AlertDialog.Popup` to render a `Title` part or carry an `aria-label`. Severity: `warn`.

```tsx
// bad
<Dialog.Popup>
  <Dialog.Description>Changes save automatically.</Dialog.Description>
  <Dialog.Close>Close</Dialog.Close>
</Dialog.Popup>

// good
<Dialog.Popup>
  <Dialog.Title>Settings</Dialog.Title>
  <Dialog.Description>Changes save automatically.</Dialog.Description>
  <Dialog.Close>Close</Dialog.Close>
</Dialog.Popup>
```

### react-doctor/base-ui-field-requires-label

Require a Base UI `Field.Root` that wraps a `Field.Control` to render a `Field.Label` or label the control with `aria-label`. Severity: `warn`.

```tsx
// bad
<Field.Root>
  <Field.Control type="email" placeholder="you@example.com" />
  <Field.Error />
</Field.Root>

// good
<Field.Root>
  <Field.Label>Email</Field.Label>
  <Field.Control type="email" placeholder="you@example.com" />
  <Field.Error />
</Field.Root>
```

### react-doctor/data-table-requires-accessible-name

Require data tables to have an accessible name via `<caption>`, `aria-label`, or `aria-labelledby`. Severity: `warn`.

```tsx
// bad
<table>
  <tr><th>Name</th><th>Price</th></tr>
</table>

// good
<table aria-label="Product prices">
  <tr><th>Name</th><th>Price</th></tr>
</table>
```

### react-doctor/details-requires-summary

Require `<details>` elements to contain a `<summary>` child. Severity: `warn`.

```tsx
// bad
<details>
  <p>Shipping takes 3 to 5 days.</p>
</details>

// good
<details>
  <summary>Shipping info</summary>
  <p>Shipping takes 3 to 5 days.</p>
</details>
```

### react-doctor/dialog-has-accessible-name

Require dialogs to have an accessible name via `aria-label` or `aria-labelledby`. Severity: `warn`.

```tsx
// bad
<div role="dialog">…</div>

// good
<div role="dialog" aria-labelledby="dialog-title">
  <h2 id="dialog-title">Confirm deletion</h2>
</div>
```

### react-doctor/empty-table-header

Disallow empty `<th>` elements in table headers. Severity: `warn`.

```tsx
// bad
<tr><th></th><th>Price</th></tr>

// good
<tr><th>Name</th><th>Price</th></tr>
```

### react-doctor/fieldset-requires-legend

Require `<fieldset>` elements to contain a `<legend>`. Severity: `warn`.

```tsx
// bad
<fieldset>
  <input type="radio" name="plan" /> Basic
</fieldset>

// good
<fieldset>
  <legend>Plan</legend>
  <input type="radio" name="plan" /> Basic
</fieldset>
```

### react-doctor/html-xml-lang-mismatch

Require `lang` and `xml:lang` attributes on `<html>` to match. Severity: `warn`.

```tsx
// bad
<html lang="en" xml:lang="fr" />

// good
<html lang="en" xml:lang="en" />
```

### react-doctor/iframe-title-unique

Require each `<iframe>` title to be unique within the page. Severity: `warn`.

```tsx
// bad
<iframe title="Embedded content" src="/map" />
<iframe title="Embedded content" src="/video" />

// good
<iframe title="Store location map" src="/map" />
<iframe title="Product demo video" src="/video" />
```

### react-doctor/loading-action-preserves-trigger

Require the control that triggered an async action to stay rendered in a loading state instead of being swapped out. Severity: `warn`.

```tsx
// bad
{
  isSaving ? <Spinner /> : <button onClick={save}>Save</button>;
}

// good
<button onClick={save} disabled={isSaving}>
  {isSaving ? <Spinner /> : null} Save
</button>;
```

### react-doctor/no-all-caps-body-text

Disallow all-caps styling on body text. Severity: `warn`.

```tsx
// bad
<p style={{ textTransform: "uppercase" }}>Read our full terms of service.</p>

// good
<p>Read our full terms of service.</p>
```

### react-doctor/no-arbitrary-px-font-size

Disallow arbitrary pixel font sizes; use relative units or scale tokens. Severity: `warn`.

```tsx
// bad
<p style={{ fontSize: "13px" }}>Details</p>

// good
<p style={{ fontSize: "0.875rem" }}>Details</p>
```

### react-doctor/no-aria-hidden-on-body

Disallow `aria-hidden` on the `<body>` element. Severity: `error`.

```tsx
// bad
<body aria-hidden="true">…</body>

// good
<body>…</body>
```

### react-doctor/no-aria-invalid-without-description

Require inputs marked `aria-invalid` to reference an error description. Severity: `warn`.

```tsx
// bad
<input aria-invalid="true" />

// good
<input aria-invalid="true" aria-describedby="email-error" />
<p id="email-error">Enter a valid email address.</p>
```

### react-doctor/no-assertive-status

Disallow `aria-live="assertive"` or `role="alert"` for non-critical status updates. Severity: `warn`.

```tsx
// bad
<div role="alert">3 results found</div>

// good
<div role="status">3 results found</div>
```

### react-doctor/no-autoplay-without-muted

Disallow autoplaying media that is not muted. Severity: `warn`.

```tsx
// bad
<video autoPlay src="/intro.mp4" />

// good
<video autoPlay muted src="/intro.mp4" />
```

### react-doctor/no-blocked-paste

Disallow blocking paste on inputs. Severity: `error`.

```tsx
// bad
<input onPaste={(e) => e.preventDefault()} />

// good
<input />
```

### react-doctor/no-controlled-selection-focus-effect

Disallow effects that move focus in response to controlled selection changes. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  itemRefs.current[selectedIndex]?.focus();
}, [selectedIndex]);

// good
const handleKeyDown = (e) => {
  if (e.key === "ArrowDown") itemRefs.current[selectedIndex + 1]?.focus();
};
```

### react-doctor/no-cramped-container-padding

Disallow containers with padding too small for their content. Severity: `warn`.

```tsx
// bad
<div style={{ padding: "1px", border: "1px solid" }}>Card content</div>

// good
<div style={{ padding: "16px", border: "1px solid" }}>Card content</div>
```

### react-doctor/no-crushed-letter-spacing

Disallow negative letter spacing that crushes text legibility. Severity: `warn`.

```tsx
// bad
<p style={{ letterSpacing: "-0.1em" }}>Terms and conditions</p>

// good
<p style={{ letterSpacing: "normal" }}>Terms and conditions</p>
```

### react-doctor/no-duplicate-static-id-reference

Disallow multiple rendered elements sharing the same static `id` referenced by ARIA attributes. Severity: `error`.

```tsx
// bad
{
  items.map((item) => <input key={item.id} id="field" aria-describedby="hint" />);
}

// good
{
  items.map((item) => (
    <input key={item.id} id={`field-${item.id}`} aria-describedby={`hint-${item.id}`} />
  ));
}
```

### react-doctor/no-focus-in-animation-completion-handler

Disallow moving focus inside animation completion handlers. Severity: `warn`.

```tsx
// bad
<div onAnimationEnd={() => inputRef.current?.focus()} />;

// good
useEffect(() => {
  if (isOpen) inputRef.current?.focus();
}, [isOpen]);
```

### react-doctor/no-focusable-content-in-aria-hidden

Disallow focusable elements inside `aria-hidden` containers. Severity: `warn`.

```tsx
// bad
<div aria-hidden="true">
  <button>Close</button>
</div>

// good
<div aria-hidden="true" inert="">
  <button tabIndex={-1}>Close</button>
</div>
```

### react-doctor/no-focusable-content-in-role-text

Disallow focusable elements inside containers with `role="text"`. Severity: `warn`.

```tsx
// bad
<span role="text">
  Read the <a href="/terms">terms</a>
</span>

// good
<span>
  Read the <a href="/terms">terms</a>
</span>
```

### react-doctor/no-hover-only-reveal

Disallow revealing interactive content on hover only, without a focus or keyboard equivalent. Severity: `warn`.

```tsx
// bad
<div className="group">
  <button className="opacity-0 group-hover:opacity-100">Delete</button>
</div>

// good
<div className="group">
  <button className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100">Delete</button>
</div>
```

### react-doctor/no-inert-pointer-affordance

Disallow pointer affordances like `cursor: pointer` on non-interactive elements. Severity: `warn`.

```tsx
// bad
<div style={{ cursor: "pointer" }} onClick={open}>Open</div>

// good
<button onClick={open}>Open</button>
```

### react-doctor/no-invalid-progress-range

Disallow progress values outside the declared min/max range. Severity: `error`.

```tsx
// bad
<div role="progressbar" aria-valuenow={150} aria-valuemin={0} aria-valuemax={100} />

// good
<div role="progressbar" aria-valuenow={75} aria-valuemin={0} aria-valuemax={100} />
```

### react-doctor/no-invisible-focus-control

Disallow focusable controls that are visually hidden while remaining in the tab order. Severity: `warn`.

```tsx
// bad
<button style={{ opacity: 0 }}>Submit</button>

// good
<button style={{ opacity: 0 }} tabIndex={-1} aria-hidden="true">Submit</button>
```

### react-doctor/no-low-contrast-inline-style

Disallow inline styles with insufficient text contrast. Severity: `warn`.

```tsx
// bad
<p style={{ color: "#bbbbbb", background: "#ffffff" }}>Notice</p>

// good
<p style={{ color: "#444444", background: "#ffffff" }}>Notice</p>
```

### react-doctor/no-multiple-main-landmarks

Disallow more than one `<main>` landmark per page. Severity: `warn`.

```tsx
// bad
<main>Primary content</main>
<main>Secondary content</main>

// good
<main>Primary content</main>
<section aria-label="Related">Secondary content</section>
```

### react-doctor/no-multiple-unlabeled-navigation-landmarks

Require multiple navigation landmarks on a page to have distinguishing labels. Severity: `warn`.

```tsx
// bad
<nav>…</nav>
<nav>…</nav>

// good
<nav aria-label="Primary">…</nav>
<nav aria-label="Footer">…</nav>
```

### react-doctor/no-nonresizable-textarea

Disallow disabling resize on textareas. Severity: `warn`.

```tsx
// bad
<textarea style={{ resize: "none" }} />

// good
<textarea style={{ resize: "vertical" }} />
```

### react-doctor/no-overwide-text-measure

Disallow text containers wider than a readable line length. Severity: `warn`.

```tsx
// bad
<p style={{ maxWidth: "1200px" }}>Long article paragraph…</p>

// good
<p style={{ maxWidth: "65ch" }}>Long article paragraph…</p>
```

### react-doctor/no-placeholder-only-field

Disallow using a placeholder as the only label for a form field. Severity: `warn`.

```tsx
// bad
<input placeholder="Email" />

// good
<label htmlFor="email">Email</label>
<input id="email" placeholder="name@example.com" />
```

### react-doctor/no-pointer-disabled-enabled-control

Disallow `pointer-events: none` on controls that are still enabled and focusable. Severity: `warn`.

```tsx
// bad
<button style={{ pointerEvents: "none" }}>Save</button>

// good
<button disabled>Save</button>
```

### react-doctor/no-presentation-role-conflict

Disallow `role="presentation"` or `role="none"` on elements with ARIA attributes or interactivity. Severity: `warn`.

```tsx
// bad
<img role="presentation" alt="Company logo" />

// good
<img role="presentation" alt="" />
```

### react-doctor/no-reduced-motion-content-removal

Disallow hiding content entirely under `prefers-reduced-motion` instead of reducing its motion. Severity: `warn`.

```tsx
// bad
<div className="motion-reduce:hidden animate-fade-in">Announcement</div>

// good
<div className="motion-reduce:animate-none animate-fade-in">Announcement</div>
```

### react-doctor/no-responsive-hidden-accessible-name

Disallow hiding a control's only accessible name at some breakpoints. Severity: `warn`.

```tsx
// bad
<button>
  <TrashIcon />
  <span className="hidden md:inline">Delete</span>
</button>

// good
<button aria-label="Delete">
  <TrashIcon />
  <span className="hidden md:inline">Delete</span>
</button>
```

### react-doctor/no-server-side-image-map

Disallow server-side image maps. Severity: `warn`.

```tsx
// bad
<a href="/map"><img src="/regions.png" ismap /></a>

// good
<img src="/regions.png" useMap="#regions" />
```

### react-doctor/no-skipped-heading-level

Disallow skipping heading levels. Severity: `warn`.

```tsx
// bad
<h1>Dashboard</h1>
<h3>Recent activity</h3>

// good
<h1>Dashboard</h1>
<h2>Recent activity</h2>
```

### react-doctor/no-small-form-control-text

Disallow form control text smaller than a legible size. Severity: `warn`.

```tsx
// bad
<input style={{ fontSize: "11px" }} />

// good
<input style={{ fontSize: "16px" }} />
```

### react-doctor/no-smooth-scroll-without-reduced-motion

Disallow smooth scrolling without a `prefers-reduced-motion` gate. Severity: `warn`.

```tsx
// bad
window.scrollTo({ top: 0, behavior: "smooth" });

// good
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
```

### react-doctor/no-tight-body-leading

Disallow body text line height below a readable minimum. Severity: `warn`.

```tsx
// bad
<p style={{ lineHeight: 1.1 }}>Long paragraph of body copy…</p>

// good
<p style={{ lineHeight: 1.5 }}>Long paragraph of body copy…</p>
```

### react-doctor/no-transitioned-composite-widget-state

Disallow CSS transitions on composite widget state changes like selection or expansion. Severity: `warn`.

```tsx
// bad
<li role="option" className="transition-all" aria-selected={isSelected}>…</li>

// good
<li role="option" aria-selected={isSelected}>…</li>
```

### react-doctor/no-transitioned-focus-ring

Disallow transitioning the focus ring; focus indication must appear instantly. Severity: `warn`.

```tsx
// bad
<button className="transition-all focus-visible:ring-2">Save</button>

// good
<button className="transition-colors focus-visible:ring-2">Save</button>
```

### react-doctor/no-undersized-icon-button

Disallow icon-only buttons with hit targets smaller than the minimum size. Severity: `warn`.

```tsx
// bad
<button aria-label="Close" style={{ width: 16, height: 16 }}><XIcon /></button>

// good
<button aria-label="Close" style={{ width: 44, height: 44 }}><XIcon /></button>
```

### react-doctor/no-ungated-tailwind-animation

Require Tailwind `animate-*` classes to be gated with a `motion-reduce` variant. Severity: `warn`.

```tsx
// bad
<div className="animate-bounce">New</div>

// good
<div className="animate-bounce motion-reduce:animate-none">New</div>
```

### react-doctor/no-uninformative-aria-label

Disallow `aria-label` values that add no information, like "button" or "image". Severity: `warn`.

```tsx
// bad
<button aria-label="button"><TrashIcon /></button>

// good
<button aria-label="Delete item"><TrashIcon /></button>
```

### react-doctor/radio-input-missing-name

Require radio inputs to have a `name` so they form a group. Severity: `warn`.

```tsx
// bad
<input type="radio" value="basic" />
<input type="radio" value="pro" />

// good
<input type="radio" name="plan" value="basic" />
<input type="radio" name="plan" value="pro" />
```

### react-doctor/role-button-requires-complete-keyboard-activation

Require elements with `role="button"` to handle both Enter and Space activation. Severity: `warn`.

```tsx
// bad
<div role="button" tabIndex={0} onClick={submit}>Submit</div>

// good
<div
  role="button"
  tabIndex={0}
  onClick={submit}
  onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") submit();
  }}
>
  Submit
</div>
```

### react-doctor/shadcn-dialog-content-requires-title

Require shadcn `DialogContent`, `SheetContent`, `AlertDialogContent`, and `DrawerContent` to render their matching title part or carry an `aria-label`. Severity: `warn`.

```tsx
// bad
<DialogContent>
  <DialogHeader>
    <DialogDescription>This action cannot be undone.</DialogDescription>
  </DialogHeader>
</DialogContent>

// good
<DialogContent>
  <DialogHeader>
    <DialogTitle>Delete project?</DialogTitle>
    <DialogDescription>This action cannot be undone.</DialogDescription>
  </DialogHeader>
</DialogContent>
```

### react-doctor/shadcn-form-item-requires-label

Require a shadcn `FormItem` that wraps a `FormControl` to render a `FormLabel` or label the control with `aria-label`. Severity: `warn`.

```tsx
// bad
<FormItem>
  <FormControl>
    <Input {...field} />
  </FormControl>
  <FormMessage />
</FormItem>

// good
<FormItem>
  <FormLabel>Email</FormLabel>
  <FormControl>
    <Input {...field} />
  </FormControl>
  <FormMessage />
</FormItem>
```

### react-doctor/shadcn-icon-button-requires-label

Require icon-sized shadcn `Button` components to have an `aria-label` or visually hidden text. Severity: `warn`.

```tsx
// bad
<Button size="icon" variant="ghost">
  <TrashIcon />
</Button>

// good
<Button size="icon" variant="ghost" aria-label="Delete">
  <TrashIcon />
</Button>
```

## React Doctor: Architecture

### react-doctor/no-giant-component

Disallow components that grow beyond a maintainable size. Severity: `warn`.

```tsx
// bad
const Dashboard = () => {
  // hundreds of lines of state, effects, and JSX in one component
};

// good
const Dashboard = () => (
  <>
    <DashboardHeader />
    <DashboardStats />
    <DashboardFeed />
  </>
);
```

### react-doctor/no-legacy-class-lifecycles

Disallow legacy class lifecycle methods like `componentWillMount` and `componentWillReceiveProps`. Severity: `error`.

```tsx
// bad
class Panel extends React.Component {
  componentWillReceiveProps(next) {
    this.setState({ value: next.value });
  }
}

// good
const Panel = ({ value }) => <div>{value}</div>;
```

### react-doctor/no-legacy-context-api

Disallow the legacy context API (`childContextTypes`, `getChildContext`, `contextTypes`). Severity: `error`.

```tsx
// bad
class Provider extends React.Component {
  getChildContext() {
    return { theme: "dark" };
  }
}

// good
const ThemeContext = React.createContext("dark");
<ThemeContext.Provider value="dark">{children}</ThemeContext.Provider>;
```

### react-doctor/no-nested-component-definition

Disallow defining a component inside another component's render. Severity: `error`.

```tsx
// bad
const List = ({ items }) => {
  const Row = ({ item }) => <li>{item.name}</li>;
  return (
    <ul>
      {items.map((i) => (
        <Row key={i.id} item={i} />
      ))}
    </ul>
  );
};

// good
const Row = ({ item }) => <li>{item.name}</li>;
const List = ({ items }) => (
  <ul>
    {items.map((i) => (
      <Row key={i.id} item={i} />
    ))}
  </ul>
);
```

### react-doctor/no-react-dom-deprecated-apis

Disallow deprecated ReactDOM APIs like `render` and `hydrate`. Severity: `warn`.

```tsx
// bad
ReactDOM.render(<App />, document.getElementById("root"));

// good
createRoot(document.getElementById("root")).render(<App />);
```

### react-doctor/no-react19-deprecated-apis

Disallow APIs removed or deprecated in React 19, like `defaultProps` on functions and string refs. Severity: `warn`.

```tsx
// bad
const Badge = ({ label }) => <span>{label}</span>;
Badge.defaultProps = { label: "New" };

// good
const Badge = ({ label = "New" }) => <span>{label}</span>;
```

### react-doctor/no-render-in-render

Disallow calling a component as a plain function inside render. Severity: `warn`.

```tsx
// bad
<div>{Header({ title })}</div>

// good
<div><Header title={title} /></div>
```

### react-doctor/prefer-module-scope-pure-function

Prefer moving pure functions that use no component state to module scope. Severity: `warn`.

```tsx
// bad
const Price = ({ cents }) => {
  const format = (n) => `$${(n / 100).toFixed(2)}`;
  return <span>{format(cents)}</span>;
};

// good
const format = (n) => `$${(n / 100).toFixed(2)}`;
const Price = ({ cents }) => <span>{format(cents)}</span>;
```

### react-doctor/prefer-module-scope-static-value

Prefer moving static values that never change to module scope. Severity: `warn`.

```tsx
// bad
const Menu = () => {
  const items = ["Home", "About", "Contact"];
  return <Nav items={items} />;
};

// good
const ITEMS = ["Home", "About", "Contact"];
const Menu = () => <Nav items={ITEMS} />;
```

## React Doctor: Correctness

### react-doctor/html-no-invalid-paragraph-child

Disallow block-level elements as children of `<p>`. Severity: `warn`.

```tsx
// bad
<p>Summary <div>Details</div></p>

// good
<p>Summary</p>
<div>Details</div>
```

### react-doctor/html-no-invalid-table-nesting

Disallow invalid nesting inside tables, like a `<div>` directly in a `<table>`. Severity: `warn`.

```tsx
// bad
<table><div>Row</div></table>

// good
<table><tbody><tr><td>Row</td></tr></tbody></table>
```

### react-doctor/html-no-nested-interactive

Disallow nesting interactive elements inside other interactive elements. Severity: `warn`.

```tsx
// bad
<button><a href="/docs">Docs</a></button>

// good
<a href="/docs">Docs</a>
```

### react-doctor/no-prevent-default

Disallow calling `preventDefault` where it breaks native behavior instead of using the proper alternative. Severity: `warn`.

```tsx
// bad
<a href="/docs" onClick={(e) => { e.preventDefault(); navigate("/docs"); }}>Docs</a>

// good
<Link href="/docs">Docs</Link>
```

### react-doctor/no-random-key

Disallow random values like `Math.random()` or `crypto.randomUUID()` as `key`. Severity: `error`.

```tsx
// bad
{
  items.map((item) => <Row key={Math.random()} item={item} />);
}

// good
{
  items.map((item) => <Row key={item.id} item={item} />);
}
```

### react-doctor/no-uncontrolled-input

Disallow inputs that flip between controlled and uncontrolled. Severity: `warn`.

```tsx
// bad
<input value={value} />

// good
<input value={value ?? ""} onChange={(e) => setValue(e.target.value)} />
```

### react-doctor/rendering-conditional-render

Require conditional rendering that cannot leak falsy values like `0` into the output. Severity: `warn`.

```tsx
// bad
{
  items.length && <List items={items} />;
}

// good
{
  items.length > 0 && <List items={items} />;
}
```

### react-doctor/rendering-svg-precision

Disallow excessive decimal precision in SVG path coordinates. Severity: `warn`.

```tsx
// bad
<path d="M 12.000000381469727 3.9999998211860657 L 20.00000015 12.0000004" />

// good
<path d="M 12 4 L 20 12" />
```

## React Doctor: Design and UX

### react-doctor/no-disabled-zoom

Disallow disabling user zoom in the viewport meta tag. Severity: `error`.

```tsx
// bad
<meta name="viewport" content="width=device-width, user-scalable=no" />

// good
<meta name="viewport" content="width=device-width, initial-scale=1" />
```

### react-doctor/no-gray-on-colored-background

Disallow gray text on colored backgrounds. Severity: `warn`.

```tsx
// bad
<div className="bg-blue-600 text-gray-400">Get started</div>

// good
<div className="bg-blue-600 text-blue-100">Get started</div>
```

### react-doctor/no-inline-bounce-easing

Disallow inline bounce or elastic easing curves. Severity: `warn`.

```tsx
// bad
<div style={{ transition: "transform 300ms cubic-bezier(0.68, -0.55, 0.27, 1.55)" }} />

// good
<div style={{ transition: "transform 300ms ease-out" }} />
```

### react-doctor/no-inline-exhaustive-style

Disallow sprawling inline style objects that should be extracted. Severity: `warn`.

```tsx
// bad
<div style={{ display: "flex", gap: 8, padding: 16, borderRadius: 8, background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.1)", border: "1px solid #eee" }} />

// good
<div className="card" />
```

### react-doctor/no-layout-transition-inline

Disallow inline transitions on layout properties like `width`, `height`, or `top`. Severity: `warn`.

```tsx
// bad
<div style={{ transition: "width 200ms" }} />

// good
<div style={{ transition: "transform 200ms" }} />
```

### react-doctor/no-long-transition-duration

Disallow transition durations long enough to feel sluggish. Severity: `warn`.

```tsx
// bad
<div style={{ transition: "opacity 2000ms" }} />

// good
<div style={{ transition: "opacity 200ms" }} />
```

### react-doctor/no-outline-none

Disallow removing the focus outline without providing a visible replacement. Severity: `warn`.

```tsx
// bad
<button style={{ outline: "none" }}>Save</button>

// good
<button className="focus-visible:ring-2">Save</button>
```

### react-doctor/no-tiny-text

Disallow text smaller than a legible minimum size. Severity: `warn`.

```tsx
// bad
<span style={{ fontSize: "9px" }}>Terms apply</span>

// good
<span style={{ fontSize: "12px" }}>Terms apply</span>
```

### react-doctor/prefer-dvh-over-vh

Require dynamic viewport units (`dvh`) instead of `vh` for full-height layouts. Severity: `warn`. Upstream files it with the visual-taste rules, but it is a layout bug: `100vh` is taller than the visible viewport on mobile browsers whose toolbars collapse, so full-height screens clip their bottom edge.

```tsx
// bad
<main className="h-screen">{children}</main>

// good
<main className="h-dvh">{children}</main>
```

## React Doctor: Bugs

### react-doctor/base-ui-tabs-tab-requires-list

Require Base UI `Tabs.Tab` components to be rendered inside `Tabs.List`. Severity: `warn`.

```tsx
// bad
<Tabs.Root>
  <Tabs.Tab value="profile">Profile</Tabs.Tab>
  <Tabs.Panel value="profile">…</Tabs.Panel>
</Tabs.Root>

// good
<Tabs.Root>
  <Tabs.List>
    <Tabs.Tab value="profile">Profile</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panel value="profile">…</Tabs.Panel>
</Tabs.Root>
```

### react-doctor/class-component-missing-component-will-unmount-teardown

Require class components that set up subscriptions or timers in `componentDidMount` to tear them down in `componentWillUnmount`. Severity: `warn`.

```tsx
// bad
componentDidMount() {
  window.addEventListener("resize", this.onResize);
}

// good
componentDidMount() {
  window.addEventListener("resize", this.onResize);
}
componentWillUnmount() {
  window.removeEventListener("resize", this.onResize);
}
```

### react-doctor/debounce-no-cleanup

Require debounced functions created in effects or handlers to be cancelled on cleanup. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  const search = debounce(fetchResults, 300);
  input.addEventListener("input", search);
}, []);

// good
useEffect(() => {
  const search = debounce(fetchResults, 300);
  input.addEventListener("input", search);
  return () => search.cancel();
}, []);
```

### react-doctor/effect-listener-cleanup-mismatch

Require effect cleanup to remove the same event type that was added. Severity: `error`.

```tsx
// bad
useEffect(() => {
  window.addEventListener("scroll", onScroll);
  return () => window.removeEventListener("resize", onScroll);
}, []);

// good
useEffect(() => {
  window.addEventListener("scroll", onScroll);
  return () => window.removeEventListener("scroll", onScroll);
}, []);
```

### react-doctor/effect-listener-cleanup-reference-mismatch

Require `removeEventListener` in cleanup to receive the same function reference passed to `addEventListener`. Severity: `error`.

```tsx
// bad
useEffect(() => {
  window.addEventListener("scroll", () => update());
  return () => window.removeEventListener("scroll", () => update());
}, []);

// good
useEffect(() => {
  const onScroll = () => update();
  window.addEventListener("scroll", onScroll);
  return () => window.removeEventListener("scroll", onScroll);
}, []);
```

### react-doctor/effect-observer-needs-disconnect

Require observers created in effects (IntersectionObserver, ResizeObserver, MutationObserver) to be disconnected in cleanup. Severity: `error`.

```tsx
// bad
useEffect(() => {
  const observer = new ResizeObserver(onResize);
  observer.observe(ref.current);
}, []);

// good
useEffect(() => {
  const observer = new ResizeObserver(onResize);
  observer.observe(ref.current);
  return () => observer.disconnect();
}, []);
```

### react-doctor/effect-raf-loop-needs-cancel

Require `requestAnimationFrame` loops started in effects to be cancelled in cleanup. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  const loop = () => {
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, []);

// good
useEffect(() => {
  let id: number;
  const loop = () => {
    draw();
    id = requestAnimationFrame(loop);
  };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
}, []);
```

### react-doctor/effect-remove-listener-inline-handler

Disallow passing an inline function to `removeEventListener`, which never matches the added handler. Severity: `error`.

```tsx
// bad
useEffect(() => {
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", (e) => onKey(e));
}, []);

// good
useEffect(() => {
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}, []);
```

### react-doctor/form-control-requires-name

Require form controls inside a `<form>` to have a `name` attribute so their values submit. Severity: `warn`.

```tsx
// bad
<form>
  <input type="email" />
</form>

// good
<form>
  <input type="email" name="email" />
</form>
```

### react-doctor/hook-import-rename-loses-use-prefix

Disallow renaming an imported hook to a name without the `use` prefix, which breaks the Rules of Hooks lint. Severity: `warn`.

```ts
// bad
import { useAuth as auth } from "./auth";

// good
import { useAuth } from "./auth";
```

### react-doctor/html-label-has-single-control

Require a `<label>` to wrap or reference exactly one form control. Severity: `warn`.

```tsx
// bad
<label>
  Name <input name="first" /> <input name="last" />
</label>

// good
<label>
  First name <input name="first" />
</label>
```

### react-doctor/html-no-nested-form

Disallow nesting a `<form>` inside another `<form>`. Severity: `warn`.

```tsx
// bad
<form onSubmit={save}>
  <form onSubmit={search}><input name="q" /></form>
</form>

// good
<form onSubmit={save}>
  <input name="q" />
</form>
```

### react-doctor/jsx-numeric-and-leaked-render

Disallow `{count && <X />}` conditional rendering with a numeric operand, which renders a literal `0`. Severity: `warn`.

```tsx
// bad
{
  items.length && <List items={items} />;
}

// good
{
  items.length > 0 && <List items={items} />;
}
```

### react-doctor/nextjs-async-dynamic-api-not-awaited

Require awaiting Next.js async dynamic APIs like `cookies()`, `headers()`, and `params`. Severity: `error`.

```ts
// bad
const store = cookies();
const theme = store.get("theme");

// good
const store = await cookies();
const theme = store.get("theme");
```

### react-doctor/nextjs-metadata-url-consistency

Require URLs in Next.js metadata to be consistent with `metadataBase` and each other. Severity: `warn`.

```ts
// bad
export const metadata = {
  metadataBase: new URL("https://example.com"),
  openGraph: { url: "https://other-site.com/page" },
};

// good
export const metadata = {
  metadataBase: new URL("https://example.com"),
  openGraph: { url: "/page" },
};
```

### react-doctor/no-arithmetic-on-optional-chained-operand

Disallow arithmetic on an optional-chained expression, which yields `NaN` when the chain is undefined. Severity: `warn`.

```ts
// bad
const total = cart?.items.length * price;

// good
const total = (cart?.items.length ?? 0) * price;
```

### react-doctor/no-array-find-result-member-access-without-guard

Disallow accessing members on an `Array.prototype.find` result without checking for `undefined`. Severity: `warn`.

```ts
// bad
const name = users.find((u) => u.id === id).name;

// good
const user = users.find((u) => u.id === id);
const name = user ? user.name : "";
```

### react-doctor/no-array-index-deref-without-bounds-or-empty-guard

Disallow dereferencing an array index without a bounds or emptiness check. Severity: `warn`.

```ts
// bad
const first = rows[0].id;

// good
const first = rows.length > 0 ? rows[0].id : null;
```

### react-doctor/no-async-effect-callback

Disallow passing an async function directly to `useEffect`. Severity: `warn`.

```tsx
// bad
useEffect(async () => {
  await loadData();
}, []);

// good
useEffect(() => {
  const run = async () => {
    await loadData();
  };
  void run();
}, []);
```

### react-doctor/no-async-event-handler-without-reentry-guard

Require async event handlers to guard against re-entry while a previous invocation is still pending. Severity: `warn`.

```tsx
// bad
const handleSubmit = async () => {
  await api.save(form);
};

// good
const handleSubmit = async () => {
  if (saving) return;
  setSaving(true);
  try {
    await api.save(form);
  } finally {
    setSaving(false);
  }
};
```

### react-doctor/no-boolean-toggle-without-functional-update

Require boolean state toggles to use the functional updater form. Severity: `warn`.

```tsx
// bad
setOpen(!open);

// good
setOpen((prev) => !prev);
```

### react-doctor/no-broken-image-source

Disallow `img` sources that are empty strings or obviously invalid values. Severity: `warn`.

```tsx
// bad
<img src="" alt="Avatar" />

// good
<img src={avatarUrl || fallbackAvatar} alt="Avatar" />
```

### react-doctor/no-call-component-as-function

Disallow calling a component as a plain function instead of rendering it as JSX. Severity: `warn`.

```tsx
// bad
return <div>{Header({ title })}</div>;

// good
return (
  <div>
    <Header title={title} />
  </div>
);
```

### react-doctor/no-clipped-overlay

Disallow rendering overlays like dropdowns or tooltips inside containers with `overflow: hidden` that clip them. Severity: `warn`.

```tsx
// bad
<div className="overflow-hidden">
  <Tooltip content="Info" />
</div>

// good
<div>
  <Tooltip content="Info" />
</div>
```

### react-doctor/no-collapse-request-error-to-empty-state

Disallow collapsing a failed request into an empty-data state instead of surfacing the error. Severity: `warn`.

```tsx
// bad
fetch("/api/items")
  .then((r) => r.json())
  .catch(() => setItems([]));

// good
fetch("/api/items")
  .then((r) => r.json())
  .then(setItems)
  .catch(() => setError("Failed to load items"));
```

### react-doctor/no-collapsed-literal-or-chain-as-value

Disallow `||` fallbacks that collapse meaningful falsy values like `0` or `""`. Severity: `warn`.

```ts
// bad
const quantity = input.quantity || 1;

// good
const quantity = input.quantity ?? 1;
```

### react-doctor/no-controlled-input-value-without-state-update

Disallow a controlled input `value` without an `onChange` handler that updates state. Severity: `warn`.

```tsx
// bad
<input value={name} />

// good
<input value={name} onChange={(e) => setName(e.target.value)} />
```

### react-doctor/no-create-object-url-in-render

Disallow calling `URL.createObjectURL` during render, which leaks a new blob URL every render. Severity: `warn`.

```tsx
// bad
return <img src={URL.createObjectURL(file)} alt="Preview" />;

// good
const url = useMemo(() => URL.createObjectURL(file), [file]);
useEffect(() => () => URL.revokeObjectURL(url), [url]);
return <img src={url} alt="Preview" />;
```

### react-doctor/no-create-ref-in-function-component

Disallow `createRef` in function components; use `useRef` instead. Severity: `warn`.

```tsx
// bad
const inputRef = createRef<HTMLInputElement>();

// good
const inputRef = useRef<HTMLInputElement>(null);
```

### react-doctor/no-deprecated-keyboard-event-keycode-which

Disallow the deprecated `keyCode` and `which` properties on keyboard events; use `key`. Severity: `warn`.

```tsx
// bad
if (event.keyCode === 13) submit();

// good
if (event.key === "Enter") submit();
```

### react-doctor/no-effect-wrapper-discards-callback-cleanup-return

Disallow effect wrappers that swallow the cleanup function returned by the wrapped callback. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  wrap(() => subscribe());
}, []);

// good
useEffect(() => {
  const unsubscribe = subscribe();
  return unsubscribe;
}, []);
```

### react-doctor/no-enter-submit-without-ime-composition-guard

Require Enter-to-submit key handlers to ignore keydown events fired during IME composition. Severity: `warn`.

```tsx
// bad
const handleKeyDown = (e: React.KeyboardEvent) => {
  if (e.key === "Enter") submit();
};

// good
const handleKeyDown = (e: React.KeyboardEvent) => {
  if (e.key === "Enter" && !e.nativeEvent.isComposing) submit();
};
```

### react-doctor/no-fetch-response-used-without-status-check

Require checking `response.ok` or status before consuming a fetch response body. Severity: `warn`.

```ts
// bad
const res = await fetch("/api/user");
const user = await res.json();

// good
const res = await fetch("/api/user");
if (!res.ok) throw new Error(`Request failed: ${res.status}`);
const user = await res.json();
```

### react-doctor/no-fill-map-element-as-key

Disallow using the element of `Array(n).fill(x).map` as a React key, since every element is identical. Severity: `warn`.

```tsx
// bad
{
  Array(3)
    .fill(0)
    .map((n) => <Skeleton key={n} />);
}

// good
{
  Array.from({ length: 3 }, (_, i) => <Skeleton key={i} />);
}
```

### react-doctor/no-fixed-inside-transformed-ancestor

Disallow `position: fixed` elements inside a transformed ancestor, where fixed positioning silently breaks. Severity: `warn`.

```tsx
// bad
<div style={{ transform: "translateX(10px)" }}>
  <div style={{ position: "fixed", top: 0 }}>Banner</div>
</div>

// good
<div style={{ transform: "translateX(10px)" }}>Content</div>
<div style={{ position: "fixed", top: 0 }}>Banner</div>
```

### react-doctor/no-floating-then-in-jsx-handler

Disallow floating `.then()` chains in JSX event handlers without error handling. Severity: `warn`.

```tsx
// bad
<button onClick={() => save().then(refresh)}>Save</button>

// good
<button onClick={() => save().then(refresh).catch(showError)}>Save</button>
```

### react-doctor/no-hydration-branch-on-browser-global

Disallow branching render output on browser globals like `window`, which causes hydration mismatches. Severity: `error`.

```tsx
// bad
return typeof window !== "undefined" ? <Widget /> : null;

// good
const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);
return mounted ? <Widget /> : null;
```

### react-doctor/no-impure-call-at-module-scope

Disallow impure calls with side effects at module scope. Severity: `warn`.

```ts
// bad
const sessionId = crypto.randomUUID();

// good
const getSessionId = () => crypto.randomUUID();
```

### react-doctor/no-impure-state-updater

Disallow impure calls like `Date.now()` or `Math.random()` inside state updater functions. Severity: `error`.

```tsx
// bad
setItems((prev) => [...prev, { id: Math.random() }]);

// good
const id = crypto.randomUUID();
setItems((prev) => [...prev, { id }]);
```

### react-doctor/no-indeterminate-attribute

Disallow setting `indeterminate` as a JSX attribute; it is a DOM property and must be set via a ref. Severity: `warn`.

```tsx
// bad
<input type="checkbox" indeterminate />

// good
<input type="checkbox" ref={(el) => { if (el) el.indeterminate = true; }} />
```

### react-doctor/no-inert-sticky-position

Disallow `position: sticky` on elements where it cannot work, such as inside `overflow: hidden` containers or without an offset. Severity: `warn`.

```tsx
// bad
<div className="overflow-hidden">
  <header style={{ position: "sticky" }}>Title</header>
</div>

// good
<div>
  <header style={{ position: "sticky", top: 0 }}>Title</header>
</div>
```

### react-doctor/no-loading-flag-reset-outside-finally

Require loading flags set before an async call to be reset in a `finally` block. Severity: `warn`.

```ts
// bad
setLoading(true);
await api.save(form);
setLoading(false);

// good
setLoading(true);
try {
  await api.save(form);
} finally {
  setLoading(false);
}
```

### react-doctor/no-locale-format-in-render

Disallow locale-sensitive formatting calls in render without memoization or a stable formatter. Severity: `warn`.

```tsx
// bad
return <span>{new Intl.NumberFormat("en-US").format(price)}</span>;

// good
const formatter = useMemo(() => new Intl.NumberFormat("en-US"), []);
return <span>{formatter.format(price)}</span>;
```

### react-doctor/no-match-media-in-state-initializer

Disallow calling `window.matchMedia` in a `useState` initializer, which breaks SSR and never updates. Severity: `warn`.

```tsx
// bad
const [isDark] = useState(window.matchMedia("(prefers-color-scheme: dark)").matches);

// good
const [isDark, setIsDark] = useState(false);
useEffect(() => {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  setIsDark(mq.matches);
}, []);
```

### react-doctor/no-mixed-srcset-descriptors

Disallow mixing width (`w`) and density (`x`) descriptors in a single `srcset`. Severity: `warn`.

```tsx
// bad
<img srcSet="a.jpg 1x, b.jpg 800w" alt="" />

// good
<img srcSet="a.jpg 400w, b.jpg 800w" sizes="100vw" alt="" />
```

### react-doctor/no-mutate-queried-dom-node-in-component

Disallow mutating DOM nodes obtained via document queries inside a component instead of using refs and state. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  document.querySelector(".title")!.textContent = title;
}, [title]);

// good
return <h1 className="title">{title}</h1>;
```

### react-doctor/no-mutate-then-set-or-return-same-reference

Disallow mutating an object or array and then setting or returning the same reference, which skips re-renders. Severity: `warn`.

```tsx
// bad
items.push(newItem);
setItems(items);

// good
setItems([...items, newItem]);
```

### react-doctor/no-mutating-array-method-on-prop-or-hook-result

Disallow mutating array methods like `sort` or `reverse` on props or hook results. Severity: `warn`.

```tsx
// bad
const sorted = props.items.sort(byName);

// good
const sorted = [...props.items].sort(byName);
```

### react-doctor/no-non-literal-selector-query-without-try-catch

Require wrapping `querySelector` calls with non-literal selectors in try/catch, since invalid selectors throw. Severity: `warn`.

```ts
// bad
const el = document.querySelector(userSelector);

// good
let el: Element | null = null;
try {
  el = document.querySelector(userSelector);
} catch {
  el = null;
}
```

### react-doctor/no-non-null-assertion-on-maybe-undefined-result

Disallow non-null assertions on results that can legitimately be undefined, such as `find` or map lookups. Severity: `warn`.

```ts
// bad
const user = users.find((u) => u.id === id)!;

// good
const user = users.find((u) => u.id === id);
if (!user) throw new Error(`User ${id} not found`);
```

### react-doctor/no-nondeterministic-id-value-in-render-body

Disallow generating ids with `Math.random()` or `Date.now()` in the render body; use `useId` or a stable id. Severity: `warn`.

```tsx
// bad
const id = `field-${Math.random()}`;
return <input id={id} />;

// good
const id = useId();
return <input id={id} />;
```

### react-doctor/no-nullish-coalescing-arithmetic-precedence

Disallow mixing `??` with arithmetic operators without parentheses. Severity: `warn`.

```ts
// bad
const total = base ?? 0 + tax;

// good
const total = (base ?? 0) + tax;
```

### react-doctor/no-object-keys-values-entries-on-maybe-undefined

Disallow calling `Object.keys`, `Object.values`, or `Object.entries` on a value that may be undefined. Severity: `warn`.

```ts
// bad
const keys = Object.keys(config?.options);

// good
const keys = Object.keys(config?.options ?? {});
```

### react-doctor/no-object-or-array-coerced-to-string-in-template-literal

Disallow interpolating objects or arrays into template literals, which coerces to `[object Object]`. Severity: `warn`.

```ts
// bad
const message = `Payload: ${payload}`;

// good
const message = `Payload: ${JSON.stringify(payload)}`;
```

### react-doctor/no-passive-request-owner-ref

Require async requests in components to track an owner or abort ref so stale responses are ignored. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  fetchUser(id).then(setUser);
}, [id]);

// good
useEffect(() => {
  let active = true;
  fetchUser(id).then((u) => {
    if (active) setUser(u);
  });
  return () => {
    active = false;
  };
}, [id]);
```

### react-doctor/no-predicate-function-reference-in-boolean-position

Disallow using a predicate function reference in a boolean position instead of calling it. Severity: `warn`.

```tsx
// bad
{
  isAdmin && <AdminPanel />;
}

// good
{
  isAdmin() && <AdminPanel />;
}
```

### react-doctor/no-promise-then-side-effect-in-effect-without-catch

Require `.then()` chains with side effects inside effects to have a `.catch()`. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  loadItems().then(setItems);
}, []);

// good
useEffect(() => {
  loadItems()
    .then(setItems)
    .catch(() => setError("Failed to load"));
}, []);
```

### react-doctor/no-prop-callback-in-render

Disallow calling a callback prop during render instead of from an event or effect. Severity: `error`.

```tsx
// bad
const Item = ({ onSelect }: Props) => {
  onSelect();
  return <li>Item</li>;
};

// good
const Item = ({ onSelect }: Props) => {
  return <li onClick={onSelect}>Item</li>;
};
```

### react-doctor/no-ref-current-in-render

Disallow reading or writing `ref.current` during render. Severity: `error`.

```tsx
// bad
return <div>{widthRef.current}</div>;

// good
useEffect(() => {
  setWidth(widthRef.current);
}, []);
return <div>{width}</div>;
```

### react-doctor/no-set-state-after-await-in-effect

Disallow calling setState after an `await` in an effect without checking the effect is still mounted. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  (async () => {
    const data = await load();
    setData(data);
  })();
}, []);

// good
useEffect(() => {
  let active = true;
  (async () => {
    const data = await load();
    if (active) setData(data);
  })();
  return () => {
    active = false;
  };
}, []);
```

### react-doctor/no-side-effect-in-state-updater-function

Disallow side effects like setState calls or mutations inside a state updater function. Severity: `warn`.

```tsx
// bad
setCount((prev) => {
  logEvent("increment");
  return prev + 1;
});

// good
logEvent("increment");
setCount((prev) => prev + 1);
```

### react-doctor/no-spread-props-over-defaults-clobbers-with-undefined

Disallow spreading props after defaults when the spread can overwrite defaults with `undefined`. Severity: `warn`.

```tsx
// bad
const config = { size: "md", ...props };

// good
const config = { size: props.size ?? "md" };
```

### react-doctor/no-stale-timer-ref

Disallow timer refs that are overwritten without clearing the previous timer, leaking stale timers. Severity: `warn`.

```tsx
// bad
timerRef.current = setTimeout(fire, 1000);

// good
if (timerRef.current) clearTimeout(timerRef.current);
timerRef.current = setTimeout(fire, 1000);
```

### react-doctor/no-string-false-on-boolean-attribute

Disallow passing the string `"false"` to a boolean attribute, where it is truthy. Severity: `warn`.

```tsx
// bad
<input disabled="false" />

// good
<input disabled={false} />
```

### react-doctor/no-unescaped-dynamic-string-in-regexp

Disallow building a RegExp from a dynamic string without escaping special characters. Severity: `warn`.

```ts
// bad
const re = new RegExp(userInput);

// good
const re = new RegExp(escapeRegExp(userInput));
```

### react-doctor/no-unguarded-browser-global-at-module-scope

Disallow accessing browser globals like `window` at module scope without an environment guard. Severity: `warn`.

```ts
// bad
const width = window.innerWidth;

// good
const width = typeof window !== "undefined" ? window.innerWidth : 0;
```

### react-doctor/no-unguarded-browser-global-in-render-or-hook-init

Disallow accessing browser globals during render or hook initialization without a guard. Severity: `warn`. Downgraded from its upstream "error". The rule reports any browser-global read on a render path, but a component behind `dynamic(…, { ssr: false })` and an app with no server render at all are both correct as written, and neither is visible from the file the rule inspects.

```tsx
// bad
const [width, setWidth] = useState(window.innerWidth);

// good
const [width, setWidth] = useState(0);
useEffect(() => setWidth(window.innerWidth), []);
```

### react-doctor/no-unguarded-numeric-input-parse

Require guarding parsed numeric input against `NaN` before use. Severity: `warn`.

```ts
// bad
const age = parseInt(input.value, 10);
setAge(age);

// good
const age = parseInt(input.value, 10);
if (!Number.isNaN(age)) setAge(age);
```

### react-doctor/no-unguarded-throwing-parse-call

Require wrapping throwing parse calls like `new URL()` or `decodeURIComponent` in try/catch. Severity: `warn`.

```ts
// bad
const url = new URL(input);

// good
let url: URL | null = null;
try {
  url = new URL(input);
} catch {
  url = null;
}
```

### react-doctor/no-unowned-async-error-clear

Disallow clearing a shared error state from an async callback that may no longer own it. Severity: `warn`.

```tsx
// bad
const handleRetry = async () => {
  await refetch();
  setError(null);
};

// good
const handleRetry = async () => {
  const requestId = ++requestIdRef.current;
  await refetch();
  if (requestId === requestIdRef.current) setError(null);
};
```

### react-doctor/no-unsafe-json-parse

Require wrapping `JSON.parse` of untrusted input in try/catch or a safe parser. Severity: `warn`.

```ts
// bad
const settings = JSON.parse(localStorage.getItem("settings")!);

// good
let settings = defaultSettings;
try {
  settings = JSON.parse(localStorage.getItem("settings") ?? "{}");
} catch {}
```

### react-doctor/no-whole-object-default-losing-per-key-defaults

Disallow defaulting a whole object with `??` or `||` in a way that drops per-key defaults when a partial object is provided. Severity: `warn`.

```ts
// bad
const config = userConfig ?? { retries: 3, timeout: 5000 };

// good
const config = { retries: 3, timeout: 5000, ...userConfig };
```

### react-doctor/no-whole-object-dep-with-member-reads

Disallow depending on a whole object in a deps array when the effect only reads specific members. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  track(user.id);
}, [user]);

// good
useEffect(() => {
  track(user.id);
}, [user.id]);
```

### react-doctor/pointer-capture-needs-cancel-handler

Require components using `setPointerCapture` to handle `pointercancel` or `lostpointercapture`. Severity: `warn`.

```tsx
// bad
<div onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
     onPointerUp={endDrag} />

// good
<div onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
     onPointerUp={endDrag}
     onPointerCancel={endDrag} />
```

### react-doctor/shadcn-command-item-state-variant-requires-value

Disallow presence-only `data-[selected]:` and `data-[disabled]:` variants on cmdk command items; cmdk sets both attributes on every item, so match `=true` instead. Severity: `warn`.

```tsx
// bad
<CommandItem className="data-[selected]:bg-accent">Settings</CommandItem>

// good
<CommandItem className="data-[selected=true]:bg-accent">Settings</CommandItem>
```

### react-doctor/shadcn-input-group-no-raw-controls

Disallow raw `Input`, `Textarea`, and `Button` controls directly inside a shadcn `InputGroup`; use `InputGroupInput`, `InputGroupTextarea`, and `InputGroupButton`. Severity: `warn`.

```tsx
// bad
<InputGroup>
  <InputGroupAddon>
    <SearchIcon />
  </InputGroupAddon>
  <Input placeholder="Search" />
</InputGroup>

// good
<InputGroup>
  <InputGroupAddon>
    <SearchIcon />
  </InputGroupAddon>
  <InputGroupInput placeholder="Search" />
</InputGroup>
```

### react-doctor/shadcn-tabs-trigger-requires-list

Require shadcn `TabsTrigger` components to be wrapped in a `TabsList`. Severity: `warn`.

```tsx
// bad
<Tabs>
  <TabsTrigger value="a">A</TabsTrigger>
</Tabs>

// good
<Tabs>
  <TabsList>
    <TabsTrigger value="a">A</TabsTrigger>
  </TabsList>
</Tabs>
```

### react-doctor/tanstack-form-on-submit-requires-prevent-default

Require `<form>` submit handlers that call TanStack Form's `handleSubmit` to call `event.preventDefault()` first. Severity: `warn`.

```tsx
// bad
<form onSubmit={() => form.handleSubmit()}>…</form>

// good
<form
  onSubmit={(event) => {
    event.preventDefault();
    form.handleSubmit();
  }}
>
  …
</form>
```

### react-doctor/tanstack-table-no-unstable-data-or-columns

Disallow `useReactTable` `data` and `columns` arrays that are recreated on every render; memoize them or hoist them to module scope. Severity: `warn`.

```tsx
// bad
function UsersTable({ users }) {
  const columns = [{ accessorKey: "name", header: "Name" }];
  const table = useReactTable({ data: users, columns, getCoreRowModel: getCoreRowModel() });
}

// good
const columns = [{ accessorKey: "name", header: "Name" }];
function UsersTable({ users }) {
  const table = useReactTable({ data: users, columns, getCoreRowModel: getCoreRowModel() });
}
```

### react-doctor/waapi-animation-in-render

Disallow starting Web Animations API animations during render; start them in an effect. Severity: `error`.

```tsx
// bad
ref.current?.animate(keyframes, options);
return <div ref={ref} />;

// good
useEffect(() => {
  const animation = ref.current?.animate(keyframes, options);
  return () => animation?.cancel();
}, []);
```

### react-doctor/web-animation-offsets-valid

Require Web Animations keyframe offsets to be between 0 and 1 and monotonically increasing. Severity: `error`.

```ts
// bad
el.animate(
  [
    { opacity: 0, offset: 0.8 },
    { opacity: 1, offset: 0.2 },
  ],
  300,
);

// good
el.animate(
  [
    { opacity: 0, offset: 0 },
    { opacity: 1, offset: 1 },
  ],
  300,
);
```

## React Doctor: Bundle Size

### react-doctor/no-barrel-import

Disallow importing from barrel files when a direct module path is available. Severity: `warn`.

```ts
// bad
import { Button } from "@/components";

// good
import { Button } from "@/components/button";
```

### react-doctor/no-dynamic-import-path

Disallow fully dynamic import paths that prevent bundler code splitting. Severity: `warn`.

```ts
// bad
const mod = await import(modulePath);

// good
const mod = await import(`./widgets/${name}.tsx`);
```

### react-doctor/no-full-lodash-import

Disallow importing all of lodash; import individual functions instead. Severity: `warn`.

```ts
// bad
import _ from "lodash";
const sorted = _.sortBy(items, "name");

// good
import sortBy from "lodash/sortBy";
const sorted = sortBy(items, "name");
```

### react-doctor/no-moment

Disallow the moment library; use a lighter alternative like date-fns or the Temporal/Intl APIs. Severity: `warn`.

```ts
// bad
import moment from "moment";
const label = moment(date).format("YYYY-MM-DD");

// good
import { format } from "date-fns";
const label = format(date, "yyyy-MM-dd");
```

### react-doctor/no-undeferred-third-party

Disallow loading third-party scripts eagerly instead of deferring them. Severity: `warn`.

```tsx
// bad
<script src="https://widget.example.com/embed.js" />

// good
<Script src="https://widget.example.com/embed.js" strategy="lazyOnload" />
```

### react-doctor/prefer-dynamic-import

Require dynamic imports for heavy components that are not needed on initial render. Severity: `warn`.

```tsx
// bad
import ChartPanel from "./chart-panel";

// good
const ChartPanel = lazy(() => import("./chart-panel"));
```

### react-doctor/use-lazy-motion

Require `LazyMotion` with `domAnimation` from framer-motion instead of the full `motion` import. Severity: `warn`.

```tsx
// bad
import { motion } from "framer-motion";
<motion.div animate={{ opacity: 1 }} />;

// good
import { LazyMotion, domAnimation, m } from "framer-motion";
<LazyMotion features={domAnimation}>
  <m.div animate={{ opacity: 1 }} />
</LazyMotion>;
```

## React Doctor: Client APIs

### react-doctor/client-passive-event-listeners

Require passive listeners for scroll-blocking events like `touchstart` and `wheel`. Severity: `warn`.

```ts
// bad
window.addEventListener("touchstart", onTouch);

// good
window.addEventListener("touchstart", onTouch, { passive: true });
```

## React Doctor: JavaScript Performance

### react-doctor/async-parallel

Prefer running independent async operations in parallel instead of sequentially awaiting each one. Severity: `warn`.

```ts
// bad
const user = await fetchUser();
const posts = await fetchPosts();

// good
const [user, posts] = await Promise.all([fetchUser(), fetchPosts()]);
```

### react-doctor/js-async-reduce-without-awaited-acc

Disallow async reducers that await the accumulator on every iteration, serializing the work. Severity: `warn`.

```ts
// bad
const total = await items.reduce(async (accPromise, item) => {
  const acc = await accPromise;
  return acc + (await fetchPrice(item));
}, Promise.resolve(0));

// good
const prices = await Promise.all(items.map((item) => fetchPrice(item)));
const total = prices.reduce((acc, price) => acc + price, 0);
```

### react-doctor/js-batch-dom-css

Prefer batching DOM style changes via a class or cssText instead of setting style properties one at a time. Severity: `warn`.

```ts
// bad
el.style.width = "100px";
el.style.height = "50px";
el.style.opacity = "0.5";

// good
el.classList.add("card-collapsed");
```

### react-doctor/js-cache-property-access

Prefer caching a repeatedly accessed property chain in a local variable inside loops. Severity: `warn`.

```ts
// bad
for (let i = 0; i < arr.length; i++) {
  process(config.settings.theme, arr[i]);
}

// good
const theme = config.settings.theme;
for (let i = 0; i < arr.length; i++) {
  process(theme, arr[i]);
}
```

### react-doctor/js-cache-storage

Prefer caching localStorage/sessionStorage reads instead of re-reading the same key repeatedly. Severity: `warn`.

```ts
// bad
for (const item of items) {
  render(item, localStorage.getItem("theme"));
}

// good
const theme = localStorage.getItem("theme");
for (const item of items) {
  render(item, theme);
}
```

### react-doctor/js-combine-iterations

Prefer combining chained array iterations into a single pass. Severity: `warn`.

```ts
// bad
const names = users.filter((u) => u.active).map((u) => u.name);

// good
const names = [];
for (const u of users) {
  if (u.active) names.push(u.name);
}
```

### react-doctor/js-flatmap-filter

Prefer flatMap over chaining map and flat, or filter-then-map pairs that flatMap can express in one pass. Severity: `warn`.

```ts
// bad
const tags = posts.map((p) => p.tags).flat();

// good
const tags = posts.flatMap((p) => p.tags);
```

### react-doctor/js-hoist-intl

Prefer hoisting Intl formatter construction out of loops and render paths. Severity: `warn`.

```ts
// bad
const labels = dates.map((d) => new Intl.DateTimeFormat("en-US").format(d));

// good
const formatter = new Intl.DateTimeFormat("en-US");
const labels = dates.map((d) => formatter.format(d));
```

### react-doctor/js-hoist-regexp

Prefer hoisting regular expression literals out of loops and frequently called functions. Severity: `warn`.

```ts
// bad
const valid = emails.filter((e) => /^[^@]+@[^@]+$/.test(e));

// good
const EMAIL_RE = /^[^@]+@[^@]+$/;
const valid = emails.filter((e) => EMAIL_RE.test(e));
```

### react-doctor/js-index-maps

Prefer building a Map index instead of repeated array.find lookups in a loop. Severity: `warn`.

```ts
// bad
const rows = orders.map((o) => users.find((u) => u.id === o.userId));

// good
const usersById = new Map(users.map((u) => [u.id, u]));
const rows = orders.map((o) => usersById.get(o.userId));
```

### react-doctor/js-length-check-first

Prefer checking cheap length conditions before running expensive comparisons. Severity: `warn`.

```ts
// bad
if (a.join(",") === b.join(",")) sync(a, b);

// good
if (a.length === b.length && a.join(",") === b.join(",")) sync(a, b);
```

### react-doctor/js-min-max-loop

Prefer a single loop to find min/max instead of spreading large arrays into Math.min/Math.max or sorting. Severity: `warn`.

```ts
// bad
const max = Math.max(...values);

// good
let max = -Infinity;
for (const v of values) {
  if (v > max) max = v;
}
```

### react-doctor/js-set-map-lookups

Prefer Set/Map lookups over repeated array includes/indexOf membership checks. Severity: `warn`.

```ts
// bad
const active = users.filter((u) => activeIds.includes(u.id));

// good
const activeIdSet = new Set(activeIds);
const active = users.filter((u) => activeIdSet.has(u.id));
```

## React Doctor: Maintainability

### react-doctor/no-auto-scrolling-content

Disallow content that scrolls automatically without user interaction. Severity: `warn`.

```tsx
// bad
<marquee>Breaking news updates</marquee>

// good
<div className="overflow-x-auto">Breaking news updates</div>
```

### react-doctor/no-deprecated-tailwind-class

Disallow Tailwind classes that were deprecated or renamed in newer versions. Severity: `warn`.

```tsx
// bad
<div className="flex-shrink-0 flex-grow" />

// good
<div className="shrink-0 grow" />
```

### react-doctor/no-dynamic-tailwind-class-fragment

Disallow building Tailwind class names from dynamic string fragments that the compiler cannot detect. Severity: `warn`.

```tsx
// bad
<div className={`text-${color}-500`} />

// good
<div className={color === "red" ? "text-red-500" : "text-blue-500"} />
```

### react-doctor/no-excessive-font-families

Disallow using more distinct font families than a coherent design needs. Severity: `warn`.

```tsx
// bad
<p className="font-serif">
  <span className="font-mono">a</span>
  <span className="font-display">b</span>
  <span className="font-body">c</span>
</p>

// good
<p className="font-sans">
  <code className="font-mono">a</code>
</p>
```

### react-doctor/no-inline-hoc-on-component

Disallow wrapping a component with a higher-order component inline in the module or render body. Severity: `warn`.

```tsx
// bad
const Page = () => <Chart data={memo(ChartInner)} />;

// good
const MemoChartInner = memo(ChartInner);
const Page = () => <Chart data={MemoChartInner} />;
```

### react-doctor/no-layout-shifting-interaction-state

Disallow hover/focus/active styles that change element size and shift surrounding layout. Severity: `warn`.

```tsx
// bad
<button className="border-0 hover:border-2">Save</button>

// good
<button className="border-2 border-transparent hover:border-blue-500">Save</button>
```

### react-doctor/no-mixed-icon-libraries

Disallow mixing icons from multiple icon libraries in the same codebase. Severity: `warn`.

```tsx
// bad
import { Check } from "lucide-react";
import { FaTimes } from "react-icons/fa";

// good
import { Check, X } from "lucide-react";
```

### react-doctor/no-redundant-display-class

Disallow display utility classes that restate the element's default or an already-applied display. Severity: `warn`.

```tsx
// bad
<div className="block flex-col flex">Content</div>

// good
<div className="flex flex-col">Content</div>
```

### react-doctor/no-redundant-title-tooltip

Disallow a title attribute that duplicates the element's visible text. Severity: `warn`.

```tsx
// bad
<button title="Save changes">Save changes</button>

// good
<button>Save changes</button>
```

### react-doctor/no-svg-currentcolor-with-fill-class

Disallow pairing an SVG that uses currentColor with a fill-\* utility class that does not affect it. Severity: `warn`.

```tsx
// bad
<svg className="fill-red-500">
  <path fill="currentColor" d="..." />
</svg>

// good
<svg className="text-red-500">
  <path fill="currentColor" d="..." />
</svg>
```

### react-doctor/prefer-tabular-numeric-data

Prefer tabular numbers for columns of numeric data so digits align. Severity: `warn`.

```tsx
// bad
<td>{price.toFixed(2)}</td>

// good
<td className="tabular-nums">{price.toFixed(2)}</td>
```

### react-doctor/prefer-truncate-shorthand

Prefer the truncate shorthand over spelling out overflow-hidden, text-ellipsis, and whitespace-nowrap. Severity: `warn`.

```tsx
// bad
<p className="overflow-hidden text-ellipsis whitespace-nowrap">{title}</p>

// good
<p className="truncate">{title}</p>
```

### react-doctor/require-autoplay-video-poster

Require a poster on autoplaying videos so a frame shows before playback starts. Severity: `warn`.

```tsx
// bad
<video autoPlay muted loop src="/hero.mp4" />

// good
<video autoPlay muted loop src="/hero.mp4" poster="/hero-frame.jpg" />
```

## React Doctor: Runtime Performance

### react-doctor/context-provider-value-from-unmemoized-local-literal

Disallow passing a freshly created object literal as a context provider value without memoization. Severity: `warn`.

```tsx
// bad
<ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;

// good
const value = useMemo(() => ({ theme, setTheme }), [theme]);
return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
```

### react-doctor/no-create-object-url-without-revoke

Disallow calling URL.createObjectURL without a matching URL.revokeObjectURL. Severity: `warn`.

```tsx
// bad
const url = URL.createObjectURL(file);
setPreview(url);

// good
const url = URL.createObjectURL(file);
setPreview(url);
return () => URL.revokeObjectURL(url);
```

### react-doctor/no-document-write

Disallow document.write, which blocks parsing and can wipe the document. Severity: `warn`.

```ts
// bad
document.write("<script src='/analytics.js'></script>");

// good
const script = document.createElement("script");
script.src = "/analytics.js";
document.head.append(script);
```

### react-doctor/no-eager-new-in-use-state-initializer

Disallow constructing objects eagerly in useState calls; pass a lazy initializer instead. Severity: `warn`.

```tsx
// bad
const [store, setStore] = useState(new DataStore(props.rows));

// good
const [store, setStore] = useState(() => new DataStore(props.rows));
```

### react-doctor/no-ease-in-motion

Disallow ease-in timing on entrance animations; prefer ease-out so motion starts fast and settles. Severity: `warn`.

```tsx
// bad
<div className="transition-opacity ease-in duration-200" />

// good
<div className="transition-opacity ease-out duration-200" />
```

### react-doctor/no-img-lazy-with-high-fetchpriority

Disallow combining loading="lazy" with fetchPriority="high" on the same image. Severity: `warn`.

```tsx
// bad
<img src="/hero.jpg" loading="lazy" fetchPriority="high" />

// good
<img src="/hero.jpg" fetchPriority="high" />
```

### react-doctor/no-img-without-dimensions

Disallow images without explicit width and height, which causes layout shift. Severity: `warn`.

```tsx
// bad
<img src="/banner.jpg" alt="Banner" />

// good
<img src="/banner.jpg" alt="Banner" width={1200} height={400} />
```

### react-doctor/no-json-parse-stringify-clone

Disallow cloning objects via JSON.parse(JSON.stringify()); use structuredClone instead. Severity: `warn`.

```ts
// bad
const copy = JSON.parse(JSON.stringify(state));

// good
const copy = structuredClone(state);
```

### react-doctor/no-spread-accumulator-in-reduce

Disallow spreading the accumulator on every reduce iteration, which makes the reduction quadratic. Severity: `warn`.

```ts
// bad
const byId = users.reduce((acc, u) => ({ ...acc, [u.id]: u }), {});

// good
const byId = users.reduce((acc, u) => {
  acc[u.id] = u;
  return acc;
}, {});
```

### react-doctor/no-srcset-without-sizes

Disallow width-based srcSet on images without a sizes attribute. Severity: `warn`.

```tsx
// bad
<img srcSet="/img-480.jpg 480w, /img-960.jpg 960w" src="/img-960.jpg" />

// good
<img srcSet="/img-480.jpg 480w, /img-960.jpg 960w" sizes="(max-width: 600px) 480px, 960px" src="/img-960.jpg" />
```

### react-doctor/no-sync-xhr

Disallow synchronous XMLHttpRequest, which blocks the main thread. Severity: `warn`.

```ts
// bad
const xhr = new XMLHttpRequest();
xhr.open("GET", "/api/data", false);
xhr.send();

// good
const res = await fetch("/api/data");
```

### react-doctor/no-tailwind-layout-transition

Disallow Tailwind transitions on layout properties like width, height, or margin. Severity: `warn`.

```tsx
// bad
<div className="transition-[width] hover:w-64" />

// good
<div className="transition-transform hover:scale-x-110" />
```

### react-doctor/no-unbounded-animation-frame-loop

Disallow requestAnimationFrame loops that never stop or cancel. Severity: `warn`.

```ts
// bad
const tick = () => {
  update();
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

// good
let id = requestAnimationFrame(function tick() {
  update();
  if (running) id = requestAnimationFrame(tick);
});
return () => cancelAnimationFrame(id);
```

### react-doctor/no-unthrottled-scroll-mutation

Disallow mutating the DOM directly in scroll handlers without throttling via requestAnimationFrame. Severity: `warn`.

```ts
// bad
window.addEventListener("scroll", () => {
  header.style.opacity = String(1 - window.scrollY / 300);
});

// good
window.addEventListener("scroll", () => {
  requestAnimationFrame(() => {
    header.style.opacity = String(1 - window.scrollY / 300);
  });
});
```

### react-doctor/prefer-motion-transform-property

Prefer animating dedicated transform properties over layout-affecting positional properties. Severity: `warn`.

```tsx
// bad
<motion.div animate={{ left: 100, top: 50 }} />

// good
<motion.div animate={{ x: 100, y: 50 }} />
```

## React Doctor: React Performance

### react-doctor/async-defer-await

Prefer deferring an await below unrelated synchronous work so it does not block. Severity: `warn`.

```ts
// bad
const data = await fetchData();
const config = buildConfig();
render(config, data);

// good
const dataPromise = fetchData();
const config = buildConfig();
render(config, await dataPromise);
```

### react-doctor/no-global-css-variable-animation

Disallow animating CSS variables on :root, which forces the whole page to restyle every frame. Severity: `error`.

```tsx
// bad
document.documentElement.style.setProperty("--x", `${mouseX}px`);

// good
cursorEl.style.transform = `translateX(${mouseX}px)`;
```

### react-doctor/no-inline-prop-on-memo-component

Disallow inline object, array, or function props on memoized components, which defeat the memo. Severity: `warn`.

```tsx
// bad
<MemoList items={items} onSelect={(id) => select(id)} />;

// good
const handleSelect = useCallback((id) => select(id), []);
<MemoList items={items} onSelect={handleSelect} />;
```

### react-doctor/no-large-animated-blur

Disallow animating large blur effects, which are expensive to composite. Severity: `warn`.

```tsx
// bad
<div className="transition-all hover:blur-3xl" />

// good
<div className="transition-opacity hover:opacity-50" />
```

### react-doctor/no-layout-property-animation

Disallow animating layout properties like width, height, top, or left; animate transform instead. Severity: `error`.

```tsx
// bad
<div style={{ transition: "width 200ms" }} />

// good
<div style={{ transition: "transform 200ms" }} />
```

### react-doctor/no-permanent-will-change

Disallow leaving will-change applied permanently instead of only around the animation. Severity: `warn`.

```tsx
// bad
<div className="will-change-transform">{content}</div>

// good
<div className={isAnimating ? "will-change-transform" : ""}>{content}</div>
```

### react-doctor/no-transition-all

Disallow transition-all; list the specific properties to transition. Severity: `warn`.

```tsx
// bad
<button className="transition-all hover:bg-blue-600" />

// good
<button className="transition-colors hover:bg-blue-600" />
```

### react-doctor/no-usememo-simple-expression

Disallow useMemo around trivial expressions that are cheaper than the memoization itself. Severity: `warn`.

```tsx
// bad
const doubled = useMemo(() => count * 2, [count]);

// good
const doubled = count * 2;
```

### react-doctor/prefer-stable-empty-fallback

Prefer a hoisted constant fallback over a fresh empty literal created on every render. Severity: `warn`.

```tsx
// bad
const List = ({ items }) => <Rows items={items ?? []} />;

// good
const EMPTY_ITEMS = [];
const List = ({ items }) => <Rows items={items ?? EMPTY_ITEMS} />;
```

### react-doctor/rendering-hoist-jsx

Prefer hoisting static JSX out of the component body so it is not recreated each render. Severity: `warn`.

```tsx
// bad
const Page = () => {
  const footer = <Footer year={2026} />;
  return <div>{footer}</div>;
};

// good
const footer = <Footer year={2026} />;
const Page = () => <div>{footer}</div>;
```

### react-doctor/rendering-hydration-mismatch-time

Disallow rendering current-time values like Date.now() during render, which mismatch between server and client. Severity: `warn`.

```tsx
// bad
const Clock = () => <span>{new Date().toLocaleTimeString()}</span>;

// good
const Clock = () => {
  const [time, setTime] = useState("");
  useEffect(() => setTime(new Date().toLocaleTimeString()), []);
  return <span>{time}</span>;
};
```

### react-doctor/rendering-hydration-no-flicker

Disallow client-only state reads that flicker after hydration; resolve them before first paint. Severity: `warn`.

```tsx
// bad
const [theme, setTheme] = useState("light");
useEffect(() => setTheme(localStorage.getItem("theme") ?? "light"), []);

// good
<script
  dangerouslySetInnerHTML={{
    __html: "document.documentElement.dataset.theme = localStorage.getItem('theme') ?? 'light'",
  }}
/>;
```

### react-doctor/rendering-script-defer-async

Prefer defer or async on script tags so they do not block parsing. Severity: `warn`.

```tsx
// bad
<script src="/analytics.js" />

// good
<script src="/analytics.js" defer />
```

### react-doctor/rerender-derived-state-from-hook

Prefer deriving values during render instead of mirroring hook results into state with an effect. Severity: `warn`.

```tsx
// bad
const [fullName, setFullName] = useState("");
useEffect(() => setFullName(`${first} ${last}`), [first, last]);

// good
const fullName = `${first} ${last}`;
```

### react-doctor/rerender-memo-before-early-return

Disallow calling useMemo/useCallback after a conditional early return. Severity: `warn`.

```tsx
// bad
if (!data) return null;
const rows = useMemo(() => sort(data), [data]);

// good
const rows = useMemo(() => sort(data ?? []), [data]);
if (!data) return null;
```

### react-doctor/rerender-memo-with-default-value

Disallow default parameter values that create a fresh object each render on memoized components. Severity: `warn`.

```tsx
// bad
const List = memo(({ items = [] }) => <Rows items={items} />);

// good
const EMPTY_ITEMS = [];
const List = memo(({ items = EMPTY_ITEMS }) => <Rows items={items} />);
```

### react-doctor/rerender-transitions-scroll

Prefer marking scroll-driven state updates as transitions so they do not block urgent renders. Severity: `warn`.

```tsx
// bad
const handleScroll = () => setScrollY(window.scrollY);

// good
const handleScroll = () => startTransition(() => setScrollY(window.scrollY));
```

## React Doctor: Next.js App Router

### react-doctor/nextjs-error-boundary-missing-use-client

Require the "use client" directive in error.tsx files. Severity: `error`.

```tsx
// bad
export default function Error({ reset }) {
  return <button onClick={reset}>Retry</button>;
}

// good
("use client");
export default function Error({ reset }) {
  return <button onClick={reset}>Retry</button>;
}
```

### react-doctor/nextjs-global-error-missing-html-body

Require global-error.tsx to render its own html and body tags. Severity: `error`.

```tsx
// bad
export default function GlobalError() {
  return <h1>Something went wrong</h1>;
}

// good
export default function GlobalError() {
  return (
    <html>
      <body>
        <h1>Something went wrong</h1>
      </body>
    </html>
  );
}
```

### react-doctor/nextjs-image-missing-sizes

Require a sizes prop on next/image when using fill. Severity: `warn`.

```tsx
// bad
<Image src="/hero.jpg" alt="Hero" fill />

// good
<Image src="/hero.jpg" alt="Hero" fill sizes="100vw" />
```

### react-doctor/nextjs-missing-metadata

Require pages and layouts to export metadata or generateMetadata. Severity: `warn`.

```tsx
// bad
export default function Page() {
  return <main>Pricing</main>;
}

// good
export const metadata = { title: "Pricing" };
export default function Page() {
  return <main>Pricing</main>;
}
```

### react-doctor/nextjs-no-a-element

Disallow plain anchor elements for internal navigation; use next/link. Severity: `warn`.

```tsx
// bad
<a href="/dashboard">Dashboard</a>

// good
<Link href="/dashboard">Dashboard</Link>
```

### react-doctor/nextjs-no-client-fetch-for-server-data

Disallow fetching server-renderable data in client effects; fetch in a Server Component instead. Severity: `warn`.

```tsx
// bad
"use client";
useEffect(() => {
  fetch("/api/posts")
    .then((r) => r.json())
    .then(setPosts);
}, []);

// good
export default async function Page() {
  const posts = await getPosts();
  return <PostList posts={posts} />;
}
```

### react-doctor/nextjs-no-client-side-redirect

Disallow auth redirects via router.push in a useEffect; redirect in middleware or on the server. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  if (!session) router.push("/login");
}, [session]);

// good
if (!session) redirect("/login");
```

### react-doctor/nextjs-no-default-export-in-route-handler

Disallow default exports in route handlers; export named HTTP methods. Severity: `error`.

```ts
// bad
export default function handler(req) {
  return Response.json({ ok: true });
}

// good
export async function GET() {
  return Response.json({ ok: true });
}
```

### react-doctor/nextjs-no-edge-og-runtime

Disallow forcing the edge runtime just for OG image generation; it works in the default runtime. Severity: `warn`.

```ts
// bad
export const runtime = "edge";
export async function GET() {
  return new ImageResponse(<div>OG</div>);
}

// good
export async function GET() {
  return new ImageResponse(<div>OG</div>);
}
```

### react-doctor/nextjs-no-font-link

Disallow loading fonts via link tags; use next/font. Severity: `warn`.

```tsx
// bad
<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />;

// good
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"] });
```

### react-doctor/nextjs-no-head-import

Disallow importing next/head in the App Router; use the Metadata API. Severity: `error`.

```tsx
// bad
import Head from "next/head";
<Head>
  <title>Pricing</title>
</Head>;

// good
export const metadata = { title: "Pricing" };
```

### react-doctor/nextjs-no-native-script

Disallow native script tags; use next/script. Severity: `warn`.

```tsx
// bad
<script src="https://example.com/widget.js" />

// good
<Script src="https://example.com/widget.js" strategy="lazyOnload" />
```

### react-doctor/nextjs-no-redirect-in-try-catch

Disallow calling redirect() inside a try/catch, which swallows the internal throw it relies on. Severity: `warn`.

```ts
// bad
try {
  await save(data);
  redirect("/done");
} catch (e) {
  log(e);
}

// good
try {
  await save(data);
} catch (e) {
  log(e);
}
redirect("/done");
```

### react-doctor/nextjs-no-script-in-head

Disallow placing next/script inside a head element. Severity: `error`.

```tsx
// bad
<head>
  <Script src="/analytics.js" />
</head>

// good
<body>
  <Script src="/analytics.js" strategy="afterInteractive" />
</body>
```

### react-doctor/nextjs-no-side-effect-in-get-handler

Disallow mutations or other side effects in GET route handlers; use POST or a Server Action. Severity: `error`.

```ts
// bad
export async function GET() {
  await db.user.delete({ where: { id } });
  return Response.json({ ok: true });
}

// good
export async function POST() {
  await db.user.delete({ where: { id } });
  return Response.json({ ok: true });
}
```

### react-doctor/nextjs-no-use-search-params-without-suspense

Require a Suspense boundary around components that call useSearchParams. Severity: `warn`.

```tsx
// bad
<SearchResults />

// good
<Suspense fallback={<Skeleton />}>
  <SearchResults />
</Suspense>
```

### react-doctor/nextjs-no-vercel-og-import

Disallow importing from @vercel/og; use ImageResponse from next/og. Severity: `warn`.

```ts
// bad
import { ImageResponse } from "@vercel/og";

// good
import { ImageResponse } from "next/og";
```

## React Doctor: Security

### react-doctor/active-static-asset

Disallow serving user-controlled files as active, script-capable content. Severity: `warn`.

```ts
// bad
res.setHeader("Content-Type", "image/svg+xml");
res.send(userUpload);

// good
res.setHeader("Content-Type", "application/octet-stream");
res.setHeader("Content-Disposition", "attachment");
res.send(userUpload);
```

### react-doctor/agent-tool-capability-risk

Restrict AI agent tools to allowlisted capabilities instead of executing arbitrary input. Severity: `warn`.

```ts
// bad
const shellTool = { name: "shell", execute: (input) => exec(input.command) };

// good
const shellTool = { name: "shell", execute: (input) => ALLOWED_COMMANDS[input.command]?.() };
```

### react-doctor/artifact-baas-authority-surface

Disallow shipping backend-as-a-service admin authority such as service-role keys in client code. Severity: `warn`.

```tsx
// bad
"use client";
const supabase = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY);

// good
("use client");
const supabase = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
```

### react-doctor/artifact-env-leak

Disallow inlining server environment variables into client build artifacts. Severity: `error`.

```tsx
// bad
"use client";
const apiKey = process.env.API_SECRET;

// good
// server route only
const apiKey = process.env.API_SECRET;
```

### react-doctor/artifact-secret-leak

Disallow secret values appearing in emitted build artifacts. Severity: `error`.

```ts
// bad
const config = { apiKey: "sk_live_YOUR_API_TOKEN_HERE" };

// good
const config = { apiKey: process.env.STRIPE_SECRET_KEY };
```

### react-doctor/auth-token-in-web-storage

Disallow storing authentication tokens in localStorage or sessionStorage. Severity: `warn`.

```ts
// bad
localStorage.setItem("accessToken", token);

// good
// server sets an httpOnly cookie; the client never touches the token
await fetch("/api/session", { method: "POST", credentials: "include" });
```

### react-doctor/build-pipeline-secret-boundary

Disallow passing server secrets across the build pipeline boundary into bundled output. Severity: `warn`.

```ts
// bad
define: { "process.env.API_SECRET": JSON.stringify(process.env.API_SECRET) }

// good
define: { "process.env.PUBLIC_API_URL": JSON.stringify(process.env.PUBLIC_API_URL) }
```

### react-doctor/clickjacking-redirect-risk

Require frame protection and target validation on parameter-driven redirect endpoints. Severity: `warn`.

```ts
// bad
app.get("/go", (req, res) => res.redirect(req.query.next));

// good
app.get("/go", (req, res) => {
  res.setHeader("X-Frame-Options", "DENY");
  res.redirect(toInternalPath(req.query.next));
});
```

### react-doctor/command-execution-input-risk

Disallow passing untrusted input into shell command execution. Severity: `error`.

```ts
// bad
exec(`git clone ${req.query.repo}`);

// good
execFile("git", ["clone", validatedRepoUrl]);
```

### react-doctor/cors-cookie-trust-risk

Disallow reflecting arbitrary origins in credentialed CORS responses. Severity: `warn`.

```ts
// bad
res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
res.setHeader("Access-Control-Allow-Credentials", "true");

// good
if (ALLOWED_ORIGINS.has(req.headers.origin)) {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
}
```

### react-doctor/dangerous-html-sink

Disallow injecting untrusted data into raw HTML sinks. Severity: `warn`.

```tsx
// bad
<div dangerouslySetInnerHTML={{ __html: userBio }} />

// good
<div>{userBio}</div>
```

### react-doctor/git-provider-url-injection-risk

Disallow interpolating unvalidated input into git provider URLs and clone commands. Severity: `warn`.

```ts
// bad
await exec(`git clone https://github.com/${req.query.repo}.git`);

// good
const [owner, name] = parseRepoSlug(req.query.repo);
await execFile("git", ["clone", `https://github.com/${owner}/${name}.git`]);
```

### react-doctor/import-metadata-execution-risk

Disallow dynamically importing module paths taken from untrusted metadata. Severity: `error`.

```ts
// bad
const plugin = await import(manifest.pluginPath);

// good
const load = KNOWN_PLUGINS[manifest.pluginName];
const plugin = load ? await load() : null;
```

### react-doctor/insecure-crypto-risk

Disallow weak cryptographic primitives and non-cryptographic randomness for security-sensitive values. Severity: `warn`.

```ts
// bad
const resetToken = Math.random().toString(36).slice(2);

// good
const resetToken = crypto.randomBytes(32).toString("hex");
```

### react-doctor/insecure-session-cookie

Require httpOnly, secure, and sameSite attributes on session cookies. Severity: `warn`.

```ts
// bad
res.cookie("session", sessionId);

// good
res.cookie("session", sessionId, { httpOnly: true, secure: true, sameSite: "lax" });
```

### react-doctor/jwt-insecure-verification

Require verified JWT decoding with pinned algorithms instead of unverified decode. Severity: `error`.

```ts
// bad
const payload = jwt.decode(token);

// good
const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
```

### react-doctor/key-lifecycle-risk

Disallow hardcoded or unrotatable cryptographic key material; load keys from a managed key store. Severity: `error`.

```ts
// bad
const encryptionKey = "YOUR_STATIC_KEY_HERE";

// good
const encryptionKey = await kms.getKey(process.env.KMS_KEY_ID);
```

### react-doctor/local-rpc-native-bridge-risk

Disallow exposing unrestricted native capabilities over local RPC bridges reachable by untrusted content. Severity: `warn`.

```ts
// bad
ipcMain.handle("run", (_event, command) => exec(command));

// good
ipcMain.handle("run", (_event, action) => ALLOWED_ACTIONS[action]?.());
```

### react-doctor/mcp-tool-capability-risk

Constrain MCP tool capabilities to validated, scoped operations. Severity: `warn`.

```ts
// bad
server.tool("write_file", ({ path, content }) => fs.writeFile(path, content));

// good
server.tool("write_file", ({ path, content }) =>
  fs.writeFile(resolveInside(WORKSPACE_DIR, path), content),
);
```

### react-doctor/mdx-ssr-execution-risk

Disallow evaluating untrusted MDX on the server, where it executes as code. Severity: `warn`.

```tsx
// bad
const { default: Content } = await evaluate(userMdx, runtime);

// good
const html = await renderSanitizedMarkdown(userMarkdown);
```

### react-doctor/no-path-prefix-containment

Disallow prefix string checks for path containment; resolve the path before comparing against the base directory. Severity: `warn`.

```ts
// bad
if (requested.startsWith(UPLOADS_DIR)) return fs.readFile(requested);

// good
const resolved = path.resolve(UPLOADS_DIR, requested);
if (resolved.startsWith(UPLOADS_DIR + path.sep)) return fs.readFile(resolved);
```

### react-doctor/no-secrets-in-client-code

Disallow secret keys and credentials in client-delivered code. Severity: `warn`.

```tsx
// bad
"use client";
const OPENAI_KEY = "sk-YOUR_API_TOKEN_HERE";

// good
("use client");
const res = await fetch("/api/ai", { method: "POST", body });
```

### react-doctor/nosql-injection-risk

Disallow passing untrusted objects directly into NoSQL query operators. Severity: `warn`.

```ts
// bad
await db.users.findOne({ username: req.body.username, password: req.body.password });

// good
await db.users.findOne({ username: String(req.body.username) });
```

### react-doctor/package-metadata-secret

Disallow secrets embedded in package metadata such as package.json scripts. Severity: `warn`.

```ts
// bad
{ "scripts": { "deploy": "NPM_TOKEN=YOUR_API_TOKEN_HERE npm publish" } }

// good
{ "scripts": { "deploy": "npm publish" } }
```

### react-doctor/path-traversal-risk

Disallow building filesystem paths from untrusted input without normalization. Severity: `warn`.

```ts
// bad
await fs.readFile(path.join(UPLOADS_DIR, req.query.name));

// good
await fs.readFile(path.join(UPLOADS_DIR, path.basename(req.query.name)));
```

### react-doctor/plugin-update-trust-risk

Require integrity verification before loading remotely fetched plugin updates. Severity: `warn`.

```ts
// bad
const code = await fetch(pluginUpdateUrl).then((r) => r.text());
runPlugin(code);

// good
const pkg = await fetch(pluginUpdateUrl).then((r) => r.arrayBuffer());
if (verifySignature(pkg, PUBLISHER_PUBLIC_KEY)) runPlugin(pkg);
```

### react-doctor/postmessage-origin-risk

Require origin validation in postMessage handlers. Severity: `warn`.

```ts
// bad
window.addEventListener("message", (e) => applyState(e.data));

// good
window.addEventListener("message", (e) => {
  if (e.origin === "https://trusted.example.com") applyState(e.data);
});
```

### react-doctor/public-debug-artifact

Disallow shipping debug endpoints or artifacts in production builds. Severity: `warn`.

```ts
// bad
app.get("/debug/state", (req, res) => res.json(internalState));

// good
if (process.env.NODE_ENV !== "production") {
  app.get("/debug/state", (req, res) => res.json(internalState));
}
```

### react-doctor/public-env-secret-name

Disallow secret-sounding names under public environment variable prefixes. Severity: `warn`.

```ts
// bad
const key = process.env.NEXT_PUBLIC_API_SECRET;

// good
const key = process.env.API_SECRET;
```

### react-doctor/raw-sql-injection-risk

Disallow interpolating untrusted input into raw SQL strings; use parameterized queries. Severity: `warn`.

```ts
// bad
await db.query(`SELECT * FROM users WHERE id = ${req.params.id}`);

// good
await db.query("SELECT * FROM users WHERE id = $1", [req.params.id]);
```

### react-doctor/react-markdown-unsanitized-raw-html

Require sanitization when enabling raw HTML in react-markdown. Severity: `warn`.

```tsx
// bad
<ReactMarkdown rehypePlugins={[rehypeRaw]}>{userContent}</ReactMarkdown>

// good
<ReactMarkdown rehypePlugins={[rehypeRaw, rehypeSanitize]}>{userContent}</ReactMarkdown>
```

### react-doctor/repository-secret-file

Disallow committing secret-bearing files to the repository. Severity: `error`.

```ts
// bad
// .env checked into git
DATABASE_URL=postgres://admin:YOUR_PASSWORD_HERE@db.example.com/app

// good
// .gitignore
.env
```

### react-doctor/request-body-mass-assignment

Disallow writing the whole request body into a database record; pick allowed fields explicitly. Severity: `warn`.

```ts
// bad
await db.user.update({ where: { id }, data: req.body });

// good
await db.user.update({ where: { id }, data: { name: req.body.name, bio: req.body.bio } });
```

### react-doctor/secret-in-fallback

Disallow hardcoded secret fallbacks for missing environment variables. Severity: `error`.

```ts
// bad
const secret = process.env.JWT_SECRET ?? "YOUR_JWT_SECRET_HERE";

// good
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET is not set");
```

### react-doctor/svg-filter-clickjacking-risk

Disallow rendering untrusted SVG markup inline, where filters can overlay and hijack clicks. Severity: `warn`.

```tsx
// bad
<div dangerouslySetInnerHTML={{ __html: userSvg }} />

// good
<img src={sanitizedSvgUrl} alt="User graphic" />
```

### react-doctor/tenant-static-proxy-risk

Disallow proxying tenant-controlled static content through the application's shared origin. Severity: `warn`.

```ts
// bad
app.get("/t/:tenant/:asset", (req, res) => proxyTo(storageUrl(req.params), res));

// good
app.get("/t/:tenant/:asset", (req, res) =>
  res.redirect(`https://${req.params.tenant}.usercontent.example.com/${req.params.asset}`),
);
```

### react-doctor/unsafe-json-in-html

Escape serialized JSON before embedding it in inline script HTML. Severity: `warn`.

```tsx
// bad
<script dangerouslySetInnerHTML={{ __html: `window.__DATA__=${JSON.stringify(data)}` }} />;

// good
const safe = JSON.stringify(data).replace(/</g, "\\u003c");
<script dangerouslySetInnerHTML={{ __html: `window.__DATA__=${safe}` }} />;
```

### react-doctor/untrusted-redirect-following

Disallow silently following redirects when fetching untrusted URLs on the server. Severity: `warn`.

```ts
// bad
const res = await fetch(userProvidedUrl);

// good
const res = await fetch(validatedUrl, { redirect: "error" });
```

### react-doctor/url-prefilled-privileged-action

Disallow auto-executing privileged actions from URL parameters without explicit user confirmation. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  if (searchParams.get("action") === "delete") deleteAccount();
}, []);

// good
{
  searchParams.get("action") === "delete" && <ConfirmDeleteDialog onConfirm={deleteAccount} />;
}
```

### react-doctor/webhook-signature-risk

Require signature verification before processing webhook payloads. Severity: `warn`.

```ts
// bad
app.post("/webhook", (req, res) => handleEvent(req.body));

// good
app.post("/webhook", (req, res) => {
  const event = stripe.webhooks.constructEvent(
    req.body,
    req.headers["stripe-signature"],
    WEBHOOK_SECRET,
  );
  handleEvent(event);
});
```

### react-doctor/window-open-without-noopener

Require noopener when opening external windows. Severity: `warn`.

```ts
// bad
window.open(url, "_blank");

// good
window.open(url, "_blank", "noopener,noreferrer");
```

## React Doctor: Server Components and Server Code

### react-doctor/server-after-nonblocking

Run non-blocking side work with after() instead of awaiting it in the request path. Severity: `warn`.

```ts
// bad
export async function POST(req: Request) {
  await logAnalytics(req);
  return Response.json({ ok: true });
}

// good
export async function POST(req: Request) {
  after(() => logAnalytics(req));
  return Response.json({ ok: true });
}
```

### react-doctor/server-auth-actions

Require authorization checks inside server actions. Severity: `error`.

```ts
// bad
"use server";
export async function deletePost(id: string) {
  await db.post.delete({ where: { id } });
}

// good
("use server");
export async function deletePost(id: string) {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");
  await db.post.delete({ where: { id } });
}
```

### react-doctor/server-cache-with-object-literal

Disallow object-literal arguments to cache()-wrapped functions since cache keys compare by identity. Severity: `warn`.

```ts
// bad
const getUser = cache(async (opts: { id: string }) => db.user.find(opts.id));
const user = await getUser({ id });

// good
const getUser = cache(async (id: string) => db.user.find(id));
const user = await getUser(id);
```

### react-doctor/server-dedup-props

Deduplicate data access with cache() instead of threading the same fetched object through many props. Severity: `warn`.

```tsx
// bad
const user = await fetchUser(id);
return (
  <Layout user={user}>
    <Profile user={user} />
    <Sidebar user={user} />
  </Layout>
);

// good
const getUser = cache(fetchUser);
// each server component awaits getUser(id) where it needs the data
```

### react-doctor/server-fetch-without-revalidate

Require an explicit caching strategy on server fetch calls. Severity: `warn`.

```ts
// bad
const res = await fetch("https://api.example.com/posts");

// good
const res = await fetch("https://api.example.com/posts", { next: { revalidate: 60 } });
```

### react-doctor/server-hoist-static-io

Hoist request-independent IO to module scope instead of repeating it in every request handler. Severity: `warn`.

```ts
// bad
export async function GET() {
  const template = await fs.readFile("./template.html", "utf8");
  return new Response(template);
}

// good
const template = await fs.readFile("./template.html", "utf8");
export async function GET() {
  return new Response(template);
}
```

### react-doctor/server-no-mutable-module-state

Disallow mutable module-level state in server code shared across requests. Severity: `error`.

```ts
// bad
let currentUser: User | null = null;
export async function GET(req: Request) {
  currentUser = await getUser(req);
  return Response.json(currentUser);
}

// good
export async function GET(req: Request) {
  const currentUser = await getUser(req);
  return Response.json(currentUser);
}
```

### react-doctor/server-sequential-independent-await

Run independent awaits in parallel instead of sequentially. Severity: `warn`.

```ts
// bad
const user = await getUser(id);
const posts = await getPosts(id);

// good
const [user, posts] = await Promise.all([getUser(id), getPosts(id)]);
```

## React Doctor: State and Effects

### react-doctor/advanced-event-handler-refs

Keep the latest event handler in a ref so long-lived subscriptions do not resubscribe on every handler change. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  socket.on("message", onMessage);
  return () => socket.off("message", onMessage);
}, [onMessage]);

// good
const handlerRef = useRef(onMessage);
handlerRef.current = onMessage;
useEffect(() => {
  const handler = (m) => handlerRef.current(m);
  socket.on("message", handler);
  return () => socket.off("message", handler);
}, []);
```

### react-doctor/effect-needs-cleanup

Require cleanup functions in effects that subscribe, listen, or start timers. Severity: `error`.

```tsx
// bad
useEffect(() => {
  window.addEventListener("resize", onResize);
}, []);

// good
useEffect(() => {
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize);
}, []);
```

### react-doctor/no-adjust-state-on-prop-change

Disallow resetting state in an effect when a prop changes; adjust it during render instead. Severity: `error`.

```tsx
// bad
useEffect(() => {
  setSelection(null);
}, [items]);

// good
const [prevItems, setPrevItems] = useState(items);
if (items !== prevItems) {
  setPrevItems(items);
  setSelection(null);
}
```

### react-doctor/no-chain-state-updates

Disallow chaining dependent setState calls when the follow-up value can be derived during render. Severity: `warn`.

```tsx
// bad
const handleClick = () => {
  setCount(count + 1);
  setIsEven((count + 1) % 2 === 0);
};

// good
const handleClick = () => setCount(count + 1);
const isEven = count % 2 === 0;
```

### react-doctor/no-create-context-in-render

Disallow creating contexts inside a component render. Severity: `error`.

```tsx
// bad
function App() {
  const ThemeContext = createContext("light");
  return (
    <ThemeContext value="dark">
      <Page />
    </ThemeContext>
  );
}

// good
const ThemeContext = createContext("light");
function App() {
  return (
    <ThemeContext value="dark">
      <Page />
    </ThemeContext>
  );
}
```

### react-doctor/no-create-store-in-render

Disallow creating stores inside a component render. Severity: `error`.

```tsx
// bad
function App() {
  const store = createStore(rootReducer);
  return (
    <Provider store={store}>
      <Page />
    </Provider>
  );
}

// good
const store = createStore(rootReducer);
function App() {
  return (
    <Provider store={store}>
      <Page />
    </Provider>
  );
}
```

### react-doctor/no-derived-state

Derive values during render instead of mirroring them into state. Severity: `warn`.

```tsx
// bad
const [fullName, setFullName] = useState("");
const handleFirstChange = (v) => {
  setFirst(v);
  setFullName(v + " " + last);
};

// good
const fullName = first + " " + last;
```

### react-doctor/no-derived-state-effect

Disallow syncing derived values into state with an effect; compute them during render. Severity: `warn`.

```tsx
// bad
const [fullName, setFullName] = useState("");
useEffect(() => {
  setFullName(first + " " + last);
}, [first, last]);

// good
const fullName = first + " " + last;
```

### react-doctor/no-derived-useState

Disallow storing a computable value in useState; compute it during render. Severity: `warn`.

```tsx
// bad
const [visibleTodos, setVisibleTodos] = useState(filterTodos(todos, filter));

// good
const visibleTodos = filterTodos(todos, filter);
```

### react-doctor/no-direct-state-mutation

Disallow mutating state objects and arrays; create new values instead. Severity: `warn`.

```tsx
// bad
items.push(newItem);
setItems(items);

// good
setItems([...items, newItem]);
```

### react-doctor/no-effect-chain

Disallow effect chains where each effect sets state that triggers the next; compute everything in the originating event. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  if (card) setGoldCount(goldCount + 1);
}, [card]);
useEffect(() => {
  if (goldCount > 3) setRound(round + 1);
}, [goldCount]);

// good
const handlePlaceCard = (nextCard) => {
  setCard(nextCard);
  setGoldCount((c) => c + 1);
  if (goldCount + 1 > 3) setRound((r) => r + 1);
};
```

### react-doctor/no-effect-event-handler

Handle user-triggered logic in the event handler instead of reacting to state changes in an effect. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  if (product.isInCart) showNotification(`Added ${product.name}`);
}, [product]);

// good
const handleBuy = () => {
  addToCart(product);
  showNotification(`Added ${product.name}`);
};
```

### react-doctor/no-effect-event-in-deps

Disallow useEffectEvent functions in dependency arrays. Severity: `error`.

```tsx
// bad
const onTick = useEffectEvent(() => setCount(count + 1));
useEffect(() => {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}, [onTick]);

// good
const onTick = useEffectEvent(() => setCount(count + 1));
useEffect(() => {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}, []);
```

### react-doctor/no-effect-with-fresh-deps

Disallow effect dependencies recreated on every render; move the value inside the effect or depend on its primitives. Severity: `error`.

```tsx
// bad
const options = { serverUrl, roomId };
useEffect(() => {
  connect(options);
}, [options]);

// good
useEffect(() => {
  connect({ serverUrl, roomId });
}, [serverUrl, roomId]);
```

### react-doctor/no-event-handler

Attach event handlers with JSX props instead of adding DOM listeners in effects. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  buttonRef.current.addEventListener("click", handleClick);
  return () => buttonRef.current?.removeEventListener("click", handleClick);
}, []);

// good
<button onClick={handleClick}>Save</button>;
```

### react-doctor/no-event-trigger-state

Disallow storing an event-occurred flag in state and reacting to it in an effect; handle the event directly. Severity: `warn`.

```tsx
// bad
const [shouldSend, setShouldSend] = useState(false);
useEffect(() => { if (shouldSend) sendMessage(text); }, [shouldSend]);
<button onClick={() => setShouldSend(true)}>Send</button>

// good
<button onClick={() => sendMessage(text)}>Send</button>
```

### react-doctor/no-fetch-in-effect

Disallow ad-hoc data fetching in effects; use a data-fetching library or framework loader. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  fetch(`/api/user/${id}`)
    .then((r) => r.json())
    .then(setUser);
}, [id]);

// good
const { data: user } = useQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id) });
```

### react-doctor/no-initialize-state

Initialize state in useState instead of setting it from a mount effect. Severity: `warn`.

```tsx
// bad
const [name, setName] = useState("");
useEffect(() => {
  setName(defaultName);
}, []);

// good
const [name, setName] = useState(defaultName);
```

### react-doctor/no-mirror-prop-effect

Disallow mirroring a prop into state with an effect; read the prop directly. Severity: `warn`.

```tsx
// bad
const [color, setColor] = useState(propColor);
useEffect(() => {
  setColor(propColor);
}, [propColor]);

// good
const color = propColor;
```

### react-doctor/no-mutable-in-deps

Disallow mutable values such as ref.current in dependency arrays. Severity: `error`.

```tsx
// bad
useEffect(() => {
  observer.observe(ref.current);
}, [ref.current]);

// good
useEffect(() => {
  observer.observe(ref.current);
}, []);
```

### react-doctor/no-mutating-reducer-state

Disallow mutating state inside reducers; return new state objects. Severity: `error`.

```ts
// bad
case "add":
  state.items.push(action.item);
  return state;

// good
case "add":
  return { ...state, items: [...state.items, action.item] };
```

### react-doctor/no-pass-data-to-parent

Disallow pushing fetched data up to the parent through effects; fetch in the parent and pass data down. Severity: `warn`.

```tsx
// bad
function Child({ onFetched }) {
  const data = useSomeAPI();
  useEffect(() => {
    onFetched(data);
  }, [onFetched, data]);
}

// good
function Parent() {
  const data = useSomeAPI();
  return <Child data={data} />;
}
```

### react-doctor/no-pass-live-state-to-parent

Disallow streaming a child's live state to the parent through an effect; lift the state up instead. Severity: `warn`.

```tsx
// bad
function Child({ onValueChange }) {
  const [value, setValue] = useState("");
  useEffect(() => {
    onValueChange(value);
  }, [value]);
}

// good
function Parent() {
  const [value, setValue] = useState("");
  return <Child value={value} onChange={setValue} />;
}
```

### react-doctor/no-prop-callback-in-effect

Disallow calling prop callbacks from effects; call them in the event that caused the change. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  onChange(isOn);
}, [isOn, onChange]);

// good
const handleToggle = () => {
  setIsOn(!isOn);
  onChange(!isOn);
};
```

### react-doctor/no-reset-all-state-on-prop-change

Reset component state on identity change with a key instead of clearing every state in an effect. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  setComment("");
  setDraft(null);
}, [userId]);

// good
<Profile userId={userId} key={userId} />;
```

### react-doctor/no-self-updating-effect

Disallow effects that set the same state they depend on, which loops forever. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  setCount(count + 1);
}, [count]);

// good
useEffect(() => {
  setCount((c) => c + 1);
}, []);
```

### react-doctor/no-set-state-in-render

Disallow calling setState during render; derive the value instead. Severity: `warn`.

```tsx
// bad
function List({ items }) {
  setCount(items.length);
  return <ul>{items.map(renderItem)}</ul>;
}

// good
const count = items.length;
```

### react-doctor/prefer-use-effect-event

Wrap non-reactive effect logic in useEffectEvent so it reads fresh values without retriggering the effect. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  const conn = createConnection(roomId);
  conn.on("connected", () => notify(theme));
  return () => conn.disconnect();
}, [roomId, theme]);

// good
const onConnected = useEffectEvent(() => notify(theme));
useEffect(() => {
  const conn = createConnection(roomId);
  conn.on("connected", onConnected);
  return () => conn.disconnect();
}, [roomId]);
```

### react-doctor/prefer-use-sync-external-store

Subscribe to external stores with useSyncExternalStore instead of useState plus effect listeners. Severity: `warn`.

```tsx
// bad
const [online, setOnline] = useState(navigator.onLine);
useEffect(() => {
  const update = () => setOnline(navigator.onLine);
  window.addEventListener("online", update);
  return () => window.removeEventListener("online", update);
}, []);

// good
const online = useSyncExternalStore(subscribeToOnline, () => navigator.onLine);
```

### react-doctor/prefer-useReducer

Consolidate interdependent useState calls into a reducer. Severity: `warn`.

```tsx
// bad
const [items, setItems] = useState([]);
const [selected, setSelected] = useState(null);
const [status, setStatus] = useState("idle");

// good
const [state, dispatch] = useReducer(listReducer, initialState);
```

### react-doctor/redux-useselector-inline-derivation

Move expensive derivations out of inline useSelector callbacks into memoized selectors. Severity: `warn`.

```tsx
// bad
const total = useSelector((s) => s.items.reduce((sum, i) => sum + i.price, 0));

// good
const selectTotal = createSelector([(s) => s.items], (items) =>
  items.reduce((sum, i) => sum + i.price, 0),
);
const total = useSelector(selectTotal);
```

### react-doctor/redux-useselector-returns-new-collection

Disallow useSelector callbacks that return a new collection on every call. Severity: `warn`.

```tsx
// bad
const activeItems = useSelector((s) => s.items.filter((i) => i.active));

// good
const items = useSelector((s) => s.items);
const activeItems = useMemo(() => items.filter((i) => i.active), [items]);
```

### react-doctor/rerender-defer-reads-hook

Defer store reads to the point of use instead of subscribing the component to state it only needs inside handlers. Severity: `warn`.

```tsx
// bad
const items = useStore((s) => s.items);
const handleSave = () => save(items);

// good
const handleSave = () => save(useStore.getState().items);
```

### react-doctor/rerender-dependencies

Disallow unstable inline objects, arrays, and functions in hook dependency arrays. Severity: `error`.

```tsx
// bad
const handleSelect = (id) => onSelect(id);
useEffect(() => {
  register(handleSelect);
}, [handleSelect]);

// good
const handleSelect = useCallback((id) => onSelect(id), [onSelect]);
useEffect(() => {
  register(handleSelect);
}, [handleSelect]);
```

### react-doctor/rerender-functional-setstate

Use functional setState updates when the next value depends on the previous one. Severity: `warn`.

```tsx
// bad
setCount(count + 1);

// good
setCount((c) => c + 1);
```

### react-doctor/rerender-lazy-ref-init

Initialize expensive ref values lazily instead of constructing them on every render. Severity: `warn`.

```tsx
// bad
const playerRef = useRef(new VideoPlayer());

// good
const playerRef = useRef(null);
if (playerRef.current === null) playerRef.current = new VideoPlayer();
```

### react-doctor/rerender-lazy-state-init

Pass an initializer function to useState instead of computing the initial value on every render. Severity: `warn`.

```tsx
// bad
const [todos, setTodos] = useState(loadTodos());

// good
const [todos, setTodos] = useState(() => loadTodos());
```

### react-doctor/rerender-state-only-in-handlers

Use a ref for values that are only read and written inside event handlers. Severity: `warn`.

```tsx
// bad
const [startX, setStartX] = useState(0);
const handleDown = (e) => setStartX(e.clientX);
const handleUp = (e) => report(e.clientX - startX);

// good
const startXRef = useRef(0);
const handleDown = (e) => {
  startXRef.current = e.clientX;
};
const handleUp = (e) => report(e.clientX - startXRef.current);
```

## React Doctor: TanStack Query

### react-doctor/query-destructure-result

Access fields off the useQuery result object instead of destructuring it. Severity: `error`.

```tsx
// bad
const { data, isLoading } = useQuery({ queryKey: ["todos"], queryFn: fetchTodos });

// good
const query = useQuery({ queryKey: ["todos"], queryFn: fetchTodos });
return query.isLoading ? <Spinner /> : <List items={query.data} />;
```

### react-doctor/query-floating-mutate-async

Disallow discarding the promise from `mutateAsync()` without handling its rejection. Severity: `warn`.

```tsx
// bad
const mutation = useMutation({ mutationFn: saveTodo });
const handleSave = () => {
  mutation.mutateAsync(todo);
};

// good
const mutation = useMutation({ mutationFn: saveTodo });
const handleSave = async () => {
  try {
    await mutation.mutateAsync(todo);
  } catch {
    toast.error("Could not save");
  }
};
```

### react-doctor/query-mutation-missing-invalidation

Invalidate affected queries after a successful mutation. Severity: `warn`.

```tsx
// bad
useMutation({ mutationFn: addTodo });

// good
useMutation({
  mutationFn: addTodo,
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
});
```

### react-doctor/query-no-mutation-in-effect-as-read

Disallow firing a `useMutation` from an effect to fetch data that is then rendered; use `useQuery` so the read is cached and deduplicated. Severity: `warn`.

```tsx
// bad
const searchMutation = useMutation({ mutationFn: searchProducts });
useEffect(() => {
  searchMutation.mutate(query);
}, [query]);
return <List items={searchMutation.data} />;

// good
const searchQuery = useQuery({
  queryKey: ["products", query],
  queryFn: () => searchProducts(query),
  enabled: query.length > 0,
});
return <List items={searchQuery.data} />;
```

### react-doctor/query-no-query-in-effect

Disallow triggering queries from effects; declare them with useQuery. Severity: `warn`.

```tsx
// bad
useEffect(() => {
  queryClient.fetchQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id) });
}, [id]);

// good
useQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id) });
```

### react-doctor/query-no-rest-destructuring

Disallow rest destructuring of query results, which subscribes the component to every field. Severity: `warn`.

```tsx
// bad
const { data, ...rest } = useQuery({ queryKey: ["todos"], queryFn: fetchTodos });

// good
const { data, isLoading, isError } = useQuery({ queryKey: ["todos"], queryFn: fetchTodos });
```

### react-doctor/query-no-usequery-for-mutation

Use useMutation for data-changing operations instead of useQuery. Severity: `warn`.

```tsx
// bad
useQuery({ queryKey: ["deleteTodo", id], queryFn: () => deleteTodo(id) });

// good
const mutation = useMutation({ mutationFn: deleteTodo });
mutation.mutate(id);
```

### react-doctor/query-no-void-query-fn

Require query functions to return the fetched data. Severity: `warn`.

```tsx
// bad
useQuery({
  queryKey: ["todos"],
  queryFn: async () => {
    await fetch("/api/todos");
  },
});

// good
useQuery({ queryKey: ["todos"], queryFn: async () => (await fetch("/api/todos")).json() });
```

### react-doctor/query-stable-query-client

Create the QueryClient once outside render instead of on every render. Severity: `warn`.

```tsx
// bad
function App() {
  const queryClient = new QueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <Todos />
    </QueryClientProvider>
  );
}

// good
const queryClient = new QueryClient();
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Todos />
    </QueryClientProvider>
  );
}
```

## React Doctor: TanStack Start

### react-doctor/tanstack-start-get-mutation

Disallow data mutations (database writes, cookie changes, or mutating `fetch()` calls) in `createServerFn()` handlers that keep the default GET method; declare `method: "POST"`, `"PUT"`, `"PATCH"`, or `"DELETE"` instead. Severity: `warn`.

```ts
// bad
const deletePost = createServerFn()
  .inputValidator((id: string) => id)
  .handler(async ({ data }) => {
    await db.post.delete({ where: { id: data } });
  });

// good
const deletePost = createServerFn({ method: "POST" })
  .inputValidator((id: string) => id)
  .handler(async ({ data }) => {
    await db.post.delete({ where: { id: data } });
  });
```

### react-doctor/tanstack-start-loader-parallel-fetch

Disallow two or more independent sequential `await`s in a route `loader`; start them together with `Promise.all` to avoid a request waterfall. Severity: `warn`.

```ts
// bad
export const Route = createFileRoute("/dashboard")({
  loader: async () => {
    const user = await fetchUser();
    const projects = await fetchProjects();
    return { user, projects };
  },
});

// good
export const Route = createFileRoute("/dashboard")({
  loader: async () => {
    const [user, projects] = await Promise.all([fetchUser(), fetchProjects()]);
    return { user, projects };
  },
});
```

### react-doctor/tanstack-start-missing-head-content

Require `<HeadContent />` inside `<head>` in the TanStack Start root route; only runs on `__root` route files (`__root.tsx`, `__root.ts`, `__root.jsx`, `__root.js`). Severity: `warn`.

```tsx
// bad
export const Route = createRootRoute({
  shellComponent: ({ children }) => (
    <html>
      <head>
        <meta charSet="utf-8" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  ),
});

// good
export const Route = createRootRoute({
  shellComponent: ({ children }) => (
    <html>
      <head>
        <meta charSet="utf-8" />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  ),
});
```

### react-doctor/tanstack-start-missing-scripts

Require `<Scripts />` inside the `<body>` rendered by the root route's `component` or `shellComponent`; only runs on `__root` route files. Severity: `warn`.

```tsx
// bad
export const Route = createRootRoute({
  shellComponent: ({ children }) => (
    <html>
      <head>
        <HeadContent />
      </head>
      <body>{children}</body>
    </html>
  ),
});

// good
export const Route = createRootRoute({
  shellComponent: ({ children }) => (
    <html>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  ),
});
```

### react-doctor/tanstack-start-no-anchor-element

Disallow plain `<a>` elements with an internal `href` (starting with `/`) in files under a `routes/` directory; use TanStack Router's `Link`. Links to `/api/`, files with an extension, `download` links, and `target="_blank"` links are allowed. Severity: `warn`.

```tsx
// bad
<a href="/settings">Settings</a>

// good
<Link to="/settings">Settings</Link>
```

### react-doctor/tanstack-start-no-dynamic-server-fn-import

Disallow dynamic `import()` of server function modules (paths ending in `.functions`, with or without a JS or TS extension); import them statically so the bundler can replace server code with RPC stubs. Severity: `error`.

```ts
// bad
const { getUser } = await import("~/utils/users.functions");

// good
import { getUser } from "~/utils/users.functions";
```

### react-doctor/tanstack-start-no-navigate-in-render

Disallow calling `navigate()` during render in files under a `routes/` directory; throw `redirect()` from `beforeLoad` or `loader` instead. Calls inside effects, callbacks, and event handlers are allowed. Severity: `warn`.

```tsx
// bad
function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  if (!user) navigate({ to: "/login" });
  return <h1>Dashboard</h1>;
}

// good
export const Route = createFileRoute("/dashboard")({
  beforeLoad: ({ context }) => {
    if (!context.user) throw redirect({ to: "/login" });
  },
  component: () => <h1>Dashboard</h1>,
});
```

### react-doctor/tanstack-start-no-secrets-in-loader

Disallow reading secret-looking environment variables (names containing `secret`, `token`, `apikey`, `api_key`, `password`, or `private`) from `process.env` or `import.meta.env` in a route `loader` or `beforeLoad`, which also run on the client; read them in a `createServerFn()` handler. Severity: `error`.

```ts
// bad
export const Route = createFileRoute("/billing")({
  loader: () => fetchInvoices(process.env.STRIPE_SECRET_KEY),
});

// good
const getInvoices = createServerFn().handler(() => fetchInvoices(process.env.STRIPE_SECRET_KEY));

export const Route = createFileRoute("/billing")({
  loader: () => getInvoices(),
});
```

### react-doctor/tanstack-start-no-use-server-in-handler

Disallow a `"use server"` directive inside a server function `.handler()` callback; TanStack Start already keeps the handler on the server. Severity: `error`.

```ts
// bad
const getUser = createServerFn().handler(async () => {
  "use server";
  return db.user.findFirst();
});

// good
const getUser = createServerFn().handler(async () => {
  return db.user.findFirst();
});
```

### react-doctor/tanstack-start-no-useeffect-fetch

Disallow `fetch()` inside `useEffect` or `useLayoutEffect` in files under a `routes/` directory; load the data in the route `loader`. Severity: `warn`.

```tsx
// bad
function Posts() {
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    fetch("/api/posts")
      .then((res) => res.json())
      .then(setPosts);
  }, []);
  return <PostList posts={posts} />;
}

// good
export const Route = createFileRoute("/posts")({
  loader: () => fetchPosts(),
  component: Posts,
});

function Posts() {
  const posts = Route.useLoaderData();
  return <PostList posts={posts} />;
}
```

### react-doctor/tanstack-start-redirect-in-try-catch

Disallow `throw redirect()` or `throw notFound()` inside a `try` block whose `catch` does not rethrow the error, which swallows the router's redirect. Severity: `warn`.

```ts
// bad
export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ context }) => {
    try {
      await context.auth.refresh();
      if (!context.auth.user) throw redirect({ to: "/login" });
    } catch (error) {
      console.error(error);
    }
  },
});

// good
export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ context }) => {
    try {
      await context.auth.refresh();
    } catch (error) {
      console.error(error);
    }
    if (!context.auth.user) throw redirect({ to: "/login" });
  },
});
```

### react-doctor/tanstack-start-route-property-order

Require route options passed to `createFileRoute()`, `createRoute()`, `createRootRoute()`, or `createRootRouteWithContext()` to follow TanStack Router's inference order: `params`, `validateSearch`, `loaderDeps`, `ssr`, `context`, `beforeLoad`, `loader`, `onEnter`, `onStay`, `onLeave`, `head`, `scripts`, `headers`, `remountDeps`. Severity: `error`.

```ts
// bad
export const Route = createFileRoute("/posts")({
  loader: ({ deps }) => fetchPosts(deps.page),
  loaderDeps: ({ search }) => ({ page: search.page }),
  validateSearch: (search) => ({ page: Number(search.page ?? 1) }),
});

// good
export const Route = createFileRoute("/posts")({
  validateSearch: (search) => ({ page: Number(search.page ?? 1) }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ deps }) => fetchPosts(deps.page),
});
```

### react-doctor/tanstack-start-server-fn-method-order

Require `createServerFn()` chains to call `.middleware()`, `.inputValidator()` (or `.validator()`), `.client()`, `.server()`, and `.handler()` in that order. Severity: `error`.

```ts
// bad
const updateUser = createServerFn({ method: "POST" })
  .inputValidator(userSchema)
  .middleware([authMiddleware])
  .handler(({ data, context }) => saveUser(context.userId, data));

// good
const updateUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .inputValidator(userSchema)
  .handler(({ data, context }) => saveUser(context.userId, data));
```

### react-doctor/tanstack-start-server-fn-validate-input

Require an `.inputValidator()` (or `.validator()`) step in `createServerFn()` chains whose handler reads `data`, because that input arrives over the network. Severity: `warn`.

```ts
// bad
const deletePost = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  await db.post.delete({ where: { id: data.id } });
});

// good
const deletePost = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await db.post.delete({ where: { id: data.id } });
  });
```

## React Doctor: Ink

### react-doctor/ink-ctrl-c-handler-requires-exit-option

Require `exitOnCtrlC: false` in Ink's `render()` options when a rendered component handles Ctrl-C with `useInput`, because Ink otherwise exits before the handler runs. Severity: `error`.

```tsx
// bad
function App() {
  useInput((input, key) => {
    if (key.ctrl && input === "c") saveDraft();
  });
  return <Text>Editing</Text>;
}
render(<App />);

// good
function App() {
  useInput((input, key) => {
    if (key.ctrl && input === "c") saveDraft();
  });
  return <Text>Editing</Text>;
}
render(<App />, { exitOnCtrlC: false });
```

### react-doctor/ink-no-bare-process-exit

Disallow `process.exit()` inside a `useInput` handler; call `exit()` from `useApp()` so Ink restores the terminal first. Severity: `error`.

```tsx
// bad
function App() {
  useInput((input) => {
    if (input === "q") process.exit(0);
  });
  return <Text>Press q to quit</Text>;
}

// good
function App() {
  const { exit } = useApp();
  useInput((input) => {
    if (input === "q") exit();
  });
  return <Text>Press q to quit</Text>;
}
```

### react-doctor/ink-no-direct-raw-mode

Disallow calling `setRawMode()` from `useStdin()` during render; toggle raw mode in an effect and restore it in the cleanup. Severity: `error`.

```tsx
// bad
function Prompt() {
  const { setRawMode } = useStdin();
  setRawMode(true);
  return <Text>Waiting for input</Text>;
}

// good
function Prompt() {
  const { setRawMode } = useStdin();
  useEffect(() => {
    setRawMode(true);
    return () => setRawMode(false);
  }, [setRawMode]);
  return <Text>Waiting for input</Text>;
}
```

### react-doctor/ink-no-dom-host-elements

Disallow DOM host elements such as `<div>` and `<span>` in an Ink tree; use Ink primitives like `<Box>` and `<Text>`. Severity: `error`.

```tsx
// bad
<Box>
  <span>Loading</span>
</Box>

// good
<Box>
  <Text>Loading</Text>
</Box>
```

### react-doctor/ink-no-dom-router

Disallow React Router's DOM routers and links (`BrowserRouter`, `HashRouter`, `Link`, `NavLink`, `createBrowserRouter`, `createHashRouter`) in an Ink tree; use the memory router APIs. Severity: `error`.

```tsx
// bad
<BrowserRouter>
  <Box>
    <AppRoutes />
  </Box>
</BrowserRouter>

// good
<MemoryRouter>
  <Box>
    <AppRoutes />
  </Box>
</MemoryRouter>
```

### react-doctor/ink-no-focus-in-render

Disallow calling `focus()`, `focusNext()`, or `focusPrevious()` from `useFocusManager()` during render; move the call to an effect or input handler. Severity: `error`.

```tsx
// bad
function Form() {
  const { focus } = useFocusManager();
  focus("name");
  return <NameField />;
}

// good
function Form() {
  const { focus } = useFocusManager();
  useEffect(() => {
    focus("name");
  }, [focus]);
  return <NameField />;
}
```

### react-doctor/ink-no-layout-inside-text

Disallow Ink layout components (`<Box>`, `<Spacer>`, `<Static>`) inside `<Text>` or `<Transform>`. Severity: `error`.

```tsx
// bad
<Text>
  Name <Spacer /> Value
</Text>

// good
<Box>
  <Text>Name</Text>
  <Spacer />
  <Text>Value</Text>
</Box>
```

### react-doctor/ink-no-live-hooks-in-render-to-string

Disallow `useInput` and `usePaste` in components rendered only through `renderToString()`, where they never receive input. Severity: `error`.

```tsx
// bad
function Summary() {
  useInput(handleKey);
  return <Text>3 tests passed</Text>;
}
const output = renderToString(<Summary />);

// good
function Summary() {
  return <Text>3 tests passed</Text>;
}
const output = renderToString(<Summary />);
```

### react-doctor/ink-no-measure-element-in-render

Disallow calling `measureElement()` during render; measure in a layout effect, effect, callback ref, or event handler after Ink lays out the element. Severity: `error`.

```tsx
// bad
function Panel() {
  const ref = useRef(null);
  const { width } = measureElement(ref.current);
  return (
    <Box ref={ref}>
      <Text>{width}</Text>
    </Box>
  );
}

// good
function Panel() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    setWidth(measureElement(ref.current).width);
  }, []);
  return (
    <Box ref={ref}>
      <Text>{width}</Text>
    </Box>
  );
}
```

### react-doctor/ink-no-multiple-static

Disallow more than one unconditional `<Static>` in the same render root; combine the output into a single `<Static>`. Severity: `warn`.

```tsx
// bad
function Log({ tasks, warnings }) {
  return (
    <Box flexDirection="column">
      <Static items={tasks}>{(task) => <Text key={task.id}>{task.title}</Text>}</Static>
      <Static items={warnings}>{(warning) => <Text key={warning.id}>{warning.text}</Text>}</Static>
    </Box>
  );
}

// good
function Log({ entries }) {
  return (
    <Box flexDirection="column">
      <Static items={entries}>{(entry) => <Text key={entry.id}>{entry.text}</Text>}</Static>
    </Box>
  );
}
```

### react-doctor/ink-no-raw-text

Require text rendered by Ink to be wrapped in `<Text>` instead of placed directly inside `<Box>` or another non-text component. Severity: `error`.

```tsx
// bad
<Box>Loading...</Box>

// good
<Box>
  <Text>Loading...</Text>
</Box>
```

### react-doctor/ink-no-repeated-render

Disallow calling Ink's `render()` again on the same output before the first instance is unmounted; update it with `rerender()` instead. Severity: `error`.

```tsx
// bad
async function main() {
  render(<Loading />);
  const data = await loadData();
  render(<Results data={data} />);
}

// good
async function main() {
  const { rerender } = render(<Loading />);
  const data = await loadData();
  rerender(<Results data={data} />);
}
```

### react-doctor/ink-prefer-use-animation

Prefer Ink's `useAnimation()` over a `setInterval` frame counter inside an effect; it shares one timer across components and cleans up on unmount. Severity: `warn`.

```tsx
// bad
function Spinner() {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setFrame((f) => (f + 1) % frames.length), 80);
    return () => clearInterval(timer);
  }, []);
  return <Text>{frames[frame]}</Text>;
}

// good
function Spinner() {
  const { frame } = useAnimation({ interval: 80 });
  return <Text>{frames[frame % frames.length]}</Text>;
}
```

### react-doctor/ink-prefer-use-paste

Prefer Ink's `usePaste()` over detecting pasted text in a `useInput` handler by checking for newlines or multi-character input. Severity: `warn`.

```tsx
// bad
useInput((input) => {
  if (input.length > 1) setQuery((query) => query + input);
});

// good
usePaste((text) => {
  setQuery((query) => query + text);
});
```

### react-doctor/ink-static-is-append-only

Disallow passing `<Static>` a collection reordered with `sort()`, `reverse()`, `toSorted()`, or `toReversed()`, because `<Static>` never rewrites output it has already printed. Severity: `warn`.

```tsx
// bad
<Static items={logs.toReversed()}>{(log) => <Text key={log.id}>{log.text}</Text>}</Static>

// good
<Static items={logs}>{(log) => <Text key={log.id}>{log.text}</Text>}</Static>
```

### react-doctor/ink-static-requires-key

Require a `key` on the root element returned by a `<Static>` render function. Severity: `error`.

```tsx
// bad
<Static items={logs}>{(log) => <Text>{log.text}</Text>}</Static>

// good
<Static items={logs}>{(log) => <Text key={log.id}>{log.text}</Text>}</Static>
```

### react-doctor/ink-use-reactive-window-size

Disallow reading `process.stdout.columns` or `process.stdout.rows` in an Ink component; use `useWindowSize()` so the component re-renders on resize. Severity: `warn`.

```tsx
// bad
function Divider() {
  return <Text>{"-".repeat(process.stdout.columns)}</Text>;
}

// good
function Divider() {
  const { columns } = useWindowSize();
  return <Text>{"-".repeat(columns)}</Text>;
}
```

### react-doctor/ink-use-string-width-for-cursor

Disallow a string's `.length` as the `x` position passed to `useCursor().setCursorPosition()`; measure terminal columns with `string-width`. Severity: `warn`.

```tsx
// bad
function Prompt({ value }) {
  const cursor = useCursor();
  cursor.setCursorPosition({ x: value.length, y: 0 });
  return <Text>{value}</Text>;
}

// good
function Prompt({ value }) {
  const cursor = useCursor();
  cursor.setCursorPosition({ x: stringWidth(value), y: 0 });
  return <Text>{value}</Text>;
}
```

### react-doctor/ink-use-suspend-terminal

Require child processes started from a `useInput` handler with `stdio: "inherit"` to run inside `useApp().suspendTerminal()`, so Ink hands over the terminal first. Severity: `error`.

```tsx
// bad
function Notes({ file }) {
  useInput((input) => {
    if (input === "e") spawnSync("vim", [file], { stdio: "inherit" });
  });
  return <Text>Press e to edit</Text>;
}

// good
function Notes({ file }) {
  const { suspendTerminal } = useApp();
  useInput((input) => {
    if (input === "e") suspendTerminal(() => spawnSync("vim", [file], { stdio: "inherit" }));
  });
  return <Text>Press e to edit</Text>;
}
```

### react-doctor/ink-valid-aria-semantics

Require valid Ink accessibility props: `aria-role` and `aria-state` only on `<Box>`, only roles and states Ink supports, and no `aria-label` on an `aria-hidden` element. Severity: `error`.

```tsx
// bad
<Text aria-role="button">Submit</Text>

// good
<Box aria-role="button">
  <Text>Submit</Text>
</Box>
```

## React Doctor: Jotai

### react-doctor/jotai-derived-atom-returns-fresh-object

Disallow derived atoms that return a fresh object on every evaluation; use selectAtom with an equality function. Severity: `warn`.

```ts
// bad
const activeItemsAtom = atom((get) => ({ items: get(itemsAtom).filter((i) => i.active) }));

// good
const activeItemsAtom = selectAtom(itemsAtom, (items) => items.filter((i) => i.active), deepEquals);
```

### react-doctor/jotai-select-atom-in-render-body

Disallow calling selectAtom inside a component render; create the selected atom at module scope. Severity: `error`.

```tsx
// bad
function Profile() {
  const name = useAtomValue(selectAtom(userAtom, (u) => u.name));
}

// good
const nameAtom = selectAtom(userAtom, (u) => u.name);
function Profile() {
  const name = useAtomValue(nameAtom);
}
```

### react-doctor/jotai-tq-use-raw-query-atom

Read data from the raw query atom result instead of wrapping it in a data-only derived atom. Severity: `warn`.

```tsx
// bad
const todosAtom = atom((get) => get(todosQueryAtom).data);
const todos = useAtomValue(todosAtom);

// good
const todosQuery = useAtomValue(todosQueryAtom);
const todos = todosQuery.data;
```

## React Doctor: Motion

### react-doctor/motion-animate-presence-must-outlive-child

Require `AnimatePresence` to stay mounted and wrap the condition that removes its child, so the exit animation can run. Severity: `warn`.

```tsx
// bad
<main>
  {isOpen && (
    <AnimatePresence>
      <motion.div exit={{ opacity: 0 }} />
    </AnimatePresence>
  )}
</main>

// good
<main>
  <AnimatePresence>
    {isOpen && <motion.div key="modal" initial={{ opacity: 0 }} exit={{ opacity: 0 }} />}
  </AnimatePresence>
</main>
```

### react-doctor/motion-animate-presence-requires-key

Require a `key` on every direct child when `AnimatePresence` has more than one child. Severity: `warn`.

```tsx
// bad
<AnimatePresence>
  <motion.div exit={{ opacity: 0 }} />
  <motion.aside exit={{ x: "100%" }} />
</AnimatePresence>

// good
<AnimatePresence>
  <motion.div key="backdrop" exit={{ opacity: 0 }} />
  <motion.aside key="panel" exit={{ x: "100%" }} />
</AnimatePresence>
```

### react-doctor/motion-animate-presence-wait-single-child

Disallow more than one direct child inside `AnimatePresence mode="wait"`. Severity: `warn`.

```tsx
// bad
<AnimatePresence mode="wait">
  <motion.div key="intro" exit={{ opacity: 0 }} />
  <motion.div key="details" exit={{ opacity: 0 }} />
</AnimatePresence>

// good
<AnimatePresence mode="wait">
  <motion.div key={step} exit={{ opacity: 0 }} />
</AnimatePresence>
```

### react-doctor/motion-create-in-render

Disallow calling `motion.create()` during render; create Motion components at module scope. Severity: `warn`.

```tsx
// bad
function NavItem() {
  const MotionLink = motion.create(Link);
  return <MotionLink animate={{ opacity: 1 }} />;
}

// good
const MotionLink = motion.create(Link);
function NavItem() {
  return <MotionLink animate={{ opacity: 1 }} />;
}
```

### react-doctor/motion-drag-axis-constraint-mismatch

Require `dragConstraints` to bound the axis chosen by `drag="x"` or `drag="y"`, with paired bounds in ascending order. Severity: `warn`.

```tsx
// bad
<motion.div drag="x" dragConstraints={{ top: 0, bottom: 300 }} />

// good
<motion.div drag="x" dragConstraints={{ left: 0, right: 300 }} />
```

### react-doctor/motion-imperative-animation-in-render

Disallow starting imperative Motion animations (`animate()`, `controls.start()`, motion value `.set()`) during render; run them in an effect or event handler. Severity: `error`.

```tsx
// bad
const scale = useMotionValue(1);
scale.set(count > 0 ? 1.2 : 1);

// good
const scale = useMotionValue(1);
useEffect(() => {
  scale.set(count > 0 ? 1.2 : 1);
}, [count, scale]);
```

### react-doctor/motion-keyframe-times-mismatch

Require `transition.times` to have one entry per keyframe. Severity: `error`.

```tsx
// bad
<motion.div animate={{ opacity: [0, 1, 0] }} transition={{ duration: 2, times: [0, 1] }} />

// good
<motion.div animate={{ opacity: [0, 1, 0] }} transition={{ duration: 2, times: [0, 0.2, 1] }} />
```

### react-doctor/motion-layout-on-inline-element

Disallow Motion `layout` and `layoutId` animations on elements styled `display: inline`. Severity: `warn`.

```tsx
// bad
<motion.span layout className="inline">
  {label}
</motion.span>

// good
<motion.span layout className="inline-block">
  {label}
</motion.span>
```

### react-doctor/motion-unstable-layout-id-in-iteration

Disallow `layoutId` values in a mapped list that every item shares or that derive from the iteration index; derive them from stable item identity. Severity: `warn`.

```tsx
// bad
items.map((item, index) => <motion.li key={item.id} layoutId={`card-${index}`} />);

// good
items.map((item) => <motion.li key={item.id} layoutId={`card-${item.id}`} />);
```

### react-doctor/motion-use-transform-range-length

Require `useTransform` input and output ranges to have the same length. Severity: `error`.

```ts
// bad
const opacity = useTransform(scrollY, [0, 100, 200], [1, 0]);

// good
const opacity = useTransform(scrollY, [0, 100, 200], [1, 0.5, 0]);
```

### react-doctor/motion-value-constructor-in-render

Disallow calling `motionValue()` during render; use `useMotionValue()` instead. Severity: `warn`.

```tsx
// bad
function Box() {
  const x = motionValue(0);
  return <motion.div style={{ x }} />;
}

// good
function Box() {
  const x = useMotionValue(0);
  return <motion.div style={{ x }} />;
}
```

### react-doctor/motion-value-subscription-in-render

Disallow subscribing to a Motion value with `.on()` during render; use `useMotionValueEvent()` or an effect with cleanup. Severity: `error`.

```tsx
// bad
const x = useMotionValue(0);
x.on("change", onMove);

// good
const x = useMotionValue(0);
useMotionValueEvent(x, "change", onMove);
```

### react-doctor/no-conflicting-spring-options

Disallow spring transitions that mix `stiffness`/`damping`/`mass` with `duration`/`bounce`. Severity: `warn`.

```tsx
// bad
<motion.div animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, duration: 0.4 }} />

// good
<motion.div animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} />
```

### react-doctor/no-static-motion-config-never

Disallow a hard-coded `reducedMotion="never"` on `MotionConfig` in app root files (`app/layout`, `pages/_app`, `App`, `main`, `root`). Severity: `warn`.

```tsx
// bad
<MotionConfig reducedMotion="never">
  <Routes />
</MotionConfig>

// good
<MotionConfig reducedMotion="user">
  <Routes />
</MotionConfig>
```

## React Doctor: React Native

### react-doctor/rn-animation-reaction-as-derived

Disallow `useAnimatedReaction` callbacks that only copy one shared value into another; use `useDerivedValue` instead. Severity: `warn`.

```tsx
// bad
useAnimatedReaction(
  () => progress.value,
  (value) => {
    opacity.value = value;
  },
);

// good
const opacity = useDerivedValue(() => progress.value);
```

### react-doctor/rn-bottom-sheet-no-ignored-scroll-prop

Disallow `scrollEventThrottle`, `decelerationRate`, and `onScrollBeginDrag` on `BottomSheetScrollView`, which ignores them. Severity: `warn`.

```tsx
// bad
<BottomSheetScrollView scrollEventThrottle={16}>{content}</BottomSheetScrollView>;

// good
<BottomSheetScrollView>{content}</BottomSheetScrollView>;
```

### react-doctor/rn-bottom-sheet-no-state-in-on-animate

Disallow React state updates inside a Bottom Sheet `onAnimate` handler; use `animatedIndex`, `animatedPosition`, or `onChange` instead. Severity: `warn`.

```tsx
// bad
function Sheet() {
  const [index, setIndex] = useState(0);
  return <BottomSheet onAnimate={(from, to) => setIndex(to)}>{content}</BottomSheet>;
}

// good
function Sheet() {
  const [index, setIndex] = useState(0);
  return <BottomSheet onChange={setIndex}>{content}</BottomSheet>;
}
```

### react-doctor/rn-bottom-sheet-use-integrated-scrollable

Require `@gorhom/bottom-sheet`'s integrated scrollables instead of React Native's `ScrollView`, `FlatList`, `SectionList`, or `VirtualizedList` inside a Bottom Sheet. Severity: `warn`.

```tsx
// bad
<BottomSheet snapPoints={snapPoints}>
  <ScrollView>{content}</ScrollView>
</BottomSheet>;

// good
<BottomSheet snapPoints={snapPoints}>
  <BottomSheetScrollView>{content}</BottomSheetScrollView>
</BottomSheet>;
```

### react-doctor/rn-detox-missing-await

Require `await` on Detox actions, `waitFor(...)` chains, and `expect(element(...))` assertions in e2e tests. Severity: `warn`.

```ts
// bad
it("signs in", async () => {
  element(by.id("submit")).tap();
});

// good
it("signs in", async () => {
  await element(by.id("submit")).tap();
});
```

### react-doctor/rn-list-callback-per-row

Disallow inline event handlers inside an inline list `renderItem`; hoist the handler with `useCallback` and pass the row id. Severity: `warn`.

```tsx
// bad
<FlatList
  data={items}
  renderItem={({ item }) => <Row title={item.title} onPress={() => select(item.id)} />}
/>;

// good
const renderItem = useCallback(
  ({ item }) => <Row id={item.id} title={item.title} onSelect={select} />,
  [select],
);

<FlatList data={items} renderItem={renderItem} />;
```

### react-doctor/rn-list-data-mapped

Disallow passing a freshly built array (`.map`, `.filter`, spread, and similar) as a list's `data` prop; memoize it with `useMemo`. Severity: `warn`.

```tsx
// bad
<FlatList data={items.filter((item) => item.visible)} renderItem={renderItem} />;

// good
const visibleItems = useMemo(() => items.filter((item) => item.visible), [items]);

<FlatList data={visibleItems} renderItem={renderItem} />;
```

### react-doctor/rn-list-missing-estimated-item-size

Require `estimatedItemSize` (or `estimatedListSize`) on FlashList and LegendList lists that receive `data`. Severity: `warn`.

```tsx
// bad
<FlashList data={items} renderItem={renderItem} />;

// good
<FlashList data={items} renderItem={renderItem} estimatedItemSize={72} />;
```

### react-doctor/rn-list-recyclable-without-types

Require `getItemType` on recycling FlashList or LegendList lists whose `renderItem` returns different row shapes. Severity: `warn`.

```tsx
// bad
const renderItem = ({ item }) =>
  item.type === "header" ? <SectionHeader title={item.title} /> : <PostRow post={item} />;

<LegendList data={feed} renderItem={renderItem} estimatedItemSize={80} recycleItems />;

// good
<LegendList
  data={feed}
  renderItem={renderItem}
  getItemType={(item) => item.type}
  estimatedItemSize={80}
  recycleItems
/>;
```

### react-doctor/rn-no-deep-imports

Disallow deep imports from `react-native/Libraries/...`; import from the `react-native` package root. Severity: `warn`.

```tsx
// bad
import { Text } from "react-native/Libraries/Text/Text";

// good
import { Text } from "react-native";
```

### react-doctor/rn-no-deprecated-modules

Disallow importing modules that were removed from React Native core, such as `AsyncStorage` or `Picker`, from `react-native`; use the community package. Severity: `error`.

```tsx
// bad
import { AsyncStorage } from "react-native";

// good
import AsyncStorage from "@react-native-async-storage/async-storage";
```

### react-doctor/rn-no-falsy-and-render

Disallow `&&` rendering with a numeric left side outside `<Text>`, which renders a bare `0` and crashes React Native. Severity: `error`.

```tsx
// bad
<View>{unreadCount && <Badge count={unreadCount} />}</View>;

// good
<View>{unreadCount > 0 && <Badge count={unreadCount} />}</View>;
```

### react-doctor/rn-no-image-children

Disallow children inside React Native's `<Image>`; use `<ImageBackground>` to layer content over an image. Severity: `error`.

```tsx
// bad
<Image source={cover}>
  <Text>{title}</Text>
</Image>;

// good
<ImageBackground source={cover}>
  <Text>{title}</Text>
</ImageBackground>;
```

### react-doctor/rn-no-inline-flatlist-renderitem

Disallow inline `renderItem` functions on FlatList, SectionList, FlashList, and other virtualized lists; use a named function or `useCallback`. Severity: `warn`.

```tsx
// bad
<FlatList data={items} renderItem={({ item }) => <Row item={item} />} />;

// good
const renderItem = ({ item }) => <Row item={item} />;

<FlatList data={items} renderItem={renderItem} />;
```

### react-doctor/rn-no-inline-object-in-list-item

Disallow inline object and array props inside an inline list `renderItem`, which make `memo()` rows redraw every time. Severity: `warn`.

```tsx
// bad
<FlatList data={items} renderItem={({ item }) => <Row item={item} style={{ padding: 12 }} />} />;

// good
const renderItem = ({ item }) => <Row item={item} style={styles.row} />;

<FlatList data={items} renderItem={renderItem} />;
```

### react-doctor/rn-no-legacy-expo-packages

Disallow unmaintained packages such as `expo-av`, `expo-permissions`, `expo-app-loading`, and `react-native-fast-image`; use their maintained replacements. Severity: `warn`.

```tsx
// bad
import { Video } from "expo-av";

// good
import { useVideoPlayer, VideoView } from "expo-video";
```

### react-doctor/rn-no-legacy-shadow-styles

Disallow platform-specific shadow styles (`shadowColor`, `shadowOffset`, `shadowOpacity`, `shadowRadius`, `elevation`); use `boxShadow`. Severity: `warn`.

```ts
// bad
const styles = StyleSheet.create({
  card: { shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, elevation: 3 },
});

// good
const styles = StyleSheet.create({
  card: { boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)" },
});
```

### react-doctor/rn-no-raw-text

Disallow raw text rendered outside a `<Text>` component, which crashes on React Native. Severity: `error`.

```tsx
// bad
<View>Hello, world</View>

// good
<View>
  <Text>Hello, world</Text>
</View>
```

### react-doctor/rn-no-renderitem-key

Disallow `key` on the element returned from a list's `renderItem`; set `keyExtractor` on the list instead. Severity: `warn`.

```tsx
// bad
<FlatList data={users} renderItem={({ item }) => <UserRow key={item.id} user={item} />} />

// good
<FlatList
  data={users}
  keyExtractor={(user) => user.id}
  renderItem={({ item }) => <UserRow user={item} />}
/>
```

### react-doctor/rn-no-scroll-state

Disallow calling a `useState` setter from an `onScroll` handler; track the position with a Reanimated shared value or a ref. Severity: `error`.

```tsx
// bad
const [offsetY, setOffsetY] = useState(0);
<ScrollView onScroll={(event) => setOffsetY(event.nativeEvent.contentOffset.y)} />;

// good
const offsetY = useSharedValue(0);
const onScroll = useAnimatedScrollHandler((event) => {
  offsetY.value = event.contentOffset.y;
});
<Animated.ScrollView onScroll={onScroll} />;
```

### react-doctor/rn-no-scrollview-mapped-list

Disallow rendering a mapped list inside `ScrollView`; use a virtualized list such as FlashList, LegendList, or FlatList. Severity: `warn`.

```tsx
// bad
<ScrollView>
  {messages.map((message) => (
    <MessageRow key={message.id} message={message} />
  ))}
</ScrollView>

// good
<FlatList
  data={messages}
  keyExtractor={(message) => message.id}
  renderItem={({ item }) => <MessageRow message={item} />}
/>
```

### react-doctor/rn-platform-shaking-use-direct-import

Require importing `Platform` directly from `react-native` instead of reaching it through a namespace import, so Expo can remove the other platform's branches. Severity: `warn`.

```ts
// bad
import * as ReactNative from "react-native";
const isIOS = ReactNative.Platform.OS === "ios";

// good
import { Platform } from "react-native";
const isIOS = Platform.OS === "ios";
```

### react-doctor/rn-pressable-shared-value-mutation

Disallow mutating a Reanimated shared value from a `Pressable` or `Touchable*` press handler; drive the animation from `Gesture.Tap()` so it runs on the UI thread. Severity: `warn`.

```tsx
// bad
function LikeButton() {
  const scale = useSharedValue(1);
  return (
    <Pressable
      onPressIn={() => {
        scale.value = withSpring(0.9);
      }}
    >
      <HeartIcon />
    </Pressable>
  );
}

// good
function LikeButton() {
  const scale = useSharedValue(1);
  const tap = Gesture.Tap().onBegin(() => {
    scale.value = withSpring(0.9);
  });
  return (
    <GestureDetector gesture={tap}>
      <HeartIcon />
    </GestureDetector>
  );
}
```

### react-doctor/rn-reanimated-4-no-legacy-spring-thresholds

Disallow the Reanimated 3 `restDisplacementThreshold` and `restSpeedThreshold` options in `withSpring`; use Reanimated 4's `energyThreshold` instead. Severity: `warn`.

```ts
// bad
offset.value = withSpring(0, { restDisplacementThreshold: 0.01, restSpeedThreshold: 2 });

// good
offset.value = withSpring(0, { energyThreshold: 6e-9 });
```

### react-doctor/rn-reanimated-4-no-removed-api

Disallow Reanimated APIs removed in Reanimated 4, such as `useAnimatedGestureHandler`, `useWorkletCallback`, and `combineTransition`. Severity: `warn`.

```ts
// bad
const onDrag = useAnimatedGestureHandler({
  onActive: (event) => {
    offsetX.value = event.translationX;
  },
});

// good
const pan = Gesture.Pan().onUpdate((event) => {
  offsetX.value = event.translationX;
});
```

### react-doctor/rn-reanimated-4-use-worklets-scheduler

Require the `react-native-worklets` schedulers instead of Reanimated's `runOnJS`, `runOnUI`, `executeOnUIRuntimeSync`, and `runOnRuntime` when migrating to Reanimated 4. Severity: `warn`.

```ts
// bad
import { runOnJS } from "react-native-reanimated";
runOnJS(onComplete)(result);

// good
import { scheduleOnRN } from "react-native-worklets";
scheduleOnRN(onComplete, result);
```

### react-doctor/rn-scrollview-dynamic-padding

Disallow dynamic `paddingTop` or `paddingBottom` in an inline `contentContainerStyle` on scroll views and lists; use `contentInset` instead. Severity: `warn`.

```tsx
// bad
<ScrollView contentContainerStyle={{ paddingBottom: keyboardHeight }} />

// good
<ScrollView contentInset={{ bottom: keyboardHeight }} />
```

### react-doctor/rn-scrollview-flex-in-content-container

Disallow `flex` on a scroll view's `contentContainerStyle`; use `flexGrow: 1` instead. Severity: `warn`.

```tsx
// bad
<ScrollView contentContainerStyle={{ flex: 1 }} />

// good
<ScrollView contentContainerStyle={{ flexGrow: 1 }} />
```

### react-doctor/rn-style-prefer-boxshadow

Prefer a cross-platform `boxShadow` over the iOS-only `shadow*` keys or the Android-only `elevation`. Severity: `warn`.

```ts
// bad
const styles = StyleSheet.create({
  card: { shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 8 },
});

// good
const styles = StyleSheet.create({
  card: { boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)" },
});
```

## React Doctor: View Transitions

### react-doctor/no-document-start-view-transition

Use React's view transition integration instead of calling document.startViewTransition directly. Severity: `warn`.

```tsx
// bad
document.startViewTransition(() => {
  flushSync(() => setActiveTab(next));
});

// good
startTransition(() => setActiveTab(next));
```

### react-doctor/no-flush-sync

Disallow flushSync; it forces synchronous re-renders and defeats concurrent rendering. Severity: `warn`.

```tsx
// bad
flushSync(() => setCount(count + 1));

// good
setCount(count + 1);
```

## React Doctor: Zod v4

### react-doctor/zod-v4-no-deprecated-error-apis

Disallow Zod v3 error parameters such as required_error and invalid_type_error; use the unified error parameter. Severity: `warn`.

```ts
// bad
z.string({ required_error: "Name is required" });

// good
z.string({ error: "Name is required" });
```

### react-doctor/zod-v4-no-deprecated-error-customization

Disallow deprecated per-check message and errorMap customization; use the error parameter. Severity: `warn`.

```ts
// bad
z.string().min(5, { message: "Too short" });

// good
z.string().min(5, { error: "Too short" });
```

### react-doctor/zod-v4-no-deprecated-schema-apis

Disallow deprecated Zod v3 schema APIs in favor of their v4 replacements. Severity: `warn`.

```ts
// bad
const Schema = z.object({ name: z.string() }).strict();

// good
const Schema = z.strictObject({ name: z.string() });
```

### react-doctor/zod-v4-prefer-top-level-string-formats

Use top-level string format schemas instead of string method chains. Severity: `warn`.

```ts
// bad
const Email = z.string().email();

// good
const Email = z.email();
```

## React Doctor: Zustand

### react-doctor/zustand-no-fresh-selector-result

Disallow Zustand selectors that return a new object or array on every call; select a stable field or wrap the selector in `useShallow`. Severity: `error`.

```tsx
// bad
const { items, total } = useCartStore((state) => ({ items: state.items, total: state.total }));

// good
const { items, total } = useCartStore(
  useShallow((state) => ({ items: state.items, total: state.total })),
);
```

### react-doctor/zustand-no-get-during-initialization

Disallow calling `get()` while a Zustand store's initial state is being created. Severity: `error`.

```ts
// bad
const useCounterStore = create((set, get) => ({
  count: 1,
  doubled: get().count * 2,
}));

// good
const useCounterStore = create((set, get) => ({
  count: 1,
  doubled: () => get().count * 2,
}));
```

### react-doctor/zustand-no-mutating-state

Disallow mutating Zustand state in place before passing it to `set`; create a new object, array, Map, or Set. Severity: `error`.

```ts
// bad
addTodo: (todo) =>
  set((state) => {
    state.todos.push(todo);
    return { todos: state.todos };
  }),

// good
addTodo: (todo) => set((state) => ({ todos: [...state.todos, todo] })),
```

### react-doctor/zustand-no-whole-store-destructure

Disallow calling a Zustand store hook without a selector during render, which subscribes the component to the whole store. Severity: `warn`.

```tsx
// bad
function BearCounter() {
  const { bears } = useBearStore();
  return <h1>{bears} bears</h1>;
}

// good
function BearCounter() {
  const bears = useBearStore((state) => state.bears);
  return <h1>{bears} bears</h1>;
}
```

<!-- rules:end -->

## Development

```sh
pnpm install
pnpm test
pnpm lint
pnpm readme
```

TypeScript builds each `src/*.ts` module and its declarations into `dist/`, which is gitignored and published; `package.json` `exports` is the public list. The CLI copies the tracked `bin/template.ts`, and the vendored `anti-slop/index.js` stays committed.

Every script that reads `dist/` builds it first, so nothing reads a stale build.

`pnpm readme` rewrites the parts of this README between `<!-- name:start -->` and `<!-- name:end -->` from `src/index.ts` and the installed oxlint, and `pnpm check:readme` fails when they are stale. The comment directly above a rule or an override in `src/index.ts` is the reason printed here. A rule's description and example are written by hand, in its section.
