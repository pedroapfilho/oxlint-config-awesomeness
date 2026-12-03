import { definePlugin, defineRule } from "@oxlint/plugins";

import { noAsyncArrayCallbackRule } from "./async-array-callback.js";
import { noClassAssertionsInTestsRule } from "./class-assertions.js";
import {
  noCompatShimsRule,
  noNarrativeCommentsRule,
  requireShortcutFormatRule,
} from "./comment-rules.js";
import { groupRuns, isExempt, proseLines, startsLicenseHeader } from "./comment-runs.js";
import { noInvisibleUnicodeRule } from "./invisible-unicode.js";
import { noSilentCatchRule } from "./silent-catch.js";
import { noUndeclaredImportRule } from "./undeclared-import.js";

const MAX_LINES = 5;

const noNovelCommentsRule = defineRule({
  create(context) {
    return {
      Program() {
        const comments = context.sourceCode
          .getAllComments()
          .filter((comment) => comment.type !== "Shebang" && !isExempt(comment));

        for (const run of groupRuns(comments)) {
          const lines = run.flatMap(proseLines);

          if (lines.length > MAX_LINES && !startsLicenseHeader(lines)) {
            context.report({
              data: { lines: String(lines.length), maxLines: String(MAX_LINES) },
              loc: run[0].loc,
              messageId: "novelComment",
            });
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        "Disallow prose-heavy comments; long narration belongs in names and structure, not comments.",
    },
    messages: {
      novelComment:
        "This comment spans {{lines}} lines (limit {{maxLines}}). Cut it down to the non-obvious constraint; if the code needs this much narration, restructure the code instead.",
    },
    type: "suggestion",
  },
});

const DISABLE_DIRECTIVE_PATTERN = /^\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?(?=\s|$)/v;
const DIRECTIVE_REASON_PATTERN = /\s--\s*\S/v;

const requireDisableReasonRule = defineRule({
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (
            DISABLE_DIRECTIVE_PATTERN.test(comment.value) &&
            !DIRECTIVE_REASON_PATTERN.test(comment.value)
          ) {
            context.report({ loc: comment.loc, messageId: "missingReason" });
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description: "Require a `-- reason` on every eslint/oxlint disable directive.",
    },
    messages: {
      missingReason:
        "Say why the rule does not apply here: add ` -- <reason>` after the rule names. An unexplained suppression reads the same as one that silences a real bug.",
    },
    type: "suggestion",
  },
});

const awesomenessPlugin = definePlugin({
  meta: { name: "awesomeness" },
  rules: {
    "no-async-array-callback": noAsyncArrayCallbackRule,
    "no-class-assertions-in-tests": noClassAssertionsInTestsRule,
    "no-compat-shims": noCompatShimsRule,
    "no-invisible-unicode": noInvisibleUnicodeRule,
    "no-narrative-comments": noNarrativeCommentsRule,
    "no-novel-comments": noNovelCommentsRule,
    "no-silent-catch": noSilentCatchRule,
    "no-undeclared-import": noUndeclaredImportRule,
    "require-disable-reason": requireDisableReasonRule,
    "require-shortcut-format": requireShortcutFormatRule,
  },
});

export default awesomenessPlugin;
