import { describeRule } from "./rule-cases.js";

const BOM = "\uFEFF";
const ZWSP = "\u200B";
const ZWNJ = "\u200C";
const ZWJ = "\u200D";
const RLO = "\u202E";
const VS16 = "\uFE0F";
const VS17 = "\u{E0100}";
const TAG_A = "\u{E0041}";
const CANCEL_TAG = "\u{E007F}";

const text = (value) => `export const label = "${value}";`;

const hidden = (name, value, label) => ({
  code: text(value),
  expected: 1,
  message: `This line holds ${label}`,
  name,
});

const shown = (name, value) => ({ code: text(value), expected: 0, name });

describeRule("no-invisible-unicode", [
  {
    code: `// access check ${RLO}\nexport const isAdmin = false;`,
    expected: 1,
    message: "This line holds U+202E RIGHT-TO-LEFT OVERRIDE",
    name: "a bidi override in a comment",
  },
  hidden("a bidi isolate", "user\u2066 admin\u2069", "U+2066 LEFT-TO-RIGHT ISOLATE"),
  hidden("a left-to-right mark", "a\u200Eb", "U+200E LEFT-TO-RIGHT MARK"),
  hidden("an Arabic letter mark", "a\u061Cb", "U+061C ARABIC LETTER MARK"),
  hidden("a zero width space in a string", `pay${ZWSP}ment`, "U+200B ZERO WIDTH SPACE"),
  {
    code: `export const label = \`pay${ZWSP}ment\`;`,
    expected: 1,
    message: "This line holds U+200B ZERO WIDTH SPACE",
    name: "a zero width space in a template literal",
  },
  {
    code: `export const label = <p>pay${ZWSP}ment</p>;`,
    expected: 1,
    message: "This line holds U+200B ZERO WIDTH SPACE",
    name: "a zero width space in JSX text",
  },
  {
    code: `export const pattern = /pay${ZWSP}ment/v;`,
    expected: 1,
    message: "This line holds U+200B ZERO WIDTH SPACE",
    name: "a zero width space in a regular expression",
  },
  hidden("a byte order mark inside a string", `${BOM}id;name`, "U+FEFF ZERO WIDTH NO-BREAK SPACE"),
  hidden("a non-joiner between Latin letters", `ad${ZWNJ}min`, "U+200C ZERO WIDTH NON-JOINER"),
  {
    code: `export const ad${ZWJ}min = true;`,
    expected: 1,
    message: "This line holds U+200D ZERO WIDTH JOINER",
    name: "a joiner inside an identifier",
  },
  hidden("a word joiner", "a\u2060b", "U+2060 WORD JOINER"),
  hidden("a soft hyphen", "a\u00ADb", "U+00AD SOFT HYPHEN"),
  hidden("a Mongolian vowel separator", "a\u180Eb", "U+180E MONGOLIAN VOWEL SEPARATOR"),
  hidden("an invisible operator", "a\u2062b", "U+2062 INVISIBLE TIMES"),
  hidden("a deprecated format character", "a\u206Ab", "U+206A INHIBIT SYMMETRIC SWAPPING"),
  hidden("tag characters", `hello${TAG_A}${CANCEL_TAG}`, "U+E0041 TAG CHARACTER"),
  hidden("a variation selector after a letter", `a${VS16}`, "U+FE0F VARIATION SELECTOR-16"),
  hidden(
    "a second variation selector after an emoji",
    `\u2764${VS16}\uFE01`,
    "U+FE01 VARIATION SELECTOR-2",
  ),
  hidden(
    "a supplementary variation selector after a letter",
    `a${VS17}`,
    "U+E0100 VARIATION SELECTOR-17",
  ),
  hidden(
    "two characters on one line, in one report",
    `a${ZWSP}b${RLO}c`,
    "U+200B ZERO WIDTH SPACE, U+202E RIGHT-TO-LEFT OVERRIDE",
  ),
  {
    code: `${text(`a${ZWSP}b`)}\n${text(`c${RLO}d`).replace("label", "other")}`,
    expected: 2,
    name: "two lines, in two reports",
  },
  shown("plain text", "payment"),
  { code: `${BOM}${text("payment")}`, expected: 0, name: "a byte order mark that opens the file" },
  shown("an emoji joined by zero width joiners", `\u{1F468}${ZWJ}\u{1F469}${ZWJ}\u{1F467}`),
  shown("a joined emoji with a skin tone", `\u{1F469}\u{1F3FD}${ZWJ}\u{1F4BB}`),
  shown("a flag built from a selector and a joiner", `\u{1F3F3}${VS16}${ZWJ}\u{1F308}`),
  shown("an emoji presentation selector", `\u2764${VS16} \u00A9${VS16}`),
  shown("a keycap", `1${VS16}\u20E3`),
  shown("a Persian word with a non-joiner", `\u0645\u06CC${ZWNJ}\u062E\u0648\u0627\u0647\u0645`),
  shown("a Devanagari conjunct with a joiner", `\u0915\u094D${ZWJ}\u0937`),
  shown(
    "a subdivision flag built from tag characters",
    "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
  ),
  shown("an ideographic variation sequence", `\u845B${VS17}`),
  shown("the same characters written as escapes", String.raw`a\u200Bb\u{202E}c`),
  {
    code: `// spaced${ZWSP}out\nexport const value =${ZWSP} 1;`,
    expected: 0,
    name: "a zero width space outside a literal, which no-irregular-whitespace reports",
  },
]);
