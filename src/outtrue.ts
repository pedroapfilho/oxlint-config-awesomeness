import type { OxlintConfig } from "oxlint";
import { defineConfig } from "oxlint";

// Design-system rules for tokens, props, imports and primitives, opted into
// alongside the shadcn preset: `extends: [awesomeness, shadcn, outtrue]`. Needs
// `outtrue` installed and `settings["design-system"].primitives` set.
const outtrue: OxlintConfig = defineConfig({
  // An optional peer the consumer installs, so oxlint finds it from the project root.
  jsPlugins: [{ name: "design-system", specifier: "outtrue" }],
  overrides: [
    {
      // The plugin exempts the primitives from these rules only when the setting
      // names a folder of the linted package. A workspace names its UI package by
      // import prefix, and `no-important` reports the hash-locked shadcn copies.
      files: ["**/components/ui/**", "**/ui/src/components/**"],
      rules: {
        "design-system/no-important": "off",
        "design-system/no-theme-overrides": "off",
        "design-system/prefer-shorthand": "off",
        "design-system/semantic-tokens-only": "off",
        "design-system/wrapped-libraries": "off",
      },
    },
    {
      // A test renders a raw `<input>` or `<button>` as its fixture.
      files: ["**/*.{test,spec}.{ts,tsx,js,jsx}"],
      rules: {
        "design-system/no-rebuilt-primitives": "off",
      },
    },
  ],
  rules: {
    "design-system/classname-passthrough": "error",
    "design-system/closed-variants": "error",
    // Reports nothing until a repo redefines it with `parts`.
    "design-system/complete-composition": "error",
    "design-system/icon-button-label": "error",
    // Off: wants a hand-kept `INDEX.md` of the primitives, and the shadcn copies
    // are already listed in `shadcn.lock.json`.
    "design-system/index-in-sync": "off",
    "design-system/known-tokens": "error",
    // Off: `shadcn/no-restyle` checks the same thing and holds each repo's
    // per-component contracts.
    "design-system/layout-only-classname": "off",
    "design-system/no-boolean-variants": "error",
    "design-system/no-cross-surface-imports": "error",
    // Reports nothing until a repo redefines it with `components`, `props` or `imports`.
    "design-system/no-deprecated": "error",
    "design-system/no-duplicate-primitives": "error",
    "design-system/no-important": "error",
    "design-system/no-inline-style": "error",
    "design-system/no-raw-values": "error",
    "design-system/no-reach-in-selectors": "error",
    "design-system/no-rebuilt-primitives": "error",
    "design-system/no-template-classname": "error",
    "design-system/no-theme-overrides": "error",
    "design-system/one-way-imports": "error",
    "design-system/prefer-shorthand": "error",
    "design-system/primitive-naming": "error",
    "design-system/semantic-tokens-only": "error",
    "design-system/wrapped-libraries": "error",
  },
});

export default outtrue;
