# Open decisions

Choices about this package that nobody has made yet. Each entry says what the code does today, what a change would alter for the repos that install the package, the options, and what to check first. Remove an entry when it is decided.

Counts of "managed repos" are from their default branches on 2026-11-13.

## Three react-doctor rules are stricter here than upstream

**Today.** `src/index.ts` enables the react-doctor rules at the severity the plugin gives them, with three exceptions that are `error` here and `warn` upstream:

- `react-doctor/no-nested-component-definition`: a component defined inside another component, so React recreates it and drops its state on every parent render.
- `react-doctor/no-adjust-state-on-prop-change`: an effect that adjusts state after a prop changes.
- `react-doctor/query-destructure-result`: spreading a whole TanStack Query result, which subscribes to every field.

They have been `error` since the plugin was adopted. Each carries a comment saying so, which is what lets `src/react-doctor.test.js` pass.

**Why it is open.** The config says it follows upstream severities, and these three do not. Moving them to `warn` means a new violation no longer fails a consumer's lint. No managed repo suppresses any of the three, so nothing changes for existing code either way.

**Options.**

1. Keep them at `error` and replace each comment with the reason the rule deserves it. Recommended: every managed repo already passes at `error`, so it costs nothing, and going to `warn` only loosens the check. The first rule is a real bug, not advice.
2. Align all three to `warn`. The config then has no severity of its own in the react-doctor block, and a plugin upgrade is the only thing that can change one. It is a behaviour change, so it needs a changeset.

**Check first.** Nothing. To recount the suppressions in a consumer: `git grep -nE "disable.*react-doctor/(no-nested-component-definition|no-adjust-state-on-prop-change|query-destructure-result)"`.

**Afterwards.** With option 2 the three comments go. With option 1 they become reasons instead of history.

## Two react-doctor rules are left out with no recorded reason

**Today.** `src/react-doctor.test.js` accounts for every rule the installed plugin exports. Two of the rules it leaves out by name carry `no reason was recorded`: `duplicate-jsx-subtree` and `no-high-complexity-react-function`. Both are `warn` upstream and on by default there.

**Why it is open.** Enabling either adds warnings in every consumer. Leaving them out without a reason means the next person cannot tell a choice from an oversight.

**Options.**

1. `duplicate-jsx-subtree`: upstream marks it `execution: "project"`, like the dead-code rules it ships off, so it probably does nothing when oxlint runs it one file at a time. Recommended: confirm that, then record it as the reason.
2. `no-high-complexity-react-function`: enable it at `warn`, or leave it out because the managed repos already run fallow's complexity gate. Recommended: measure first, and enable it only if what it reports is not what fallow already reports.

**Check first.** In one React consumer, set both rules to `"warn"` in its `oxlint.config.ts` and run:

```sh
pnpm exec oxlint . --format=json | jq '[.diagnostics[].code] | map(select(test("duplicate-jsx-subtree|no-high-complexity-react-function"))) | group_by(.) | map({(.[0]): length}) | add'
```

**Afterwards.** The `NO_REASON` constant in `src/react-doctor.test.js` goes.

## The shadcn plugin warns about an old `cn` and the lint still passes

**Today.** The `oxlint-config-awesomeness/shadcn` preset (`src/shadcn.ts`) registers `@shadcn/lint`, and `lint-astro` (`src/lint-astro.ts`) runs the same plugin over Astro templates. For each linted file the plugin resolves the `cn` package from that file's directory. If the copy it finds is older than 0.3.2, it prints this once and checks classes against its own bundled 0.3.2 grammar:

```
[@shadcn/lint] This project's cn is 0.2.6. The linter's grammar needs cn 0.3.2 or later, so it used its bundled cn 0.3.2 instead.
```

Both `oxlint` and `lint-astro` then exit 0. It happens in a workspace that hoists dependencies when the hoisted `cn` is the old one the `shadcn` CLI depends on, while the package that owns the components declares a newer one. The Astro theme's lint prints it on every run.

**Why it is open.** The lint passes while checking classes against a grammar that is not the one the app merges with, and nothing fails. Making it fail changes what the `lint-astro` bin does, which is part of the published contract.

**Options.**

1. Leave it as a warning. Nothing breaks, and the message stays in the logs where nobody reads it.
2. Fix it where `cn` is resolved: the consumer declares `cn` at the workspace root, at the version its components use, and the README's shadcn section states the requirement. Nothing changes in this package's code. Recommended.
3. Make `lint-astro` exit 1 when the plugin prints the warning. It means reading another package's log output, and `oxlint` would still pass on the same repo. Not recommended.

**Check first.** Which consumers print it: `pnpm lint 2>&1 | grep '@shadcn/lint'` in each repo that extends the preset.

**Afterwards.** With option 2 the warning disappears and there is nothing to build here.

## `strict-void-return` rejects `promisify(execFile)`

**Today.** `@typescript-eslint/strict-void-return` is on at `error` through the `pedantic` category. It reports `await promisify(execFile)(...)`, the form Node documents, because `execFile` returns a `ChildProcess`. Writing the promise by hand then trips `@typescript-eslint/prefer-promise-reject-errors`, which does not read `ExecFileException` as an `Error`. So `src/lint-astro.ts` builds the promise by hand and wraps the error in a new `Error` with `cause`. The friction entry is `.agents/friction-log/20261112221150-strict-void-return/`, mirrored as [issue 104](https://github.com/pedroapfilho/oxlint-config-awesomeness/issues/104).

**Why it is open.** Both look like false positives in oxlint-tsgolint, and neither is reported there. Relaxing either rule in the config would do it for every consumer.

**Options.**

1. Keep both rules as they are, write the promise by hand where it comes up, and report both cases to oxlint-tsgolint with the example from the friction entry. Recommended: no managed repo suppresses `strict-void-return`, and only one calls `promisify` on a child-process function.
2. Turn `strict-void-return` down to `warn` or off. Every consumer loses the check for the cases it is right about, such as an async function passed where a void callback is expected.

**Check first.** Whether upstream agrees these are bugs. That is the report itself.

**Afterwards.** Once tsgolint accepts both forms, the hand-written promise in `src/lint-astro.ts` becomes `promisify(execFile)` and the friction entry closes.

## Two warnings are waiting to become errors

**Today.** `src/index.ts` keeps two rules at `warn` for reasons that were meant to be temporary:

- `awesomeness/require-disable-reason` has a `shortcut:` comment: warn while the managed repos still carry unexplained disable directives, error once they are clean. Nothing checks that condition.
- `anti-slop/no-shape-in-symbol-names` warns because it matches any identifier containing "shape". The case that made it noisy, zod's `schema.shape`, is no longer reported: the vendored rule skips member names.

**Why it is open.** Promoting either to `error` fails the lint of every consumer that still has one warning from it.

**Options.**

1. Promote each rule once its count across the consumers is zero. Recommended for `require-disable-reason`, since that is the condition its comment already states.
2. For `no-shape-in-symbol-names`, promote it if the remaining hits are names somebody chose, or keep `warn` and write the reason that still holds.
3. Leave both at `warn` and delete the `shortcut:` comment, which then promises nothing.

**Check first.** The warning count in each consumer:

```sh
pnpm exec oxlint . --format=json | jq '[.diagnostics[].code] | map(select(. == "awesomeness(require-disable-reason)" or . == "anti-slop(no-shape-in-symbol-names)")) | group_by(.) | map({(.[0]): length}) | add'
```

No managed repo suppresses either rule inline.

**Afterwards.** The `shortcut:` comment goes, and so do two "Warn, not error" notes in the README, which `pnpm readme` rewrites.

## The eight 5.2.0 rules warn

**Today.** The eight rules added in 5.2.0 are `warn`. On 2026-12-03 they reported 406 warnings on the default branches of the 31 managed repos, 255 of them in accon:

| Rule                                       | Warnings |
| ------------------------------------------ | -------- |
| `awesomeness/no-silent-catch`              | 173      |
| `awesomeness/no-class-assertions-in-tests` | 96       |
| `awesomeness/no-undeclared-import`         | 84       |
| `awesomeness/no-narrative-comments`        | 40       |
| `awesomeness/no-invisible-unicode`         | 7        |
| `awesomeness/no-compat-shims`              | 4        |
| `awesomeness/require-shortcut-format`      | 2        |
| `awesomeness/no-async-array-callback`      | 0        |

**Why it is open.** Three of the eight match prose, and `no-silent-catch` judges intent, so each can be wrong about one case. As errors they fail the lint of every repo that still has a warning.

**Options.**

1. Promote a rule once its count across the consumers is zero and it has gone a release without a reported false positive. Recommended for `no-class-assertions-in-tests`, `no-undeclared-import` and `no-invisible-unicode`, which read syntax and manifests and not prose.
2. Keep the three comment rules and `no-silent-catch` at `warn` for good, as `no-novel-comments` is, and write that reason in `src/index.ts`. Recommended.
3. Promote all eight in 5.3.0 and let each consumer clean up in its bump PR.

**Check first.** The count in each consumer:

```sh
pnpm exec oxlint . --format=json | jq '[.diagnostics[].code] | map(select(startswith("awesomeness("))) | group_by(.) | map({(.[0]): length}) | add'
```

**Afterwards.** A promoted rule loses its "Warn, not error" sentence in `src/index.ts`, and `pnpm readme` rewrites its section.

## `no-async-array-callback` repeats the type-aware rules in TypeScript files

**Today.** The rule is `warn` in every file, test files included, and reported nothing in the 31 managed repos. A floating `map` in a test is the same bug, and `await Promise.all(items.map(async …))` is not reported anywhere. In a TypeScript file with type-aware linting on, the same code is already an error: `forEach(async …)` from `@typescript-eslint/no-misused-promises` and `strict-void-return`, `filter(async …)` and `some(async …)` from `no-misused-promises`, a discarded `map(async …)` from `no-floating-promises`, and `sort(async …)` from the compiler. So there a warning appears beside an error. What only this rule reports: any of it in a `.js` file, where the type-aware rules are off, any of it in a repo that sets `typeAware: false`, a `map(async …)` kept in a variable or returned and never collected, and a `reduce` that does not await its accumulator. accon sets `typeAware: false` until it moves to TypeScript 7, so there this rule is the only one that sees these.

It matches the method name on any receiver, because it runs without types: a Node stream's `map(async …)` would be reported. A `reduce` whose callback awaits its accumulator is allowed, since that is how a reduce runs promises in sequence, and accon has one.

**Why it is open.** The config does not report one mistake twice anywhere else. Narrowing the rule takes the check away from accon.

**Options.**

1. Keep it everywhere while a managed repo runs without type-aware linting. Nothing reports today, so the duplicate costs nothing until someone writes the bug, and then two rules say so. Recommended.
2. Turn it off at the root and on in the `**/*.js` override, where nothing else covers it. accon loses the check, and a type-aware repo loses the two cases the type-aware rules miss.
3. Keep it everywhere and report only what the type-aware rules cannot see: the `map` in a variable or a `return`, and `reduce`. accon loses the rest.

**Check first.** Whether accon has turned `typeAware` on: `git grep -n typeAware -- oxlint.config.ts`.

**Afterwards.** With option 2 the root entry becomes `off` with that reason and the override gains one line.

## A comment makes an empty catch deliberate

**Today.** `awesomeness/no-silent-catch` leaves an empty catch alone when a comment inside gives the reason, as core `no-empty` does. A comment that only says `ignore` or `no-op` does not count, and neither does one beside a placeholder `return null`. An empty catch with no comment stays with `no-empty`, so the two rules never report the same block. In test files both are off.

The stricter form, where only a `shortcut:` comment exempts a catch, was measured on the managed repos: 281 warnings where the rule now gives 173. The 108 extra are catches like `// The hook reports the failure.` and `// Private windows can refuse storage; the API still has every order.`, 83 of them in accon. They state a decision, not a stopgap, so `shortcut: <the limit>, <when to upgrade>` is the wrong form for them.

**Why it is open.** The exemption lets a lazy sentence through. Without it accon rewrites 83 reasoned comments as disable directives that say the same thing.

**Options.**

1. Keep the comment exemption for a catch that does nothing. Recommended.
2. Exempt only `shortcut:`. Each of the 108 becomes a `shortcut:` or an `oxlint-disable-next-line` with the same sentence.
3. Extend the exemption to a catch that returns a placeholder beside a reason. Five more catches go quiet, and so does `// return null on error`.

**Check first.** Read accon's commented catches: `git grep -nA1 -E "catch \{$" -- "*.ts" "*.tsx"`.

**Afterwards.** With option 2 the `isReason` check and its fixtures go.

## Which `try` may return a placeholder

**Today.** `awesomeness/no-silent-catch` does not report a catch whose `try` awaits nothing and calls a parser, a decoder or web storage: `JSON.parse`, `new URL`, `new RegExp`, `Intl.*`, `decodeURIComponent`, `atob`, `BigInt`, any `parse*` or `decode*`, `localStorage`, `sessionStorage`, `getItem`. The `try` may hold more than the one call, because the usual guard parses and then validates. Two more shapes pass: a `try` that ends in one literal while the catch returns another (`return true` and `return false`), with `.then(() => true).catch(() => false)`, and a `.catch` directly on `.json()`, `.text()` or `.formData()`.

A `try` that awaits is always reported, so `try { return await verify(token) } catch { return false }` is. The managed repos have six of those signature checks.

**Why it is open.** The list of names is a guess at intent. Measured on the managed repos, against the 173 warnings the rule gives today:

| Guard                                              | Warnings |
| -------------------------------------------------- | -------- |
| None                                               | 260      |
| Only a `try` of one statement that calls a parser  | 208      |
| A synchronous `try` that calls a parser or storage | 173      |
| Any synchronous `try`                              | 161      |

**Options.**

1. Keep the synchronous parser and storage guard. Recommended.
2. Require a one-statement `try`. 35 guards that parse and validate in one block are reported.
3. Allow any synchronous `try`. Twelve more go quiet, among them `try { return getServerConfig() } catch { return null }`, which hides a missing setting.
4. Allow `return null` wherever the function's declared return type includes `null`. Not built: `Promise<User | null>` on a database read is the case the rule exists for.

**Check first.** Nothing.

**Afterwards.** Options 2 and 3 change one condition and its fixtures.

## A logger call counts as doing nothing

**Today.** `awesomeness/no-silent-catch` reports a catch whose only call is to `console`, `log` or an object named `logger`. The managed repos have 27, and 23 of them call a structured logger in a job or after the main work is done: `logger.error("card nonce gap fill failed", …)` after a best-effort cleanup, `log.error(…)` when a notification email fails. Any other call in the catch, such as an error reporter or a metric, makes it handled.

**Why it is open.** The rule cannot see whether a logger pages someone. Where it does, logging and carrying on is the design.

**Options.**

1. Keep it. A repo whose logger is its alerting wraps it in a function with a name that says so, such as `reportFailure`. Recommended.
2. Report only `console.*`. Four of the 27 remain.
3. Add an option that lists the logger names that count as handling.

**Check first.** Which managed repos alert from their logs.

**Afterwards.** Option 3 adds a schema and fixtures.

## `no-silent-catch` is off in test files and on in end-to-end helpers

**Today.** The test override turns the rule off, beside `no-empty`. With it on, the rule reports 19 more catches in the managed repos' test files, each a rejection the test provokes on purpose, such as `await wallet().signIn().catch(() => undefined)`. Helpers outside the test globs are still checked: 39 warnings are in accon's `tests/journeys` and `tests/acceptance`, and 21 in walletwright's Playwright driver, mostly `.isVisible().catch(() => false)` and `.waitForLoadState(…).catch(() => {})`.

**Why it is open.** A helper that swallows a failed wait can hide why a journey failed, which is the bug this rule is for. It is also how a Playwright driver is written.

**Options.**

1. Leave it as it is. Recommended: the two repos decide for their own helper directories.
2. Turn it off in the `**/e2e/**` override too. It matches neither repo's layout, so nothing changes for them.
3. Turn it on in test files. 19 warnings come back.

**Check first.** Nothing.

**Afterwards.** Nothing here.

## The nearest `package.json` alone declares a package's imports

**Today.** `awesomeness/no-undeclared-import` reads the nearest `package.json` and nothing above it. A dependency only the workspace root declares is reported in the apps and packages below it; a root-level file, such as `scripts/build.ts`, answers to the root manifest. A manifest with no `name` and no dependencies, such as `{ "type": "module" }` in `dist/`, is skipped. `workspace:*` and `catalog:` versions count. The 84 warnings in the managed repos:

| Import                                                | Warnings | Where                               |
| ----------------------------------------------------- | -------- | ----------------------------------- |
| `react-dom` in the tests of `packages/ui`             | 29       | seven repos that share the template |
| `drizzle-orm`                                         | 16       | accon `apps/api` and root scripts   |
| `@cloudflare/workers-types`                           | 13       | accon                               |
| `server-only`                                         | 9        | localcine and easeia `apps/web`     |
| `tsdown` in a package's `tsdown.config.ts`            | 4        | dashfoo and the Astro theme         |
| a workspace package imported without `workspace:*`    | 4        | accon root tests, easeia `tools`    |
| others (`@playwright/test`, `playwright`, `oxfmt`, …) | 9        | accon, frow, localcine              |

**Why it is open.** Every one of the 84 resolves today, because pnpm hoists. Each is a line in a `package.json` to fix, and for a config file such as `tsdown.config.ts` the fix is to repeat a root devDependency in every package.

**Options.**

1. Keep the nearest manifest as the only one. Recommended: an import that works by hoisting is the bug the rule is for, and it breaks under `nodeLinker: isolated` or a Docker build of one package.
2. Also accept the workspace root's `devDependencies` for test files and `*.config.*` files. The four `tsdown` warnings go and few others, since the root does not declare `react-dom` either, and a tool that a package runs without declaring it is no longer reported.
3. Accept anything the workspace root declares. The rule then finds only packages no manifest names.

**Check first.** Whether the managed repos mean to stay on `nodeLinker: hoisted`.

**Afterwards.** Option 2 adds a walk to the workspace root and fixtures for it.

## What `no-undeclared-import` treats as not a package

**Today.** Never reported: relative and absolute paths, `#imports`, Node builtins, any `scheme:` specifier, a specifier that cannot be an npm name (`@/x`, `~/x`, `$lib/x`), a tsconfig `paths` alias and a bare path under `baseUrl`. Three calls were made on the way:

- `bun` is treated as a builtin, like `bun:test`. localcine's presigner imports `{ s3 } from "bun"` and can only declare `@types/bun`.
- `@types/<name>` satisfies a type-only import and any import in a `.d.ts` file. A value import still needs the package itself, so `import { walk } from "estree"` is reported with `@types/estree` declared.
- `server-only` is reported. Next.js resolves it without the package, and its documentation still says to install it.

Aliases come from the nearest `tsconfig*.json` or `jsconfig*.json`, read through comments, trailing commas and relative `extends`. A base config named by package (`"extends": "@repo/typescript-config/base.json"`) is not followed, and an alias that only a bundler defines is not seen. The manifest is re-read when its modification time changes; the tsconfig and the directory lookups are cached for the life of the process, which an editor's lint server notices and a command-line run does not.

**Why it is open.** Each call is a guess about one runtime or one tool, and each wrong guess is a warning nobody can act on.

**Options.**

1. Keep all three. Recommended.
2. Treat `server-only` and `client-only` as provided when `next` is declared. Nine warnings go.
3. Let `@types/<name>` satisfy a value import too. It covers a runtime that provides a module, and hides a missing runtime dependency whose types are installed.

**Check first.** Whether any managed repo defines an alias only in its bundler config. None was reported.

**Afterwards.** Option 2 adds one condition and a fixture.

## What `no-invisible-unicode` leaves alone

**Today.** The rule reports the characters its README section lists, plus U+2061 (function application), which sits between the listed word joiner and invisible operators and hides the same way. It leaves alone:

- a byte order mark at the start of the file;
- U+200D between two emoji, with a variation selector or a skin tone before it;
- U+200C and U+200D between two letters of Arabic, Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam or Sinhala;
- a variation selector directly after an emoji, a non-ASCII symbol or a Han ideograph, and U+FE0F in a keycap. A second selector in a row is reported, which is the shape that hides data in an emoji;
- tag characters that spell a flag after U+1F3F4;
- U+200B and U+FEFF in a comment or between tokens, which core `no-irregular-whitespace` already reports. In a string, a template, a regular expression or JSX text this rule reports them, because the core rule skips those.

Left-to-right and right-to-left marks are reported even inside Arabic or Hebrew text. There is no autofix. The seven warnings in the managed repos are all a raw character meant to be there: five byte order marks (`const BOM = "<U+FEFF>"`) and two test inputs for a sanitizer.

**Why it is open.** A repo that ships right-to-left copy in source files gets a warning per mark, and the fix is to write the escape.

**Options.**

1. Keep it. Recommended: an escape is the visible form of an invisible character.
2. Allow U+200E and U+200F beside Arabic or Hebrew letters, as the joiners are allowed.
3. Offer a fix that rewrites the character as an escape inside string and template literals, where the value stays the same.

**Check first.** Whether any managed repo keeps right-to-left copy in source. None does today.

**Afterwards.** Option 3 needs the token under each character, which the rule does not read today.

## Dated decision notes are not narrative comments

**Today.** `awesomeness/no-narrative-comments` reports change history by its wording (`previously`, `used to … now`, `moved from`, `ported from`). It does not report a comment for carrying a date. The managed repos hold 341 comments with one, 281 of them in yvia, and nearly all cite where a rule came from: `// Tom, 27/10/2026: Connect has to add options a local search lacks.`

**Why it is open.** The brief for the rule listed "dated study notes" as history. In the code they read as the source of a requirement, which is a reason, and reporting them would make the rule about five times as loud.

**Options.**

1. Leave dated notes alone. Recommended.
2. Report a comment that opens with a date or a name and a date. yvia then owes about 280 edits or moves those citations to its decision log.

**Check first.** Whether yvia wants those citations in the code. That is a call for that repo.

**Afterwards.** With option 2 the rule gains one pattern and a fixture.

## `hidden` is not an allowed class in test assertions

**Today.** `awesomeness/no-class-assertions-in-tests` allows `print:*`, `motion-reduce:*`, `sr-only` and `ph-no-capture` by default. `hidden` and `invisible` are reported. The managed repos assert them six times: five `md:hidden` or `max-md:hidden` in accon's page chrome, which is responsive layout, and one `toHaveClass("hidden", "print:block")` in yvia, which is the screen half of a print rule.

**Why it is open.** jsdom evaluates no media query, so the class is the only thing such a test can read. Allowing `hidden` by default also allows every assertion that a styled element is hidden.

**Options.**

1. Keep `hidden` out of the default list. A repo that wants it sets `allow`, which replaces the defaults. Recommended.
2. Allow `hidden` only beside an allowed class in the same assertion, which clears the yvia case alone.

**Check first.** Nothing.

**Afterwards.** With option 2 the rule gains a branch and a fixture.

## accon runs no design-system colour rule

**Today.** A fifth rule, `no-raw-palette-colors`, was planned for 5.2.0 and not written. `@shadcn/lint` already reports everything it would: palette utilities on every colour prefix and hex in `fill` or `stroke` through `shadcn/no-raw-colors`, `bg-[#0B2236]` through `shadcn/no-arbitrary-values`, and hex in a `style` prop through `shadcn/no-inline-styles`. 29 of the 31 managed repos extend the `./shadcn` preset and yvia registers the plugin with the same rules, so a first-party copy would report each of those a second time. accon is the one repo that runs none of it.

**Why it is open.** accon's raw colours stay unreported until it adopts the plugin, and that is a change in accon. Run over accon on 2026-12-03, the three rules reported 40 raw colours (32 are Fumadocs `fd-*` tokens in `apps/docs` that the plugin cannot see in the theme), 259 arbitrary values (33 with a hex colour) and 198 inline styles.

**Options.**

1. accon registers `@shadcn/lint` and turns on `shadcn/no-raw-colors` alone, then the other rules as it cleans up. Nothing changes in this package. Recommended.
2. Ship a first-party `awesomeness/no-raw-palette-colors`, off by default, for repos without the plugin. It would be a regular expression with no knowledge of the theme, for one repo.

**Check first.** That `@shadcn/lint` resolves the theme of `apps/mobile`, which runs NativeWind, and of `apps/docs`.

**Afterwards.** With option 1 this entry goes and nothing is built here.

## Some overrides match no file in any managed repo

**Today.** `src/index.ts` relaxes rules for a few file names. Across the 27 managed repos:

| Glob                             | What it relaxes                 | Files    |
| -------------------------------- | ------------------------------- | -------- |
| `**/*.stories.ts(x)`             | `no-console`                    | none     |
| `**/.storybook/**`               | the config-file rules           | none     |
| `**/migrate.ts`, `**/migrate.js` | `no-console`                    | none     |
| `**/middleware.ts(.js)`          | `unicorn/prefer-string-raw` off | none     |
| `**/proxy.ts(.js)`               | `unicorn/prefer-string-raw` off | 11 repos |
| `**/seed.ts(.js)`                | `no-console`                    | 8 repos  |

**Why it is open.** The first four exist for code nobody here has. But the package is public on npm, and removing a glob turns the rule back on for anyone outside who has those files. Next.js projects before version 16 still name the file `middleware.ts`.

**Options.**

1. Keep them. They cost nothing at lint time and each states a real fact about a framework. Recommended.
2. Remove the four unused globs in the next major release. It saves about ten lines and leaves the config describing only what the managed repos ship.

**Check first.** Whether anyone outside the managed repos installs the package: its dependents and weekly downloads on npm.

**Afterwards.** With option 2 the Storybook override and five other globs go, and the README's File-Type Overrides list shrinks with them.

## `main` and the untyped `./awesomeness` export in `package.json`

**Today.** `package.json` has `"main": "./dist/index.js"`, which repeats `exports["."]`. The `./awesomeness` export is a bare path with no `types` condition, although `dist/awesomeness.d.ts` ships. The other JavaScript exports all carry `types`.

**Why it is open.** `main` is what resolves the package for tools that ignore `exports`, such as TypeScript with `moduleResolution: node10`. Removing it breaks them, so it is a major change. Adding `types` to `./awesomeness` is additive, but it changes the exports map for a file that only oxlint loads, by its specifier.

**Options.**

1. Leave both until the next major release, then make the manifest exports-only with `types` on every JavaScript export. Recommended: neither is worth a release of its own.
2. Add `types` to `./awesomeness` now, as a patch, and drop `main` at the next major.
3. Keep `main` for good. It costs one line.

**Check first.** Nothing. `publint --strict` and `attw` run in CI and report the result of either change.

**Afterwards.** One line of the manifest goes and every JavaScript export has the same shape.
