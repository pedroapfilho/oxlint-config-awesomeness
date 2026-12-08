import packageJson from "oxlint-config-awesomeness/package.json" with { type: "json" };
import plugin from "systomic";
import { describe, expect, it } from "vitest";

import systomic from "./systomic.ts";

import config from "./index.ts";

describe("oxlint-config-awesomeness/systomic", () => {
  it("registers systomic as an optional peer", () => {
    expect(systomic.jsPlugins).toEqual(["systomic"]);
    expect(packageJson.peerDependenciesMeta.systomic).toEqual({ optional: true });
  });

  it("decides every rule the plugin ships, and no rule it does not", () => {
    const shipped = Object.keys(plugin.rules).map((ruleName) => `systomic/${ruleName}`);

    expect(Object.keys(systomic.rules).toSorted()).toEqual(shipped.toSorted());
  });

  it("turns off the rules that misread shadcn primitives in primitive directories", () => {
    expect(systomic.overrides).toEqual([
      {
        files: ["**/components/ui/**", "**/ui/src/components/**"],
        rules: {
          "systomic/focus-visible": "off",
          "systomic/no-conditional-overlay": "off",
          "systomic/origin-aware-scale": "off",
        },
      },
    ]);
  });

  it("skips the shadcn collapsible, which has no exit animation", () => {
    expect(systomic.rules["systomic/no-conditional-exit-content"]).toEqual([
      "warn",
      { ignoreComponents: ["CollapsibleContent"] },
    ]);
  });

  it("stays out of the base config, so repos without it need no plugin", () => {
    expect(config.jsPlugins).not.toContain("systomic");
  });
});
