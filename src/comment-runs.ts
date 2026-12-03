import type { Comment, Context, Location } from "@oxlint/plugins";

const LICENSE_SCAN_LINES = 2;

const EXEMPT_PATTERNS: ReadonlyArray<RegExp> = [
  /^\s*eslint-/v,
  /^\s*oxlint-/v,
  /^\s*@ts-/v,
  /^\s*prettier-/v,
  /^\s*biome-/v,
  /^\s*istanbul\s/v,
  /^\s*v8\s/v,
  /^\s*@vitest-/v,
  /^\s*@jsx/v,
  /^\s*\/\s*<reference/v,
  /^!/v,
];

const LICENSE_PATTERN = /@license|@preserve|SPDX-License-Identifier|^\s*\*?\s*Copyright\b/v;

const isExempt = (comment: Comment): boolean =>
  EXEMPT_PATTERNS.some((pattern) => pattern.test(comment.value));

const proseLines = (comment: Comment): Array<string> => comment.value.split("\n");

const startsLicenseHeader = (lines: ReadonlyArray<string>): boolean =>
  lines.slice(0, LICENSE_SCAN_LINES).some((line) => LICENSE_PATTERN.test(line));

type CommentRun = [Comment, ...Array<Comment>];

const groupRuns = (comments: ReadonlyArray<Comment>): Array<CommentRun> => {
  const runs: Array<CommentRun> = [];

  for (const comment of comments) {
    const currentRun = runs.at(-1);
    const previous = currentRun?.at(-1);

    const continuesRun =
      currentRun !== undefined &&
      previous?.type === "Line" &&
      comment.type === "Line" &&
      comment.loc.start.line === previous.loc.end.line + 1;

    if (continuesRun) {
      currentRun.push(comment);
    } else {
      runs.push([comment]);
    }
  }

  return runs;
};

const proseOf = (run: CommentRun): string =>
  run
    .map(({ value }) => value)
    .join("\n")
    .replaceAll(/\s*\n[ \t]*\*?\s*/gv, " ")
    .replace(/^\*?\s*/v, "")
    .trim();

const runsOf = (context: Context): Array<CommentRun> =>
  groupRuns(
    context.sourceCode
      .getAllComments()
      .filter((comment) => comment.type !== "Shebang" && !isExempt(comment)),
  );

const locOf = (run: CommentRun): Location => ({
  end: (run.at(-1) ?? run[0]).loc.end,
  start: run[0].loc.start,
});

const SHORTCUT_LINE_PATTERN = /^\s*\*?\s*shortcut:/v;

const shortcutOf = (run: CommentRun): string | undefined => {
  const lines = run.flatMap(proseLines);
  const start = lines.findIndex((line) => SHORTCUT_LINE_PATTERN.test(line));

  return start === -1
    ? undefined
    : lines
        .slice(start)
        .map((line) => line.trim())
        .join(" ");
};

export type { CommentRun };

export { groupRuns, isExempt, locOf, proseLines, proseOf, runsOf, shortcutOf, startsLicenseHeader };
