---
"oxlint-config-awesomeness": minor
---

Add eight first-party rules, all at `warn`: four for the code critiques that kept coming back in review, and four for mistakes that read as working code.

- `awesomeness/no-narrative-comments`: JSX section labels (`{/* Hero */}`), step markers (`// 1.`, `// First,`, `// Then`), a comment that repeats the next line's identifiers, and change history (`previously`, `used to … now`, `moved from`).
- `awesomeness/no-compat-shims`: `@deprecated` tags, comments that mark a compatibility path, and exported aliases of a renamed symbol whose comment says so.
- `awesomeness/require-shortcut-format`: stopgap wording (`for now`, `temporary fix`, `hack`, `workaround`) that is not written as `shortcut: <the limit>, <when to upgrade>`, and a `shortcut:` comment with no upgrade condition.
- `awesomeness/no-class-assertions-in-tests`: `toHaveClass`, `toHaveAttribute("class", …)` and `className`, `classList` or `getAttribute("class")` inside `expect`, in test files only. Its `allow` option defaults to `print:*`, `motion-reduce:*`, `sr-only` and `ph-no-capture`; a class on `<html>` or `<body>` and a class the test passed in itself are never reported.
- `awesomeness/no-async-array-callback`: an `async` callback in `forEach`, `filter`, `some`, `every`, `find*`, `flatMap`, `sort` or `toSorted`, a `reduce` that never awaits its accumulator, and a `map` whose promises nothing collects. A `map` inside `Promise.all`, `allSettled`, `any` or `race`, under `for await`, or kept in a variable one of those takes is not reported.
- `awesomeness/no-silent-catch`: a `catch` or `.catch()` that does nothing, only logs, or returns a placeholder such as `null` or `[]`. Not reported: an empty catch with no comment (`no-empty` has it) or with a comment that gives the reason, a `shortcut:` comment, a synchronous parse, decode or storage guard, a `true` or `false` answer, and `.catch` directly on `.json()` or `.text()`. Off in test files.
- `awesomeness/no-undeclared-import`: a package the nearest `package.json` does not declare, in `import`, `export … from`, `import()` and `require()`. A dependency only the workspace root declares is reported in the packages below it. Node builtins, `scheme:` specifiers, `#imports` and tsconfig `paths` aliases are skipped, and `@types/<name>` covers a type-only import.
- `awesomeness/no-invisible-unicode`: bidi controls, zero-width characters, tag characters and stray variation selectors anywhere in a file, one report per line that names the code points. Emoji sequences, Persian and Indic joiners and a leading byte order mark are left alone.

No existing diagnostic changes and nothing new is an error, so a lint that passes on 5.1.0 still passes.
