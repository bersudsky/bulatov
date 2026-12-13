# Docs

| File | What it is |
|---|---|
| `product.md` | **Current** description of the product: pieces, screen, behaviour, keys, look. Keep it true. |
| `architecture.md` | **Current** reference on how the code is wired. Read the part for the mechanic you change. |
| `code-review-2026-12-05.md` | Review of the code as it was on 5 December; open items are listed in it. |
| `superpowers/specs/` | Dated design notes, history. Status below. |
| `superpowers/plans/` | Step-by-step plans that were executed. History only: never a guide to the current code. |

## Specs

| Spec | Status |
|---|---|
| 2026-12-01 canvas-tools, canvas-tweaks, focus-and-typing | History; tools and panels later reworked by UI 4.0 |
| 2026-12-02 font-library, google-fonts, variable-fonts | Still describes the mechanics |
| 2026-12-03 angled-guides | Still describes the mechanics |
| 2026-12-03 layers, plane-mode, auto-layout | Superseded by free-canvas |
| 2026-12-04 free-canvas | Core of blocks and bends; its interface parts are superseded by UI 4.0. Nested blocks (12 December) have no spec: see `product.md` |
| 2026-12-04 skew | Still describes the mechanics (4 corners plus skew) |
| 2026-12-05 installed-fonts | Still describes the mechanics |
| 2026-12-08 ui-3 | Superseded by UI 4.0 |
| 2026-12-11 ui-4 | Current look and layout, with later additions in `product.md` |

New work: a small change needs no spec or plan, only `product.md` updated with the code. A large
mechanic gets a short spec here, and `product.md` is updated when it ships.
