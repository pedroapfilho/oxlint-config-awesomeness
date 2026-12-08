---
"oxlint-config-awesomeness": patch
---

The systomic preset no longer reports `systomic/no-conditional-exit-content` inside `CollapsibleContent`. The shadcn collapsible closes with no exit animation, so content that leaves as it closes has nothing to outlast. The README now shows how to give `systomic/concentric-radius` and `systomic/no-hardcoded-values` a theme's radius scale.
