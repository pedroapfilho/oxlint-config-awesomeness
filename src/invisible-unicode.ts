import type { ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

const INVISIBLE_PATTERN =
  // oxlint-disable-next-line no-misleading-character-class -- the class lists the joiners and the selectors as single code points to find
  /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFE00-\uFE0F\uFEFF\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gv;

const JOINING_SCRIPT = String.raw`[\p{scx=Arabic}\p{scx=Devanagari}\p{scx=Bengali}\p{scx=Gurmukhi}\p{scx=Gujarati}\p{scx=Oriya}\p{scx=Tamil}\p{scx=Telugu}\p{scx=Kannada}\p{scx=Malayalam}\p{scx=Sinhala}]`;

const EMOJI_BASE = String.raw`\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*`;

const LEGITIMATE_PATTERN = new RegExp(
  [
    String.raw`^\uFEFF`,
    String.raw`(?<=${EMOJI_BASE})\u200D(?=\p{Extended_Pictographic})`,
    String.raw`(?<=${JOINING_SCRIPT})[\u200C\u200D](?=${JOINING_SCRIPT})`,
    String.raw`(?<=[\p{Extended_Pictographic}\p{Script=Han}[\p{S}--\p{ASCII}]])[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]`,
    String.raw`(?<=[\d#*])\uFE0F(?=\u20E3)`,
    String.raw`(?<=\u{1F3F4})[\u{E0020}-\u{E007E}]+\u{E007F}`,
  ].join("|"),
  "gv",
);

const NAMES = new Map([
  [0x00_ad, "SOFT HYPHEN"],
  [0x06_1c, "ARABIC LETTER MARK"],
  [0x18_0e, "MONGOLIAN VOWEL SEPARATOR"],
  [0x20_0b, "ZERO WIDTH SPACE"],
  [0x20_0c, "ZERO WIDTH NON-JOINER"],
  [0x20_0d, "ZERO WIDTH JOINER"],
  [0x20_0e, "LEFT-TO-RIGHT MARK"],
  [0x20_0f, "RIGHT-TO-LEFT MARK"],
  [0x20_2a, "LEFT-TO-RIGHT EMBEDDING"],
  [0x20_2b, "RIGHT-TO-LEFT EMBEDDING"],
  [0x20_2c, "POP DIRECTIONAL FORMATTING"],
  [0x20_2d, "LEFT-TO-RIGHT OVERRIDE"],
  [0x20_2e, "RIGHT-TO-LEFT OVERRIDE"],
  [0x20_60, "WORD JOINER"],
  [0x20_61, "FUNCTION APPLICATION"],
  [0x20_62, "INVISIBLE TIMES"],
  [0x20_63, "INVISIBLE SEPARATOR"],
  [0x20_64, "INVISIBLE PLUS"],
  [0x20_66, "LEFT-TO-RIGHT ISOLATE"],
  [0x20_67, "RIGHT-TO-LEFT ISOLATE"],
  [0x20_68, "FIRST STRONG ISOLATE"],
  [0x20_69, "POP DIRECTIONAL ISOLATE"],
  [0x20_6a, "INHIBIT SYMMETRIC SWAPPING"],
  [0x20_6b, "ACTIVATE SYMMETRIC SWAPPING"],
  [0x20_6c, "INHIBIT ARABIC FORM SHAPING"],
  [0x20_6d, "ACTIVATE ARABIC FORM SHAPING"],
  [0x20_6e, "NATIONAL DIGIT SHAPES"],
  [0x20_6f, "NOMINAL DIGIT SHAPES"],
  [0xfe_ff, "ZERO WIDTH NO-BREAK SPACE"],
]);

const VARIATION_START = 0xfe_00;
const VARIATION_END = 0xfe_0f;
const TAG_BLOCK_START = 0xe_00_00;
const VARIATION_SUPPLEMENT_START = 0xe_01_00;
const VARIATION_SUPPLEMENT_FIRST = 17;
const HEX_RADIX = 16;
const MIN_HEX_DIGITS = 4;
const MAX_NAMED = 3;

const nameOf = (codePoint: number): string => {
  if (codePoint >= VARIATION_SUPPLEMENT_START) {
    return `VARIATION SELECTOR-${codePoint - VARIATION_SUPPLEMENT_START + VARIATION_SUPPLEMENT_FIRST}`;
  }

  if (codePoint >= TAG_BLOCK_START) {
    return "TAG CHARACTER";
  }

  return codePoint >= VARIATION_START && codePoint <= VARIATION_END
    ? `VARIATION SELECTOR-${codePoint - VARIATION_START + 1}`
    : (NAMES.get(codePoint) ?? "INVISIBLE CHARACTER");
};

const labelOf = (codePoint: number): string =>
  `U+${codePoint.toString(HEX_RADIX).toUpperCase().padStart(MIN_HEX_DIGITS, "0")} ${nameOf(codePoint)}`;

const describe = (codePoints: ReadonlyArray<number>): string => {
  const labels = [...new Set(codePoints)].map(labelOf);
  const extra = labels.length - MAX_NAMED;

  return extra > 0
    ? `${labels.slice(0, MAX_NAMED).join(", ")} and ${extra} more`
    : labels.join(", ");
};

const CORE_WHITESPACE = new Set([0x20_0b, 0xfe_ff]);

type Hit = {
  codePoint: number;
  end: number;
  start: number;
};

const hitsIn = (text: string): Array<Hit> => {
  const legitimate = new Set<number>();

  for (const match of text.matchAll(LEGITIMATE_PATTERN)) {
    for (let offset = 0; offset < match[0].length; offset += 1) {
      legitimate.add(match.index + offset);
    }
  }

  return [...text.matchAll(INVISIBLE_PATTERN)].flatMap((match) =>
    legitimate.has(match.index)
      ? []
      : [
          {
            codePoint: match[0].codePointAt(0) ?? 0,
            end: match.index + match[0].length,
            start: match.index,
          },
        ],
  );
};

const noInvisibleUnicodeRule = defineRule({
  create(context) {
    const { sourceCode } = context;

    if (sourceCode.text.search(INVISIBLE_PATTERN) === -1) {
      return {};
    }

    const quoted: Array<ESTree.Node> = [];

    const collect = (node: ESTree.Node): void => {
      quoted.push(node);
    };

    const isOwned = ({ codePoint, start }: Hit): boolean =>
      !CORE_WHITESPACE.has(codePoint) ||
      quoted.some((node) => node.start <= start && start < node.end);

    return {
      JSXText: collect,
      Literal: collect,
      "Program:exit"() {
        const byLine = Map.groupBy(
          hitsIn(sourceCode.text).filter(isOwned),
          ({ start }) => sourceCode.getLocFromIndex(start).line,
        );

        for (const hits of byLine.values()) {
          const [first] = hits;
          const last = hits.at(-1);

          if (first !== undefined && last !== undefined) {
            context.report({
              data: { characters: describe(hits.map(({ codePoint }) => codePoint)) },
              loc: {
                end: sourceCode.getLocFromIndex(last.end),
                start: sourceCode.getLocFromIndex(first.start),
              },
              messageId: "invisible",
            });
          }
        }
      },
      TemplateElement: collect,
    };
  },
  meta: {
    docs: {
      description:
        "Disallow invisible and text-reordering Unicode characters anywhere in a source file.",
    },
    messages: {
      invisible:
        "This line holds {{characters}}, which does not show in an editor or a review. Delete it, or write it as an escape (`\\u{…}`) if the text needs it.",
    },
    type: "problem",
  },
});

export { noInvisibleUnicodeRule };
