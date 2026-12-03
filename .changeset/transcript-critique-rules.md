---
"oxlint-config-awesomeness": minor
---

Add four first-party rules, all at `warn`, for the code critiques that kept coming back in review.

- `awesomeness/no-narrative-comments`: JSX section labels (`{/* Hero */}`), step markers (`// 1.`, `// First,`, `// Then`), a comment that repeats the next line's identifiers, and change history (`previously`, `used to … now`, `moved from`).
- `awesomeness/no-compat-shims`: `@deprecated` tags, comments that mark a compatibility path, and exported aliases of a renamed symbol whose comment says so.
- `awesomeness/require-shortcut-format`: stopgap wording (`for now`, `temporary fix`, `hack`, `workaround`) that is not written as `shortcut: <the limit>, <when to upgrade>`, and a `shortcut:` comment with no upgrade condition.
- `awesomeness/no-class-assertions-in-tests`: `toHaveClass`, `toHaveAttribute("class", …)` and `className`, `classList` or `getAttribute("class")` inside `expect`, in test files only. Its `allow` option defaults to `print:*`, `motion-reduce:*`, `sr-only` and `ph-no-capture`; a class on `<html>` or `<body>` and a class the test passed in itself are never reported.

No existing diagnostic changes and nothing new is an error, so a lint that passes on 5.1.0 still passes.
