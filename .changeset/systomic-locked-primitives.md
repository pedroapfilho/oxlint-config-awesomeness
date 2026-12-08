---
"oxlint-config-awesomeness": patch
---

The systomic preset no longer reports `systomic/origin-aware-scale` and `systomic/no-conditional-overlay` in shadcn primitive directories. Both misread the primitives (a submenu whose wrapped popup already sets the transform origin, a drawer overlay gated on `modal`), and the files are hash-locked copies a repo cannot edit.
