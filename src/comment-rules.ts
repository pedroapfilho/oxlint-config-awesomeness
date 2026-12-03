import type { Comment, ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

import type { CommentRun } from "./comment-runs.js";
import {
  locOf,
  proseLines,
  proseOf,
  runsOf,
  shortcutOf,
  startsLicenseHeader,
} from "./comment-runs.js";

const DEPRECATED_TAG_PATTERN = /(?:^|\s)@deprecated\b/v;

const COMPAT_PATTERN =
  /\bbackwards?[\- ]compat(?:ible|ibility)?\b|\bfor (?:backwards? )?compat(?:ibility)?\b|\bcompat(?:ibility)? (?:shim|layer|alias|wrapper|export|re-?export)\b|\blegacy (?:alias|export|support|import|path)(?:es|s)?\b|\bold name\b|\balias(?:es)? (?:for|of) (?:the )?(?:old|legacy|previous|former|renamed|deprecated)\b|\b(?:re-?exported|importers?|callers?|consumers?|imports?|call sites?)\b[^.]{0,120}\b(?:stay|remain|keep)s? (?:unchanged|working)\b/iv;

const ALIAS_PATTERN = /\balias(?:es|ed)? (?:for|of|to)\b|\brenamed\b/iv;

const isPureAlias = (node: ESTree.ExportNamedDeclaration): boolean => {
  if (node.declaration?.type === "VariableDeclaration") {
    return node.declaration.declarations.every(
      (declarator) => declarator.init?.type === "Identifier",
    );
  }

  return (
    node.specifiers.length > 0 &&
    node.specifiers.every(
      (specifier) =>
        specifier.local.type === "Identifier" &&
        specifier.exported.type === "Identifier" &&
        specifier.local.name !== specifier.exported.name,
    )
  );
};

const noCompatShimsRule = defineRule({
  create(context) {
    return {
      ExportNamedDeclaration(node) {
        if (!isPureAlias(node)) {
          return;
        }

        for (const comment of context.sourceCode.getCommentsBefore(node)) {
          if (ALIAS_PATTERN.test(comment.value) && !COMPAT_PATTERN.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "alias" });
          }
        }
      },
      Program() {
        for (const run of runsOf(context)) {
          const prose = shortcutOf(run) === undefined ? proseOf(run) : "";

          if (DEPRECATED_TAG_PATTERN.test(prose)) {
            context.report({ loc: locOf(run), messageId: "deprecated" });
          } else if (COMPAT_PATTERN.test(prose)) {
            context.report({ loc: locOf(run), messageId: "compat" });
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        "Disallow backward-compatibility layers: `@deprecated` code, compat and legacy-alias comments, and exported aliases of a renamed symbol.",
    },
    messages: {
      alias: "This export keeps an old name alive. Rename the importers and delete the alias.",
      compat:
        "This marks a backward-compatibility path. Update the callers and delete the old path.",
      deprecated: "`@deprecated` keeps an obsolete path alive. Move its callers and delete it.",
    },
    type: "suggestion",
  },
});

const WHY_PATTERN =
  /\b(?:because|since|so|otherwise|due to|in order to|to (?:avoid|prevent|keep|ensure|stop)|workaround|unless|until|instead|must|cannot|can't|never|only|requires?|needs?|ensures?|avoids?|prevents?|even (?:if|when|though)|although|but|while|whereas|without|or else)\b|https?:\/\/|#\d+|[A-Z]{2,}-\d+/iv;

const JSX_LABEL_PATTERN = /^\p{Lu}[\p{L}\p{N}]*(?: (?:[\p{L}\p{N}\/\-]+|&)){0,3}$/v;
const NUMBERED_STEP_PATTERN = /^(?:step\s+\d+\b|\d{1,2}[.\)]\s)/iv;

const ORDINAL_STEP_PATTERN =
  /^(?:(?:First|Second|Third|Next|Finally|Lastly|Afterwards?|After that)[,:]\s|(?:Then|Finally|Lastly)\s)/v;

const HISTORY_PATTERN =
  /\b(?:changed|added|removed|introduced|fixed|refactored|updated|renamed|migrated|replaced|moved) in (?:PR\b|pull request\b|commit\b|#\d)|(?:^|[.;\(]\s*)(?:moved|ported|renamed|refactored) (?:here )?(?:from|to)\b|\bformerly\b|\bpreviously[,:]|(?:^|[.;:\(]\s*)previously (?:this|the|a|an|we|it)\b|(?<!\b(?:be|is|are|was|were|been|being)\s)\bused to\b.*\bnow\b|(?<!\b(?:be|is|are|was|were|been|being)\s)\bused to be\b|\bnow uses?\b|\b(?:previous|old|prior|original) implementation\b/iv;

const RESTATE_MAX_WORDS = 8;
const RESTATE_MIN_CONTENT_WORDS = 2;

const FILLER_WORDS = new Set([
  "a",
  "all",
  "also",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "by",
  "component",
  "constant",
  "current",
  "each",
  "every",
  "for",
  "from",
  "function",
  "helper",
  "here",
  "hook",
  "in",
  "into",
  "is",
  "it",
  "its",
  "just",
  "method",
  "new",
  "now",
  "of",
  "on",
  "or",
  "our",
  "simply",
  "that",
  "the",
  "these",
  "this",
  "those",
  "to",
  "value",
  "variable",
  "we",
  "with",
]);

const STRING_LITERAL_PATTERN = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/gv;

const wordsOf = (text: string): Array<string> =>
  text
    .replaceAll(/(?<lower>[a-z\d])(?<upper>[A-Z])/gv, "$<lower> $<upper>")
    .split(/[^A-Za-z\d]+/v)
    .filter(Boolean)
    .map((word) => word.toLowerCase());

const stemOf = (word: string): string =>
  word.replace(/ies$/v, "y").replace(/(?:ing|ed|es|s)$/v, "");

const restates = (prose: string, code: string): boolean => {
  const words = wordsOf(prose);
  const content = words.filter((word) => !FILLER_WORDS.has(word));

  if (words.length > RESTATE_MAX_WORDS || content.length < RESTATE_MIN_CONTENT_WORDS) {
    return false;
  }

  const identifiers = new Set(wordsOf(code.replaceAll(STRING_LITERAL_PATTERN, " ")).map(stemOf));

  return content.every((word) => identifiers.has(stemOf(word)));
};

const CODE_LINE_PATTERN = /^(?!\/[\/*])[^\s\}\)\]]/v;

const statementBelow = (run: CommentRun, lines: ReadonlyArray<string>): string | undefined => {
  const [comment] = run;

  if (run.length > 1 || comment.type !== "Line") {
    return undefined;
  }

  const before = lines[comment.loc.start.line - 1]?.slice(0, comment.loc.start.column) ?? "";
  const below = lines[comment.loc.end.line]?.trim() ?? "";

  return before.trim() === "" && CODE_LINE_PATTERN.test(below) ? below : undefined;
};

const isJsDoc = (comment: Comment): boolean =>
  comment.type === "Block" && comment.value.startsWith("*");

const narrationAbove = (prose: string, below: string): string | undefined => {
  if (NUMBERED_STEP_PATTERN.test(prose)) {
    return "step";
  }

  if (WHY_PATTERN.test(prose)) {
    return undefined;
  }

  if (ORDINAL_STEP_PATTERN.test(prose)) {
    return "step";
  }

  return restates(prose, below) ? "restatement" : undefined;
};

const narrationOf = (run: CommentRun, lines: ReadonlyArray<string>): string | undefined => {
  const prose = proseOf(run);

  if (HISTORY_PATTERN.test(prose)) {
    return COMPAT_PATTERN.test(prose) ? undefined : "history";
  }

  const below = statementBelow(run, lines);

  return below === undefined ? undefined : narrationAbove(prose, below);
};

const noNarrativeCommentsRule = defineRule({
  create(context) {
    return {
      JSXEmptyExpression(node) {
        const comments = context.sourceCode.getCommentsInside(node.parent);
        const [comment] = comments;

        if (
          comments.length === 1 &&
          comment !== undefined &&
          JSX_LABEL_PATTERN.test(comment.value.trim())
        ) {
          context.report({ loc: comment.loc, messageId: "label" });
        }
      },
      Program() {
        for (const run of runsOf(context)) {
          const exempt =
            isJsDoc(run[0]) ||
            startsLicenseHeader(run.flatMap(proseLines)) ||
            shortcutOf(run) !== undefined;

          const messageId = exempt ? undefined : narrationOf(run, context.sourceCode.lines);

          if (messageId !== undefined) {
            context.report({ loc: locOf(run), messageId });
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        "Disallow comments that narrate the code: JSX section labels, step markers, restatements of the next line, and change history.",
    },
    messages: {
      history:
        "This comment records how the code changed. State the constraint that holds today; history lives in git.",
      label:
        "This comment labels the JSX below it. Name the section with a component or a semantic element.",
      restatement:
        "This comment repeats the line below it. Delete it, or say why the code does this.",
      step: "This comment narrates a step. Give the step a named function, or keep only the reason.",
    },
    type: "suggestion",
  },
});

const WELL_FORMED_SHORTCUT_PATTERN = /shortcut:\s*[^\s,;][^,;]*[,;]\s*\S/v;

const STOPGAP_PATTERN =
  /\bstop-?gap\b|\bhack(?:y|ish)?\b|\bquick(?:[\- ]and[\- ]dirty|[\- ]fix|[\- ]hack)\b|\bwork-?arounds?\b|\btemporar(?:y|ily) (?:fix|workaround|solution|hack|patch|measure|shim|stub|implementation|bypass|disabled?|skipped|hard-?coded|commented out|stubbed|mocked)\b|^for now\b|\b(?:hard-?coded?|skip(?:s|ped|ping)?|stub(?:s|bed)?|mock(?:s|ed)?|fake[ds]?|disabled?|ignor(?:e|es|ed|ing)|assum(?:e|es|ed|ing)|just|simply|good enough|fine|okay|ok|works?|leave|left|use[sd]?|using|returns?)\b[^.;:]{0,40}\bfor now\b|\bplaceholder (?:implementation|logic|code)\b|\bplaceholders? (?:until|pending|for now)\b|\buntil\b[^.;]{0,60}\b(?:is|are|gets?) (?:fixed|merged|implemented|migrated|upstreamed)\b|\buntil\b[^.;]{0,40}\b(?:migration|upgrade|refactor|upstream|release|rewrite|fix) (?:lands?|ships?|is done|completes?|merges?)\b/iv;

const requireShortcutFormatRule = defineRule({
  create(context) {
    return {
      Program() {
        for (const run of runsOf(context)) {
          const shortcut = shortcutOf(run);

          if (shortcut === undefined) {
            if (STOPGAP_PATTERN.test(proseOf(run))) {
              context.report({ loc: locOf(run), messageId: "unmarked" });
            }
          } else if (!WELL_FORMED_SHORTCUT_PATTERN.test(shortcut)) {
            context.report({ loc: locOf(run), messageId: "malformed" });
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        "Require stopgap comments to be written as `shortcut: <the limit>, <when to upgrade>`.",
    },
    messages: {
      malformed:
        "Write this as `shortcut: <the limit>, <when to upgrade>`: the part after the comma says when the stopgap goes.",
      unmarked:
        "This reads as a stopgap. Write it as `shortcut: <the limit>, <when to upgrade>`, or do the real fix.",
    },
    type: "suggestion",
  },
});

export { noCompatShimsRule, noNarrativeCommentsRule, requireShortcutFormatRule };
