import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import oxlintPackage from "oxlint/package.json" with { type: "json" };
import { beforeAll, describe, expect, it } from "vitest";

import awesomenessPlugin from "./awesomeness.ts";

const OXLINT = fileURLToPath(
  new URL(oxlintPackage.bin.oxlint, import.meta.resolve("oxlint/package.json")),
);

const lintCases = ({ cases, extension = "tsx", options = [], rule }) => {
  const cwd = mkdtempSync(join(tmpdir(), "awesomeness-rule-"));

  try {
    writeFileSync(
      join(cwd, "oxlint.config.mjs"),
      `export default ${JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "awesomeness",
            specifier: import.meta.resolve("oxlint-config-awesomeness/awesomeness"),
          },
        ],
        rules: { [`awesomeness/${rule}`]: ["warn", ...options] },
      })};`,
    );

    for (const [index, { code }] of cases.entries()) {
      writeFileSync(join(cwd, `case-${index}.${extension}`), `${code}\n`);
    }

    const result = spawnSync(
      process.execPath,
      [OXLINT, "--config", "oxlint.config.mjs", "--format=json", "."],
      { cwd, encoding: "utf8", timeout: 30_000 },
    );

    expect(result.stderr).toBe("");

    const { diagnostics } = JSON.parse(result.stdout);

    return cases.map((_, index) =>
      diagnostics
        .filter(({ filename }) => filename === `case-${index}.${extension}`)
        .map(({ code, message }) => `${code} ${message}`),
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
};

const describeRule = (rule, cases, settings = {}) => {
  describe(`awesomeness/${rule}${settings.suffix ?? ""}`, () => {
    let reports;

    beforeAll(() => {
      reports = lintCases({ cases, rule, ...settings });
    });

    it.each(cases.map((testCase, index) => ({ ...testCase, index })))(
      "reports $expected for $name",
      ({ expected, index, message = "" }) => {
        expect(reports[index]).toHaveLength(expected);

        for (const report of reports[index]) {
          expect(report).toContain(`awesomeness(${rule}) ${message}`);
        }
      },
    );
  });
};

const createLineComment = (value, line) => ({
  loc: {
    end: { column: value.length + 2, line },
    start: { column: 0, line },
  },
  type: "Line",
  value,
});

const createBlockComment = (value, startLine) => ({
  loc: {
    end: { column: 2, line: startLine + value.split("\n").length - 1 },
    start: { column: 0, line: startLine },
  },
  type: "Block",
  value,
});

const runCommentRule = (ruleName, comments) => {
  const reports = [];

  const visitors = awesomenessPlugin.rules[ruleName].create({
    report: (report) => reports.push(report),
    sourceCode: { getAllComments: () => comments },
  });

  const runProgram = visitors.Program;

  runProgram();

  return reports;
};

const runNoNovelComments = (comments) => runCommentRule("no-novel-comments", comments);

const lineRun = (values, startLine = 1) =>
  values.map((value, index) => createLineComment(value, startLine + index));

const prose = (count, startLine = 1) =>
  lineRun(
    Array.from({ length: count }, (_, index) => ` prose ${index + 1}`),
    startLine,
  );

const plainBlock = (body) => `\n${body.map((line) => ` ${line}`).join("\n")}\n`;

const jsdocBlock = (body) => `*\n${body.map((line) => ` * ${line}`).join("\n")}\n `;

const APACHE_BODY = [
  "Copyright (c) 2026 Example",
  'Licensed under the Apache License, Version 2.0 (the "License");',
  "you may not use this file except in compliance with the License.",
  "You may obtain a copy of the License at",
  "https://www.apache.org/licenses/LICENSE-2.0",
  "Unless required by applicable law or agreed to in writing, software",
  'distributed under the License is distributed on an "AS IS" BASIS,',
  "WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.",
  "See the License for the specific language governing permissions and",
  "limitations under the License.",
];

const repeated = (count, line) => Array.from({ length: count }, () => line);

const proseBlock = (count) => createBlockComment(plainBlock(repeated(count, "prose")), 1);

describe("awesomeness/no-novel-comments", () => {
  it.each([
    {
      comments: prose(6),
      expected: 1,
      name: "reports a 6-line run of line comments",
    },
    {
      comments: prose(5),
      expected: 0,
      name: "allows a run sitting exactly at the limit",
    },
    {
      comments: [...prose(3), ...prose(3, 5)],
      expected: 0,
      name: "a blank source line splits one long run into two short runs",
    },
    {
      comments: [
        ...prose(3),
        createLineComment(" eslint-disable-next-line no-console", 4),
        ...prose(3, 5),
      ],
      expected: 0,
      name: "a directive comment splits the run instead of joining it",
    },
    {
      comments: lineRun(APACHE_BODY.map((line) => ` ${line}`)),
      expected: 0,
      name: "exempts a complete line-comment license header",
    },
    {
      comments: [createBlockComment(plainBlock(APACHE_BODY), 1)],
      expected: 0,
      name: "exempts a plain block license header",
    },
    {
      comments: [createBlockComment(jsdocBlock(APACHE_BODY), 1)],
      expected: 0,
      name: "exempts a JSDoc-style license header",
    },
    {
      comments: [createBlockComment(jsdocBlock(["@license MIT"]), 1)],
      expected: 0,
      name: "exempts a JSDoc @license marker on the second prose line",
    },
    {
      comments: [proseBlock(6)],
      expected: 1,
      name: "reports a block comment longer than the limit",
    },
    {
      comments: [proseBlock(3)],
      expected: 0,
      name: "allows a block comment at the limit",
    },
    {
      comments: [createBlockComment(`!\n${repeated(8, " prose").join("\n")}`, 1)],
      expected: 0,
      name: "exempts a bang-prefixed preserve block",
    },
    {
      comments: [...prose(9), createLineComment(" Copyright headers go in new files", 10)],
      expected: 1,
      name: "a trailing Copyright mention does not exempt a long prose run",
    },
    {
      comments: [...prose(3), createBlockComment(plainBlock(["prose"]), 4), ...prose(3, 6)],
      expected: 0,
      name: "a block comment interrupts an otherwise contiguous line run",
    },
    {
      comments: [
        ...prose(3),
        createBlockComment(" eslint-disable ", 4),
        createLineComment(" prose 4", 4),
        ...prose(3, 5),
      ],
      expected: 1,
      name: "an exempt block does not hide prose sharing its source line",
    },
  ])("$name", ({ comments, expected }) => {
    expect(runNoNovelComments(comments)).toHaveLength(expected);
  });
});

describe("awesomeness/require-disable-reason", () => {
  it.each([
    { comment: " oxlint-disable-next-line no-console", expected: 1 },
    { comment: " eslint-disable-line no-console, no-alert", expected: 1 },
    { comment: " oxlint-disable-next-line no-console -- ", expected: 1 },
    { comment: " oxlint-disable-next-line no-console -- CLI output is the product", expected: 0 },
    { comment: " eslint-disable-next-line no-console -- CLI output", expected: 0 },
    { comment: " eslint-enable no-console", expected: 0 },
    { comment: " oxlint-disabled is not a directive", expected: 0 },
    { comment: " prose that mentions oxlint-disable later", expected: 0 },
  ])("reports $expected for `$comment`", ({ comment, expected }) => {
    const reports = runCommentRule("require-disable-reason", [createLineComment(comment, 1)]);
    expect(reports).toHaveLength(expected);
  });

  it("checks block and file-level directives", () => {
    const reports = runCommentRule("require-disable-reason", [
      createBlockComment(" oxlint-disable node/no-sync ", 1),
      createBlockComment(" oxlint-disable node/no-sync -- bounded CLI read ", 2),
    ]);

    expect(reports).toHaveLength(1);
  });
});

const LABEL = "This comment labels the JSX below it.";
const STEP = "This comment narrates a step.";
const RESTATEMENT = "This comment repeats the line below it.";
const HISTORY = "This comment records how the code changed.";

const jsxWith = (comment) => `export const Page = () => (
  <main>
    {/* ${comment} */}
    <section />
  </main>
);`;

const above = (comment, statement = "run();") => `// ${comment}\n${statement}`;

describeRule("no-narrative-comments", [
  { code: jsxWith("Hero"), expected: 1, message: LABEL, name: "a one-word JSX label" },
  { code: jsxWith("Feature cards"), expected: 1, message: LABEL, name: "a two-word JSX label" },
  { code: jsxWith("Terms & conditions"), expected: 1, message: LABEL, name: "a JSX label with &" },
  {
    code: jsxWith("Kept mounted while hidden: the stamper initializes its iframe before reveal."),
    expected: 0,
    name: "a JSX comment that gives a reason",
  },
  { code: jsxWith("soft top-light"), expected: 0, name: "a lowercase JSX note" },
  { code: jsxWith("Hidden for this launch."), expected: 0, name: "a JSX sentence" },
  {
    code: jsxWith("oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops it"),
    expected: 0,
    name: "a JSX lint directive",
  },
  { code: above("Step 2"), expected: 1, message: STEP, name: "a bare step marker" },
  { code: above("1. Fetch the user"), expected: 1, message: STEP, name: "a numbered step" },
  {
    code: above("3) Spaces, which connect to the catalogue seeded in step 1."),
    expected: 1,
    message: STEP,
    name: "a numbered step that also explains",
  },
  { code: above("First, load the config"), expected: 1, message: STEP, name: "First," },
  { code: above("Next: wait for the workflows"), expected: 1, message: STEP, name: "Next:" },
  {
    code: above("Then it captures the 7: nothing is left to return."),
    expected: 1,
    message: STEP,
    name: "Then",
  },
  { code: above("Finally close the pool"), expected: 1, message: STEP, name: "Finally" },
  {
    code: above("Next's dev overlay floats over screens on its own timing."),
    expected: 0,
    name: "Next as the framework",
  },
  {
    code: above("Next also bundles this file for the edge runtime."),
    expected: 0,
    name: "Next as a sentence subject",
  },
  {
    code: above("next-intl imports next/navigation with no extension."),
    expected: 0,
    name: "a package named next",
  },
  {
    code: above("First writer wins, as the table's ON CONFLICT DO NOTHING."),
    expected: 0,
    name: "First as an adjective",
  },
  {
    code: above("First, so the worker's own CSP below replaces this one."),
    expected: 0,
    name: "an ordinal that gives a reason",
  },
  {
    code: above("Second review of #865: a help phrase still matched anywhere."),
    expected: 0,
    name: "an ordinal that cites an issue",
  },
  {
    code: above("404. Any other answer refuses the write."),
    expected: 0,
    name: "a status code that opens a sentence",
  },
  {
    code: "// 1. Deposit indexer: block-head polling triggers incremental scans.\n// 2. Send-intent receipt reconciliation on a timer.\nrun();",
    expected: 0,
    name: "a numbered list that documents a module",
  },
  { code: "run(); // 1. fetch", expected: 0, name: "a trailing comment" },
  {
    code: "const run = () => {\n  work();\n  // Then nothing.\n};",
    expected: 0,
    name: "a comment above a closing brace",
  },
  {
    code: "/** Step 1: the deposit transaction itself. */\nexport const followDeposit = () => 1;",
    expected: 0,
    name: "a JSDoc block",
  },
  {
    code: above("Get the user", "const user = getUser();"),
    expected: 1,
    message: RESTATEMENT,
    name: "a restatement of a declaration",
  },
  {
    code: above("Helper to toggle the sidebar.", "const toggleSidebar = () => setOpen(!open);"),
    expected: 1,
    message: RESTATEMENT,
    name: "a restatement padded with filler words",
  },
  {
    code: above(
      "Get the user, because the session only carries its id.",
      "const user = getUser();",
    ),
    expected: 0,
    name: "a restatement that adds the reason",
  },
  {
    code: above("Retry the user lookup twice", "const user = getUser();"),
    expected: 0,
    name: "a comment with words the code lacks",
  },
  {
    code: `const classes = [\n  // Axis: y.\n  "data-[swipe-axis=y]:inset-x-0",\n];`,
    expected: 0,
    name: "words that only match a string literal",
  },
  { code: above("Types", "type Types = string;"), expected: 0, name: "a one-word heading" },
  {
    code: above("Previously this mapping was written three times."),
    expected: 1,
    message: HISTORY,
    name: "Previously",
  },
  {
    code: above("A typo used to silently coerce to 1; it now fails parsing."),
    expected: 1,
    message: HISTORY,
    name: "used to ... now",
  },
  {
    code: above("That used to be unresolvable here."),
    expected: 1,
    message: HISTORY,
    name: "used to be",
  },
  { code: above("Ported from #536."), expected: 1, message: HISTORY, name: "Ported from" },
  {
    code: above("What Send says at each step. Moved from apps/web's send-amount-step."),
    expected: 1,
    message: HISTORY,
    name: "Moved from",
  },
  {
    code: above("Changed in PR #12 to read the cache."),
    expected: 1,
    message: HISTORY,
    name: "changed in a PR",
  },
  { code: above("Now uses the shared client."), expected: 1, message: HISTORY, name: "now uses" },
  {
    code: above("The previous implementation counted scores with a filter inside a map."),
    expected: 1,
    message: HISTORY,
    name: "the previous implementation",
  },
  {
    code: "/* The switch, formerly the Treasury controls page. */\nrun();",
    expected: 1,
    message: HISTORY,
    name: "formerly, in a block comment",
  },
  {
    code: above("The OpenAPI template used to type this request."),
    expected: 0,
    name: "used to as a purpose",
  },
  {
    code: above("It cannot be used to enumerate an account, which now answers 404."),
    expected: 0,
    name: "be used to ... now",
  },
  {
    code: above("A full reload discards the previously loaded activity window."),
    expected: 0,
    name: "previously as an adjective",
  },
  {
    code: above('"DE00" moved to the end, letters as numbers (D=13, E=14).'),
    expected: 0,
    name: "moved to inside a sentence",
  },
  {
    code: above("New York has moved to daylight time; London has not."),
    expected: 0,
    name: "moved to as a domain verb",
  },
  {
    code: above("Tom, 27/10/2026: Connect has to add options a local search lacks."),
    expected: 0,
    name: "a dated decision note",
  },
  {
    code: above(
      "Moved to @repo/wallet-client/bank. Re-exported here so the web importers stay unchanged.",
    ),
    expected: 0,
    name: "a compatibility comment, which no-compat-shims owns",
  },
  {
    code: above("shortcut: first, a fixed floor stands in, price the gas once Turnkey reports it."),
    expected: 0,
    name: "a shortcut comment",
  },
  {
    code: above("eslint-disable-next-line no-console -- previously, this logged"),
    expected: 0,
    name: "a lint directive",
  },
  {
    code: "/* @license MIT. Formerly distributed under Apache-2.0. */\nrun();",
    expected: 0,
    name: "a license header",
  },
]);

const COMPAT = "This marks a backward-compatibility path.";
const DEPRECATED = "`@deprecated` keeps an obsolete path alive.";
const ALIAS = "This export keeps an old name alive.";

describeRule("no-compat-shims", [
  {
    code: "/** @deprecated Use createClient. */\nexport const makeClient = () => 1;",
    expected: 1,
    message: DEPRECATED,
    name: "a @deprecated JSDoc tag",
  },
  {
    code: "/**\n * Builds a client.\n * @deprecated since 2.0\n */\nexport const makeClient = () => 1;",
    expected: 1,
    message: DEPRECATED,
    name: "a @deprecated tag on its own JSDoc line",
  },
  {
    code: above("Kept for backward compatibility."),
    expected: 1,
    message: COMPAT,
    name: "backward compatibility",
  },
  {
    code: above("A backwards-compatible signature."),
    expected: 1,
    message: COMPAT,
    name: "backwards-compatible",
  },
  { code: above("Kept for compat."), expected: 1, message: COMPAT, name: "kept for compat" },
  {
    code: above("Legacy alias for the v1 SDK."),
    expected: 1,
    message: COMPAT,
    name: "a legacy alias",
  },
  {
    code: above("Legacy export, still read by the dashboard."),
    expected: 1,
    message: COMPAT,
    name: "a legacy export",
  },
  {
    code: above("Old name, still imported by the dashboard."),
    expected: 1,
    message: COMPAT,
    name: "an old name",
  },
  {
    code: above("Alias of the old createClient."),
    expected: 1,
    message: COMPAT,
    name: "an alias of the old symbol",
  },
  {
    code: above(
      "Moved to @repo/wallet-client/bank. Re-exported here so the web importers stay unchanged.",
      'export { payoutClient } from "@repo/wallet-client/bank";',
    ),
    expected: 1,
    message: COMPAT,
    name: "a re-export that keeps importers unchanged",
  },
  {
    code: above(
      "Re-exported here so web components, and the tests that mock this hook, stay unchanged.",
      'export { useCounterparties } from "@repo/wallet-client/contacts";',
    ),
    expected: 1,
    message: COMPAT,
    name: "a re-export that keeps components unchanged",
  },
  {
    code: "const createClient = () => 1;\n// Alias for createClient.\nexport const makeClient = createClient;",
    expected: 1,
    message: ALIAS,
    name: "an exported alias with a marker comment",
  },
  {
    code: "const createClient = () => 1;\n// Renamed in 2.0.\nexport { createClient as makeClient };",
    expected: 1,
    message: ALIAS,
    name: "an aliasing export specifier with a marker comment",
  },
  {
    code: "const createClient = () => 1;\nexport const makeClient = createClient;\nexport { createClient as buildClient };",
    expected: 0,
    name: "exported aliases with no marker",
  },
  {
    code: '// The public surface.\nexport { createClient } from "./client";',
    expected: 0,
    name: "an ordinary re-export",
  },
  {
    code: above("The legacy name Rain still sends to tenants that have not moved to v2."),
    expected: 0,
    name: "a vendor's legacy name",
  },
  {
    code: above("Legacy gas pricing charges the specified price."),
    expected: 0,
    name: "legacy as a domain word",
  },
  {
    code: above("Liberation Serif is metric-compatible with Times New Roman."),
    expected: 0,
    name: "compatible as a domain word",
  },
  {
    code: above(
      "Named instance types wrangler accepts; `dev` and `standard` are deprecated aliases.",
    ),
    expected: 0,
    name: "a vendor's deprecated aliases",
  },
  {
    code: above("Receive-alias addresses come back lowercased.", "export const lower = normalize;"),
    expected: 0,
    name: "alias as a domain word above an exported alias",
  },
  {
    code: above("Kept so the append-only rows still parse."),
    expected: 0,
    name: "stored data that must keep parsing",
  },
  {
    code: above(
      "shortcut: legacy alias kept while the iPhone app ships 1.x, drop it once 2.0 is the minimum",
    ),
    expected: 0,
    name: "a shortcut comment",
  },
  {
    code: above("oxlint-disable-next-line typescript/no-deprecated -- Safari reports keyCode"),
    expected: 0,
    name: "a lint directive naming a deprecation rule",
  },
]);

const UNMARKED = "This reads as a stopgap.";
const MALFORMED = "Write this as `shortcut: <the limit>, <when to upgrade>`";

describeRule("require-shortcut-format", [
  {
    code: above("For now this returns an empty list."),
    expected: 1,
    message: UNMARKED,
    name: "for now, opening the comment",
  },
  { code: above("Hardcoded for now."), expected: 1, message: UNMARKED, name: "hardcoded for now" },
  {
    code: above("Skip the cache for now."),
    expected: 1,
    message: UNMARKED,
    name: "skip ... for now",
  },
  {
    code: above("Temporary fix for the race in the poller."),
    expected: 1,
    message: UNMARKED,
    name: "a temporary fix",
  },
  {
    code: above("A temporary workaround while the SDK hides the field."),
    expected: 1,
    message: UNMARKED,
    name: "a temporary workaround",
  },
  { code: above("HACK: force a reflow."), expected: 1, message: UNMARKED, name: "HACK" },
  { code: above("Hacky, but it works."), expected: 1, message: UNMARKED, name: "hacky" },
  { code: above("Quick fix for the demo."), expected: 1, message: UNMARKED, name: "a quick fix" },
  {
    code: above("A stopgap while billing is built."),
    expected: 1,
    message: UNMARKED,
    name: "a stopgap",
  },
  {
    code: above("Placeholder implementation."),
    expected: 1,
    message: UNMARKED,
    name: "a placeholder implementation",
  },
  {
    code: above("These cutoffs are placeholders pending the calibration protocol."),
    expected: 1,
    message: UNMARKED,
    name: "placeholders pending a decision",
  },
  {
    code: "// The repository still builds with TypeScript 6, so keep the existing\n// gates authoritative until that migration lands.\nrun();",
    expected: 1,
    message: UNMARKED,
    name: "until a migration lands",
  },
  {
    code: above("Polls until the upstream bug is fixed."),
    expected: 1,
    message: UNMARKED,
    name: "until a bug is fixed",
  },
  {
    code: above("shortcut: no retry on failure"),
    expected: 1,
    message: MALFORMED,
    name: "a shortcut with no upgrade condition",
  },
  {
    code: "/* shortcut: reads every row in memory */\nrun();",
    expected: 1,
    message: MALFORMED,
    name: "a block shortcut with no upgrade condition",
  },
  {
    code: above(
      "shortcut: holds 15 minutes past the fill, link the send once it runs server-side.",
    ),
    expected: 0,
    name: "a well-formed shortcut",
  },
  {
    code: above(
      "shortcut: one request per row on screen (20 at most); a batch endpoint replaces this when the page grows.",
    ),
    expected: 0,
    name: "a shortcut that separates its parts with a semicolon",
  },
  {
    code: "// shortcut: metadata copied by hand for now because the bundled catalog stops\n// at an old model; drop it once the package ships the new one.\nrun();",
    expected: 0,
    name: "a shortcut that spans lines",
  },
  {
    code: "// Trips on a count, not a share.\n// shortcut: fine at a few conversions an hour, weigh failures once volume grows.\nrun();",
    expected: 0,
    name: "a shortcut that follows its context line",
  },
  {
    code: above("A tap drops down the temporary wallet address that payment resolved to."),
    expected: 0,
    name: "a temporary wallet address",
  },
  {
    code: above("Every temporary failure is logged and kept on the operation."),
    expected: 0,
    name: "a temporary failure",
  },
  {
    code: above("Temporary (307) so these can be dropped without a cached permanent redirect."),
    expected: 0,
    name: "a temporary redirect",
  },
  {
    code: above("Base UI renders an empty value as the placeholder."),
    expected: 0,
    name: "an input placeholder",
  },
  {
    code: above("E2EE inference is text only for now, so photos go to a person."),
    expected: 0,
    name: "a vendor limit described with for now",
  },
  {
    code: above("Holds POST /v1/cards open until released."),
    expected: 0,
    name: "until, in a test helper",
  },
  {
    code: above("The user signs the order and follows it until it lands."),
    expected: 0,
    name: "until it lands, for an order",
  },
  {
    code: above("Adds a keyboard shortcut to toggle the sidebar."),
    expected: 0,
    name: "a keyboard shortcut",
  },
  {
    code: above(
      "Staging's identity shortcut: off with Persona, whose workflow creates the customer.",
    ),
    expected: 0,
    name: "shortcut as a noun before a colon",
  },
]);

const expectation = (assertion, setup = "") => `import { expect, it } from "vitest";

it("renders", async () => {
  ${setup}
  ${assertion}
});`;

const TEMPLATE_CLASS = ["`$", "{id}-$", '{isSelected ? "selected" : "idle"}`'].join("");

const CLASS_CASES = [
  {
    code: expectation('expect(node).toHaveClass("bg-red-500");'),
    expected: 1,
    name: "toHaveClass",
  },
  {
    code: expectation('expect(node).not.toHaveClass("hidden");'),
    expected: 1,
    name: "a negated toHaveClass",
  },
  {
    code: expectation('expect(node).toHaveClass("size-24", "rounded-full");'),
    expected: 1,
    name: "toHaveClass with several classes",
  },
  {
    code: expectation('await expect(page.getByRole("dialog")).toHaveClass(/inset-0/u);'),
    expected: 1,
    name: "a Playwright toHaveClass with a pattern",
  },
  {
    code: expectation('expect(node.className).toContain("text-destructive");'),
    expected: 1,
    name: "className toContain",
  },
  {
    code: expectation('expect(node.parentElement?.className).not.toContain("break-all");'),
    expected: 1,
    name: "a negated className toContain",
  },
  {
    code: expectation('expect(node.className).toBe("mt-2 text-4xl");'),
    expected: 1,
    name: "className toBe",
  },
  {
    code: expectation("expect(node.className).toMatch(/absolute|h-full/u);"),
    expected: 1,
    name: "className toMatch",
  },
  {
    code: expectation("expect(viewport.className).toBe(layoutClass);"),
    expected: 1,
    name: "className compared with a variable",
  },
  {
    code: expectation(
      'expect(segments.map((segment) => segment.className)).toEqual(["bg-chart-1", "bg-chart-4"]);',
    ),
    expected: 1,
    name: "className toEqual",
  },
  {
    code: expectation('expect(row.props.className).toContain("flex-wrap");'),
    expected: 1,
    name: "a React Native props.className",
  },
  {
    code: expectation('expect(node.classList.contains("max-w-5xl")).toBe(true);'),
    expected: 1,
    name: "classList.contains",
  },
  {
    code: expectation('expect(node.classList).toContain("border");'),
    expected: 1,
    name: "classList toContain",
  },
  {
    code: expectation('expect(mark?.getAttribute("class")).toContain("w-54");'),
    expected: 1,
    name: "getAttribute class inside expect",
  },
  {
    code: expectation('expect(node).toHaveAttribute("class", "relative");'),
    expected: 1,
    name: "toHaveAttribute class",
  },
  {
    code: expectation('expect(node).toHaveClass("hidden", "print:block");'),
    expected: 1,
    name: "an allowed class mixed with a styling class",
  },
  {
    code: expectation("expect(node).toHaveClass(new RegExp(scheme));"),
    expected: 1,
    name: "a class the rule cannot read on an ordinary element",
  },
  {
    code: expectation('expect(node).toHaveClass("print:table-header-group");'),
    expected: 0,
    name: "a print variant",
  },
  {
    code: expectation('expect(node?.classList.contains("print:hidden")).toBe(true);'),
    expected: 0,
    name: "a print variant through classList",
  },
  {
    code: expectation('expect(screen.getByRole("status")).not.toHaveClass("sr-only");'),
    expected: 0,
    name: "sr-only",
  },
  {
    code: expectation('expect(heading.classList.contains("max-md:sr-only")).toBe(false);'),
    expected: 0,
    name: "sr-only behind a variant",
  },
  {
    code: expectation('expect(spinner).toHaveClass("motion-reduce:animate-none");'),
    expected: 0,
    name: "a reduced-motion variant",
  },
  {
    code: expectation('expect(node.classList.contains("ph-no-capture")).toBe(true);'),
    expected: 0,
    name: "the PostHog recording mask",
  },
  {
    code: expectation('expect(document.documentElement.classList.contains("dark")).toBe(true);'),
    expected: 0,
    name: "a theme class on the document element",
  },
  {
    code: expectation(String.raw`await expect(page.locator("html")).toHaveClass(/\bdark\b/u);`),
    expected: 0,
    name: "a theme class on a Playwright html locator",
  },
  {
    code: expectation('await expect(page.locator("html")).toHaveClass(new RegExp(scheme, "u"));'),
    expected: 0,
    name: "a computed theme class on the html locator",
  },
  {
    code: expectation(
      'expect(screen.getByLabelText("Search")).toHaveClass("block");',
      'render(<Input aria-label="Search" className="block" />);',
    ),
    expected: 0,
    name: "a class the test passed to the component",
  },
  {
    code: expectation(
      'expect(node).toHaveAttribute("class", "relative");',
      'render(<Panel className="relative" />);',
    ),
    expected: 0,
    name: "a forwarded class read through toHaveAttribute",
  },
  {
    code: expectation(
      'expect(screen.getByTitle("Show")).toHaveClass("closed");',
      'render(<Collapse className={({ isCollapsed }) => (isCollapsed ? "closed" : "open")} />);',
    ),
    expected: 0,
    name: "a class the test computes in a className function",
  },
  {
    code: expectation(
      'expect(screen.getByRole("button")).toHaveClass("term-selected");',
      'render(<Close className={({ id, isSelected }) => [id, isSelected ? "selected" : "idle"].join("-")} />);',
    ),
    expected: 1,
    name: "a class the test builds in a way the rule cannot read",
  },
  {
    code: expectation(
      'expect(screen.getByRole("button")).toHaveClass("term-selected");',
      `render(<Close className={({ id, isSelected }) => ${TEMPLATE_CLASS}} />);`,
    ),
    expected: 0,
    name: "a class the test builds from a template",
  },
  {
    code: expectation(
      'expect(node.props.className).not.toContain("font-mono");',
      'render(<Balance className="text-5xl" />);',
    ),
    expected: 1,
    name: "a class the test did not pass, beside one it did",
  },
  {
    code: expectation('expect(cn("px-2", "px-4")).toBe("px-4");'),
    expected: 0,
    name: "a class-merging helper",
  },
  {
    code: expectation('expect(node).toHaveAttribute("aria-pressed", "true");'),
    expected: 0,
    name: "another attribute",
  },
  {
    code: expectation("expect(node.props.className).toBeUndefined();"),
    expected: 0,
    name: "an absent className",
  },
  {
    code: expectation('node.classList.add("dark");\n  expect(node).toBeVisible();'),
    expected: 0,
    name: "a class the test sets up outside expect",
  },
];

describeRule("no-class-assertions-in-tests", CLASS_CASES);

describeRule(
  "no-class-assertions-in-tests",
  [
    {
      code: expectation('expect(node).toHaveClass("hidden", "is-open");'),
      expected: 0,
      name: "classes the allow option names",
    },
    {
      code: expectation('expect(node).toHaveClass("print:block");'),
      expected: 1,
      name: "a default the allow option replaced",
    },
  ],
  { options: [{ allow: ["hidden", "is-.*"] }], suffix: " with allow" },
);
