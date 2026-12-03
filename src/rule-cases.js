/* oxlint-disable node/no-sync -- fixtures are written, linted and removed in order */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import oxlintPackage from "oxlint/package.json" with { type: "json" };
import { beforeAll, describe, expect, it } from "vitest";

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

    for (const [index, { code, files = {}, path = `input.${extension}` }] of cases.entries()) {
      for (const [name, content] of Object.entries({ ...files, [path]: `${code}\n` })) {
        const target = join(cwd, `case-${index}`, name);

        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, content);
      }
    }

    const result = spawnSync(
      process.execPath,
      [OXLINT, "--config", "oxlint.config.mjs", "--format=json", "."],
      { cwd, encoding: "utf8", timeout: 30_000 },
    );

    expect(result.stderr).toBe("");

    const { diagnostics } = JSON.parse(result.stdout);

    return cases.map((_, index) =>
      diagnostics.flatMap(({ code, filename, message }) =>
        filename.startsWith(`case-${index}/`) ? [`${code} ${message}`] : [],
      ),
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

export { describeRule };
