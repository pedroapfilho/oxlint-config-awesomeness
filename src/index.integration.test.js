import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import oxlintPackage from "oxlint/package.json" with { type: "json" };
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const OXLINT = fileURLToPath(
  new URL(oxlintPackage.bin.oxlint, import.meta.resolve("oxlint/package.json")),
);

let cwd;

beforeEach(() => {
  // Outside the repo, so a plugin resolved from the project root fails to load.
  cwd = mkdtempSync(join(tmpdir(), "oxlint-fixtures-"));
  writeFileSync(
    join(cwd, "oxlint.config.mjs"),
    `import config from ${JSON.stringify(import.meta.resolve("oxlint-config-awesomeness"))};
export default {
  extends: [config],
  options: { typeAware: false, typeCheck: false },
};
`,
  );
});

afterEach(() => {
  rmSync(cwd, { force: true, recursive: true });
});

// Framework imports are parser inputs; no framework installation or type checker is needed.
const lint = (files) => {
  for (const [filename, source] of Object.entries(files)) {
    const path = join(cwd, filename);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }

  const result = spawnSync(
    process.execPath,
    [OXLINT, "--config", "oxlint.config.mjs", "--format=json", ...Object.keys(files)],
    { cwd, encoding: "utf8", timeout: 30_000 },
  );

  expect(result.error).toBeUndefined();
  expect(result.stderr).toBe("");
  expect([0, 1]).toContain(result.status);

  return JSON.parse(result.stdout).diagnostics.map(({ code, filename }) => ({ code, filename }));
};

describe("TanStack route options through Oxlint", () => {
  it.each([
    'createFileRoute("/posts")',
    "createRoute",
    "createRootRoute",
    "createRootRouteWithContext<Context>()",
  ])("leaves %s in inference order and rejects alphabetical order", (factory) => {
    const diagnostics = lint({
      "alphabetical.ts": `export const Route = ${factory}({
  beforeLoad: ensureSession,
  loader: loadPosts,
  validateSearch: schema,
});`,
      "ordered.ts": `export const Route = ${factory}({
  validateSearch: schema,
  beforeLoad: ensureSession,
  loader: loadPosts,
});`,
    });

    expect(diagnostics.filter(({ code }) => code === "perfectionist(sort-objects)")).toEqual([]);
    expect(
      diagnostics.filter(
        ({ code }) => code === "react-doctor(tanstack-start-route-property-order)",
      ),
    ).toEqual([
      { code: "react-doctor(tanstack-start-route-property-order)", filename: "alphabetical.ts" },
    ]);
  });

  it("still sorts ordinary objects, unrelated factories, and objects inside loaders", () => {
    const diagnostics = lint({
      "nested.ts": `export const Route = createRootRouteWithContext<Context>()({
  loader: () => ({ zebra: 1, apple: 2 }),
});`,
      "ordinary.ts": "export const options = { zebra: 1, apple: 2 };",
      "unrelated.ts": "export const options = createAuditRoute({ zebra: 1, apple: 2 });",
    });

    expect(
      diagnostics
        .filter(({ code }) => code === "perfectionist(sort-objects)")
        .map(({ filename }) => filename)
        .toSorted(),
    ).toEqual(["nested.ts", "ordinary.ts", "unrelated.ts"]);
  });
});

describe("Vitest assertion coverage through Oxlint", () => {
  it.each(["sample.test.js", "sample.spec.js", "__tests__/sample.js"])(
    "checks assertions in %s",
    (filename) => {
      const diagnostics = lint({
        [filename]: `import { expect, test } from "vitest";

test("loads data", () => {
  expect(Promise.resolve("data")).resolves.toBe("data");
});
test("does nothing", () => {});
`,
      });

      expect(diagnostics).toContainEqual({ code: "vitest(valid-expect)", filename });
      expect(diagnostics).toContainEqual({ code: "vitest(expect-expect)", filename });
    },
  );

  it("accepts awaited assertions and assertion helpers", () => {
    const diagnostics = lint({
      "valid.test.js": `import { expect, test } from "vitest";

test("loads data", async () => {
  await expect(Promise.resolve("data")).resolves.toBe("data");
});
test("checks data", () => { assertData(); });
`,
    });

    expect(diagnostics.filter(({ code }) => code.startsWith("vitest("))).toEqual([]);
  });

  it("does not enable Vitest rules outside test files", () => {
    const diagnostics = lint({
      "ordinary.js": `import { expect, test } from "vitest";

test("loads data", () => {
  expect(Promise.resolve("data")).resolves.toBe("data");
});
`,
    });

    expect(diagnostics.filter(({ code }) => code.startsWith("vitest("))).toEqual([]);
  });

  it("does not mistake Playwright imports for supported Vitest assertions", () => {
    const diagnostics = lint({
      "playwright.spec.js": `import { expect, test } from "@playwright/test";

test("loads data", () => {
  expect(Promise.resolve("data")).resolves.toBe("data");
});
test("does nothing", () => {});
`,
    });

    expect(diagnostics.filter(({ code }) => code.startsWith("vitest("))).toEqual([]);
  });
});

const firstParty = (diagnostics) =>
  diagnostics
    .filter(({ code }) => code.startsWith("awesomeness("))
    .toSorted((a, b) => a.code.localeCompare(b.code));

describe("First-party rules through Oxlint", () => {
  const COMMENTS = `// 1. Fetch the user
const user = getUser();

// Kept for backward compatibility.
const legacy = user;

// Hardcoded for now.
const limit = 5;

export { legacy, limit };
`;

  const ASSERTION = `import { expect, test } from "vitest";

test("renders", () => {
  expect(document.querySelector("p")).toHaveClass("bg-red-500");
});
`;

  it("warns on narration, compatibility layers and unmarked stopgaps in any file", () => {
    expect(firstParty(lint({ "comments.ts": COMMENTS }))).toEqual([
      { code: "awesomeness(no-compat-shims)", filename: "comments.ts" },
      { code: "awesomeness(no-narrative-comments)", filename: "comments.ts" },
      { code: "awesomeness(require-shortcut-format)", filename: "comments.ts" },
    ]);
  });

  const SWALLOWED = `export const load = async (items) => {
  items.forEach(async (item) => {
    await item.save();
  });

  try {
    return await items[0].read();
  } catch {
    return null;
  }
};
`;

  it("warns on async callbacks, silent catches, undeclared imports and hidden characters", () => {
    writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "fixture" }));

    const diagnostics = lint({
      "hidden.js": `import chunk from "lodash";

export const label = "pay\u200Bment";

export { chunk };
`,
      "swallowed.js": SWALLOWED,
    });

    expect(firstParty(diagnostics)).toEqual([
      { code: "awesomeness(no-async-array-callback)", filename: "swallowed.js" },
      { code: "awesomeness(no-invisible-unicode)", filename: "hidden.js" },
      { code: "awesomeness(no-silent-catch)", filename: "swallowed.js" },
      { code: "awesomeness(no-undeclared-import)", filename: "hidden.js" },
    ]);
  });

  it("leaves a silent catch alone in test files and still checks async callbacks there", () => {
    const diagnostics = lint({ "swallowed.test.js": SWALLOWED });

    expect(firstParty(diagnostics)).toEqual([
      { code: "awesomeness(no-async-array-callback)", filename: "swallowed.test.js" },
    ]);
  });

  it("checks class assertions in test files only", () => {
    const diagnostics = lint({
      "__tests__/sample.jsx": ASSERTION,
      "ordinary.jsx": ASSERTION,
      "sample.spec.jsx": ASSERTION,
      "sample.test.jsx": ASSERTION,
    });

    expect(
      firstParty(diagnostics)
        .map(({ filename }) => filename)
        .toSorted(),
    ).toEqual(["__tests__/sample.jsx", "sample.spec.jsx", "sample.test.jsx"]);
  });
});

describe("Type-aware linting through Oxlint", () => {
  it("runs typed rules, compiler diagnostics and unused-directive reporting as errors", () => {
    symlinkSync(new URL("../node_modules", import.meta.url), join(cwd, "node_modules"), "junction");
    writeFileSync(
      join(cwd, "oxlint.config.mjs"),
      `import config from ${JSON.stringify(import.meta.resolve("oxlint-config-awesomeness"))};
export default { extends: [config] };
`,
    );
    writeFileSync(join(cwd, "tsconfig.json"), JSON.stringify({ files: ["input.ts"] }));
    writeFileSync(
      join(cwd, "input.ts"),
      `export const start = () => {
  Promise.resolve(1);

  // oxlint-disable-next-line no-console -- nothing here logs
  return 3;
};

export const wrong: number = "text";
`,
    );

    const result = spawnSync(
      process.execPath,
      [OXLINT, "--config", "oxlint.config.mjs", "--format=json", "input.ts"],
      { cwd, encoding: "utf8", timeout: 60_000 },
    );

    expect(result.status, `oxlint stderr: ${result.stderr}`).toBe(1);

    const errors = JSON.parse(result.stdout)
      .diagnostics.filter(({ severity }) => severity === "error")
      .map(({ code, labels, message }) => `${labels[0].span.line} ${code ?? message}`);

    expect(errors).toEqual(
      expect.arrayContaining([
        "2 typescript(no-floating-promises)",
        expect.stringMatching(/^4 Unused oxlint-disable directive/),
        "8 typescript(TS2322)",
      ]),
    );
  });
});
