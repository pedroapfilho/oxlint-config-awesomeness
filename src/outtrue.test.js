import plugin from "outtrue";
import packageJson from "oxlint-config-awesomeness/package.json" with { type: "json" };
import { describe, expect, it } from "vitest";

import outtrue from "./outtrue.ts";

import config from "./index.ts";

describe("oxlint-config-awesomeness/outtrue", () => {
  it("registers outtrue as an optional peer under the name its rules use", () => {
    expect(outtrue.jsPlugins).toEqual([{ name: "design-system", specifier: "outtrue" }]);
    expect(packageJson.peerDependenciesMeta.outtrue).toEqual({ optional: true });
  });

  it("decides every rule the plugin ships, and no rule it does not", () => {
    const shipped = Object.keys(plugin.rules).map((ruleName) => `design-system/${ruleName}`);

    expect(Object.keys(outtrue.rules).toSorted()).toEqual(shipped.toSorted());
  });

  it("leaves out only the two rules the shadcn setup already answers", () => {
    const off = Object.keys(outtrue.rules).filter((ruleName) => outtrue.rules[ruleName] === "off");

    expect(off).toEqual(["design-system/index-in-sync", "design-system/layout-only-classname"]);
  });

  it("turns off in primitive directories the rules that report the primitives themselves", () => {
    expect(outtrue.overrides[0]).toEqual({
      files: ["**/components/ui/**", "**/ui/src/components/**"],
      rules: {
        "design-system/no-important": "off",
        "design-system/no-theme-overrides": "off",
        "design-system/prefer-shorthand": "off",
        "design-system/semantic-tokens-only": "off",
        "design-system/wrapped-libraries": "off",
      },
    });
  });

  it("stays out of the base config, so repos without it need no plugin", () => {
    expect(JSON.stringify(config.jsPlugins)).not.toContain("outtrue");
  });
});
