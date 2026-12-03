import { describeRule } from "./rule-cases.js";

const EMPTY = "This catch swallows the error";
const FALLBACK = "This catch turns every failure into a placeholder value";
const LOG_ONLY = "This catch logs the error and carries on";

const PRELUDE = `declare const go: (input?: string) => Promise<number>;
declare const report: (error: unknown) => void;
declare const logger: { error: (error: unknown) => void };
declare const fallback: number;
declare const response: Response;
declare const access: (path: string) => Promise<void>;
`;

const attempt = (body, handler) =>
  `${PRELUDE}
export const run = async (raw: string) => {
  try {
    ${body}
  } ${handler}

  return 1;
};`;

const handled = (expression) =>
  `${PRELUDE}
export const run = async () => ${expression};`;

const PLACEHOLDERS = ["null", "undefined", "false", "0", '""', "[]", "{}", "-1", "void 0"];

describeRule("no-silent-catch", [
  ...PLACEHOLDERS.map((value) => ({
    code: attempt("return await go(raw);", `catch {\n    return ${value};\n  }`),
    expected: 1,
    message: FALLBACK,
    name: `a catch that returns ${value}`,
  })),
  {
    code: attempt("return await go(raw);", "catch {\n    return null as number | null;\n  }"),
    expected: 1,
    message: FALLBACK,
    name: "a placeholder behind a type assertion",
  },
  {
    code: attempt(
      "return await go(raw);",
      "catch (error) {\n    console.error(error);\n\n    return null;\n  }",
    ),
    expected: 1,
    message: FALLBACK,
    name: "a catch that logs and returns a placeholder",
  },
  {
    code: attempt(
      "return await go(raw);",
      "catch {\n    // A damaged row must not hide the rest of the list.\n    return [];\n  }",
    ),
    expected: 1,
    message: FALLBACK,
    name: "a placeholder with a comment beside it",
  },
  {
    code: attempt("await go(raw);\n\n    return null;", "catch {\n    return null;\n  }"),
    expected: 1,
    message: FALLBACK,
    name: "a catch that returns the same literal as the try",
  },
  {
    code: attempt("return await go(raw);", "catch {\n    return false;\n  }"),
    expected: 1,
    message: FALLBACK,
    name: "a check that reads a crash as a refusal",
  },
  {
    code: attempt(
      "return JSON.parse(await response.text()) as number;",
      "catch {\n    return null;\n  }",
    ),
    expected: 1,
    message: FALLBACK,
    name: "a parse that shares its try with an awaited read",
  },
  {
    code: attempt("await go(raw);", "catch (error) {\n    console.error(error);\n  }"),
    expected: 1,
    message: LOG_ONLY,
    name: "a catch that only calls console.error",
  },
  {
    code: attempt("await go(raw);", "catch (error) {\n    logger.error(error);\n  }"),
    expected: 1,
    message: LOG_ONLY,
    name: "a catch that only calls a logger",
  },
  {
    code: `${PRELUDE}
export class Job {
  logger = logger;

  async run() {
    try {
      await go();
    } catch (error) {
      this.logger.error(error);
    }
  }
}`,
    expected: 1,
    message: LOG_ONLY,
    name: "a catch that only calls a logger on this",
  },
  {
    code: attempt("await go(raw);", "catch {\n    /* ignore */\n  }"),
    expected: 1,
    message: EMPTY,
    name: "an empty catch whose comment only says ignore",
  },
  {
    code: attempt("await go(raw);", "catch {\n    // no-op\n  }"),
    expected: 1,
    message: EMPTY,
    name: "an empty catch whose comment only says no-op",
  },
  {
    code: attempt("await go(raw);", "catch {\n    void 0;\n  }"),
    expected: 1,
    message: EMPTY,
    name: "a catch holding only void 0",
  },
  {
    code: attempt("await go(raw);", "catch (error) {\n    void error;\n  }"),
    expected: 1,
    message: EMPTY,
    name: "a catch that voids its error",
  },
  {
    code: attempt("await go(raw);", "catch {\n    return;\n  }"),
    expected: 1,
    message: EMPTY,
    name: "a catch with a bare return and no reason",
  },
  {
    code: handled("go().catch(() => {})"),
    expected: 1,
    message: EMPTY,
    name: "an empty .catch handler",
  },
  ...["null", "undefined", "[]", "({})", "false", '""'].map((value) => ({
    code: handled(`go().catch(() => ${value})`),
    expected: 1,
    message: FALLBACK,
    name: `a .catch handler that returns ${value}`,
  })),
  {
    code: handled("go().catch(() => {\n  return null;\n})"),
    expected: 1,
    message: FALLBACK,
    name: "a .catch handler whose block returns a placeholder",
  },
  {
    code: handled("go().catch(console.error)"),
    expected: 1,
    message: LOG_ONLY,
    name: "console.error passed to .catch",
  },
  {
    code: handled("go().catch((error: unknown) => {\n  console.error(error);\n})"),
    expected: 1,
    message: LOG_ONLY,
    name: "a .catch handler that only logs",
  },
  {
    code: handled("go().catch((error: unknown) => console.warn(error))"),
    expected: 1,
    message: LOG_ONLY,
    name: "a .catch arrow that only logs",
  },
  {
    code: handled('fetch("/health")\n  .then((answer) => answer.json())\n  .catch(() => null)'),
    expected: 1,
    message: FALLBACK,
    name: "a .catch that also covers the request before the body read",
  },
  {
    code: handled("go()\n  .then(() => true)\n  .catch(() => true)"),
    expected: 1,
    message: FALLBACK,
    name: "a .catch that answers the same as .then",
  },
  {
    code: attempt("await go(raw);", "catch (error) {\n    throw error;\n  }"),
    expected: 0,
    name: "a catch that rethrows",
  },
  {
    code: attempt(
      "await go(raw);",
      'catch (error) {\n    throw new Error("The read failed.", { cause: error });\n  }',
    ),
    expected: 0,
    name: "a catch that throws a new error",
  },
  {
    code: attempt("await go(raw);", "catch (error) {\n    report(error);\n  }"),
    expected: 0,
    name: "a catch that calls a function",
  },
  {
    code: attempt(
      "await go(raw);",
      "catch (error) {\n    logger.error(error);\n    report(error);\n\n    return null;\n  }",
    ),
    expected: 0,
    name: "a catch that logs, reports and returns",
  },
  {
    code: `${PRELUDE}
export const run = async () => {
  let failure: unknown;

  try {
    await go();
  } catch (error) {
    failure = error;
  }

  return failure;
};`,
    expected: 0,
    name: "a catch that keeps the error in a variable",
  },
  {
    code: attempt("return await go(raw);", "catch {\n    return fallback;\n  }"),
    expected: 0,
    name: "a catch that returns a named value",
  },
  {
    code: attempt("return await go(raw);", "catch (error) {\n    return { error };\n  }"),
    expected: 0,
    name: "a catch that returns the error",
  },
  {
    code: attempt("await go(raw);", "catch {}"),
    expected: 0,
    name: "an empty catch with no comment, which no-empty reports",
  },
  {
    code: attempt("await go(raw);", "catch {\n    // The hook reports the failure.\n  }"),
    expected: 0,
    name: "an empty catch that gives its reason",
  },
  {
    code: attempt("await go(raw);", "catch {\n    /* Telemetry only. */\n  }"),
    expected: 0,
    name: "an empty catch with a short reason",
  },
  {
    code: attempt(
      "await go(raw);",
      "catch {\n    // The mutation shows its own error.\n    return;\n  }",
    ),
    expected: 0,
    name: "a bare return that gives its reason",
  },
  {
    code: `${PRELUDE}
export const run = async (inputs: Array<string>) => {
  for (const input of inputs) {
    try {
      await go(input);
    } catch {
      // A line that fails is retried by the next pass.
      continue;
    }
  }
};`,
    expected: 0,
    name: "a continue that gives its reason",
  },
  {
    code: attempt(
      "return await go(raw);",
      "catch {\n    // shortcut: every failure reads as zero, return the error once the caller can show it.\n    return 0;\n  }",
    ),
    expected: 0,
    name: "a placeholder marked as a shortcut",
  },
  {
    code: attempt("return JSON.parse(raw) as number;", "catch {\n    return null;\n  }"),
    expected: 0,
    name: "a JSON.parse guard",
  },
  {
    code: attempt(
      'const parsed: unknown = JSON.parse(raw);\n\n    if (typeof parsed !== "number") {\n      return null;\n    }\n\n    return parsed;',
      "catch {\n    return null;\n  }",
    ),
    expected: 0,
    name: "a parse guard that validates in the same try",
  },
  {
    code: attempt(
      'const url = new URL(raw);\n\n    return url.protocol === "https:";',
      "catch {\n    return false;\n  }",
    ),
    expected: 0,
    name: "a URL guard",
  },
  {
    code: attempt("return decodeURIComponent(raw);", "catch {\n    return null;\n  }"),
    expected: 0,
    name: "a decodeURIComponent guard",
  },
  {
    code: attempt('return localStorage.getItem("theme");', "catch {\n    return null;\n  }"),
    expected: 0,
    name: "a storage read guard",
  },
  {
    code: attempt(
      'return new Intl.DateTimeFormat("en", { timeZone: raw }).format();',
      "catch {\n    return null;\n  }",
    ),
    expected: 0,
    name: "an Intl guard",
  },
  {
    code: attempt(
      "return JSON.parse(raw) as number;",
      "catch (error) {\n    console.warn(error);\n\n    return null;\n  }",
    ),
    expected: 0,
    name: "a parse guard that logs",
  },
  {
    code: attempt("await access(raw);\n\n    return true;", "catch {\n    return false;\n  }"),
    expected: 0,
    name: "a probe that answers true or false",
  },
  {
    code: handled('access("file")\n  .then(() => true)\n  .catch(() => false)'),
    expected: 0,
    name: "a promise probe that answers true or false",
  },
  {
    code: handled("response.json().catch(() => null)"),
    expected: 0,
    name: "a body read that may not be JSON",
  },
  {
    code: handled('response.text().catch(() => "")'),
    expected: 0,
    name: "a body read that may not be text",
  },
  {
    code: handled("go().catch((error: unknown) => {\n  report(error);\n})"),
    expected: 0,
    name: "a .catch handler that reports",
  },
  {
    code: handled("go().catch((error: unknown) => error)"),
    expected: 0,
    name: "a .catch handler that returns the error",
  },
  {
    code: handled("go().catch(() => fallback)"),
    expected: 0,
    name: "a .catch handler that returns a named value",
  },
  {
    code: handled("go().catch(report)"),
    expected: 0,
    name: "a named function passed to .catch",
  },
  {
    code: handled("go().catch(() => {\n  // The previous value stays on screen.\n})"),
    expected: 0,
    name: "an empty .catch handler that gives its reason",
  },
  {
    code: `declare const schema: { catch: (value: string) => unknown };\n\nexport const name = schema.catch("unknown");`,
    expected: 0,
    name: "a catch method that takes a value",
  },
]);
