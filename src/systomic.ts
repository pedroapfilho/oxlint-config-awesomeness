import type { OxlintConfig } from "oxlint";
import { defineConfig } from "oxlint";

// Interaction and motion rules for React UI, opted into alongside the base
// config: `extends: [awesomeness, systomic]`. Needs `systomic` installed.
const systomic: OxlintConfig = defineConfig({
  // An optional peer the consumer installs, so oxlint finds it from the project root.
  jsPlugins: ["systomic"],
  overrides: [
    {
      // Menu, select and listbox items take real focus when the pointer hovers
      // them, so their `focus:` classes are the hover highlight. The rule cannot
      // exempt a component by name, and its autofix removes that highlight.
      files: ["**/components/ui/**", "**/ui/src/components/**"],
      rules: {
        "systomic/focus-visible": "off",
        // Reads `modal`-gated overlays as open-state gated, and the primitives
        // are hash-locked copies a repo cannot edit.
        "systomic/no-conditional-overlay": "off",
        // Reads only the call site, so it misses the transform origin a wrapped
        // popup already sets.
        "systomic/origin-aware-scale": "off",
      },
    },
  ],
  rules: {
    // Off: wrapping every icon swap in an animation library is a product choice.
    "systomic/animated-icon-swap": "off",
    // Off: its fix is to add the Torph dependency.
    "systomic/animated-text-swap": "off",
    "systomic/animation-duration": "warn",
    "systomic/component-overrides": "error",
    "systomic/concentric-radius": "warn",
    "systomic/dropdown-scroll-padding": "warn",
    "systomic/enforce-skeleton": "warn",
    "systomic/focus-visible": "error",
    "systomic/hit-slop": "warn",
    "systomic/input-font-size": "warn",
    // Off: Tailwind's base styles leave buttons on the default cursor, and the
    // shadcn primitives follow them.
    "systomic/interactive-cursor": "off",
    // Off: reports every button that lacks `select-none`, 77 sites in one repo.
    "systomic/interactive-select-none": "off",
    // Off: its -2% to 0% range rejects Tailwind's own `tracking-tight` and `tracking-wide`.
    "systomic/letter-spacing": "off",
    "systomic/max-blur": "warn",
    // The shadcn collapsible closes with no exit animation, so its content has
    // nothing to outlast.
    "systomic/no-conditional-exit-content": ["warn", { ignoreComponents: ["CollapsibleContent"] }],
    "systomic/no-conditional-overlay": "error",
    "systomic/no-hardcoded-values": "warn",
    "systomic/origin-aware-scale": "error",
    "systomic/prefer-dvh": "warn",
    // Off: a date-API migration is not a UI rule, and it reports every `Date` in
    // server and test code.
    "systomic/prefer-temporal": "off",
    "systomic/prefer-temporal-over-libraries": "off",
    // Off: reports the `animate-in`/`animate-out` keyframes the shadcn primitives ship with.
    "systomic/prefer-transition": "off",
    "systomic/required-parent": "error",
    "systomic/required-parts": "error",
    "systomic/tabular-nums": "warn",
  },
});

export default systomic;
