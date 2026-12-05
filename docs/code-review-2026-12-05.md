# Type Warp code review, 2026-12-05

Reviewed commit: `b7e68ae` (published `main`). Baseline: `node --test tests/`, 426 of 426 pass.
Three reviewers on Opus 5.5 split the work: rendering and performance, saved data and fonts,
structure and hygiene. No code has been changed.

## Update, 2026-12-06: batches 1 to 4 done

On branch `claude/competent-ishizaka-4cdca6`, not pushed. `node --test tests/`: 474 of 474 pass.
The sections below describe the code as it was at `b7e68ae`.

| Findings | State |
|---|---|
| 1-3, 5, 6, 8, `persist()` from 7 | Fixed |
| 9-12, 14-16, 18, module move B | Fixed |
| 17 | Handled in code; still needs a try in a real Safari |
| 19-25, the `push` fix from 26 | Fixed |
| Section 4, module moves A and C, `CLAUDE.md` corrections, tests for the core mechanics | Done |
| 4 (two tabs), move D with 13, backup export from 7, layout caching from 26, 27 | Open, need a decision |

Found while checking in the browser, also present at `b7e68ae`, and fixed: bending a block that held a
very long text layer (over about 120,000 outline points) failed with "Maximum call stack size
exceeded" and the canvas stopped drawing.

Behaviour that changed on purpose:

- Unticking Remember only stops saving. What is stored stays, and after a reload the last saved work
  opens and is not written over.
- Clear asks for a second press, and keeps the save of the version before layers.
- The browser is asked to keep the site's storage. Firefox may show a permission prompt for this.
- A press on a point or a kerning gap without dragging adds no undo step.
- Outlines stay as polylines during kerning drags and until typing pauses for 150 ms.

## How findings were checked

- **Reproduced**: a node script shows the fault. The scripts were run a second time by the
  coordinating session.
- **Measured (browser)**: timed in the desktop app's built-in browser on a local copy of the site,
  with Georgia (370 KB). Times cover script and DOM update with a forced geometry read, not paint.
- **Read**: confirmed in the source, not executed.
- Safari was not run at all. The live site was not touched.

Effort: S under an hour, M a few hours. Risk is the risk of the fix.

## Summary

- Four ways to lose saved work, all reproduced (1-4). Fix these first.
- Seven visible faults where recent features meet: undo, selection, blocks, hidden layers.
- Speed is fine for short text. At about 290 letters in one layer a point drag takes 28 ms per
  frame, and 73 ms with Plane open.
- Little junk: a few dead functions and duplicated helpers. No unused files, assets or CSS rules.
- The split into modules is basically sound. A few small moves are worth making; folders, splitting
  `render.js` and ES modules are not.

## 1. Saved data can be lost

| # | Problem | Where | Fix | Effort, risk | Checked |
|---|---|---|---|---|---|
| 1 | Unticking "Remember font & settings", or one click on Clear, deletes every font file, the library index and the old `typewarp:state` key that is meant to survive a rollback. Ticking again restores only fonts parsed this session (3 stored became 1, saved library empty) | `js/storage.js:91-108`, `js/font-store.js:83-95,182-187` | The checkbox only stops writing. Clear asks twice. Never delete the old key | S-M, low | Reproduced |
| 2 | If the saved composition fails to load (cut-off JSON, one bad layer record), saving stays on and the next edit writes the empty default over it | `js/storage.js:196-222` | Copy the unreadable value to a backup key and say so; skip a bad record instead of the whole save | S, low | Reproduced |
| 3 | One unreadable saved state leaves the States list empty, and the next Save writes that list over all of them | `js/presets.js:214-261` | Migrate item by item, keep what cannot be read, never write over a failed read | S, low | Reproduced |
| 4 | Two open tabs: a Save in one removes the states saved in the other. The composition is also last writer wins | `js/presets.js:214-219` | Listen for `storage` events, merge states by a stable id | M, medium | Reproduced |
| 5 | Reset all settings wipes every warp with no undo step | `js/controls.js:278-289` | Push the same `{op:'state'}` step that applying a State pushes | S, low | Read |
| 6 | A failed settings save is silent (full storage). Fonts left in localStorage by older versions are never moved to IndexedDB and fill its ~5 MB | `js/storage.js:82-90`, `js/font-store.js:35-60` | Say so once; move old fonts after a verified write | S, low | Read |
| 7 | Safari may erase a site's storage after 7 days of Safari use without a visit. Nothing asks for persistent storage and there is no backup export | whole storage layer | Call `navigator.storage.persist()` (S). Backup download and load (M, a new feature with UI) | S or M, low | Read (browser policy, not tested) |
| 8 | Smaller: the last 700 ms of edits are lost on tab close; re-ticking Remember drops the default font's axes; a passing read error removes a font from the library; inside a Claude artifact a passing read error can replace new work with old | `js/storage.js:53-57,82-90`, `js/font-store.js:182-211` | Flush on `pagehide`; write axes; drop an entry only after a successful empty read; list keys before falling back | S, low | Read |

## 2. Faults at the seams of recent features

| # | Problem | Where | Fix | Effort, risk | Checked |
|---|---|---|---|---|---|
| 9 | Undo of group, ungroup, auto layout, a list drag or an applied State can leave one layer outlined while the Text panel, points, leading and typing stay inactive | `js/handles.js:85-89`, `js/block.js:170`, `js/layers.js:181` | Check out the selection after every structural restore | S, low | Reproduced |
| 10 | Pasting a block while inside another block selects it while still "inside" the other: Plane opens the wrong one, Escape jumps to it, Group is disabled | `js/item-ops.js:143`, `js/selection.js:27-36` | `pruneSelection()` leaves the block when a selected item is not its member | S, low | Reproduced |
| 11 | Escape during an Option-drag copy of a block leaves an empty block that is saved and shifts "Block n" numbering | `js/layers-view.js:245` | Prune blocks inside `takeLayers` | S, very low | Reproduced |
| 12 | Selecting a block shows its hidden front member | `js/selection.js:41-43` | Check out the front visible member | S, low | Reproduced |
| 13 | The panel's × on a layer shows a hidden neighbour, undo does not hide it again, and the Delete key behaves differently | `js/layers.js:115-118` | Route × through the same code as Delete (see module move D) | S-M, low-medium | Reproduced |
| 14 | Pressing a point or a kerning gap without dragging adds an empty undo step; 60 clicks push out all history | `js/handles.js:158,172` | Push on the first movement | S, low | Reproduced |
| 15 | A number field scrub that gets `pointercancel` stays attached, and hovering later changes the value | `js/controls.js:17-45` | Clean up on cancel; ignore moves with no button held | S, low | Read |
| 16 | A crafted font's axis tag is put into the markup unescaped. The user must load that font, but the page holds all saved work | `js/field-fonts.js:39-40` | `escHtml(a.tag)`, and escape `'` too | S, none | Reproduced (string level) |
| 17 | Safari trackpad pinch probably zooms the page, not the canvas: only ctrl+wheel is handled | `js/viewport.js:26-38` | Handle `gesturestart` and `gesturechange` | S, low | Read, needs a Safari check |
| 18 | Point undo steps still carry and restore the ruler guides, bypassing `paneGuides()`. Harmless today | `js/handles.js:60,94,99` | Drop guides from point steps; rewrite the one test that expects it | S, low | Read |

## 3. Performance

Browser measurements, median milliseconds per call:

| Case | 1 layer, 9 letters | 6 layers, 9 letters | 1 long layer, 286 letters (plus 5 short) |
|---|---|---|---|
| Idle redraw | 2.0 | 1.6 | 49.8 |
| Point drag frame | 1.2 | 1.3 | 28.4 |
| Idle redraw, Plane open | | 2.4 | 92.5 |
| Point drag frame, Plane open | | 1.9 | 73.1 |
| Pointer hover, Plane open (closed: 0.1) | | 0.2 | 8.7 |
| Arrow-moving 5 selected layers | | 7.7 | |

Other numbers: parsing Georgia 6 ms; building the SVG for the long text 75 ms (633 KB).

| # | Problem | Where | Fix | Effort, risk | Checked |
|---|---|---|---|---|---|
| 19 | Moving free layers other than the working one rebuilds and curve-fits each of them every frame, because the cache key keeps `x,y`. A free layer's shape does not depend on position. In node: 10.5 ms per frame against 3.3 ms with the fix | `js/layers-view.js:41-44` | Leave `x,y` out of the key for every record | S, low | Reproduced, measured |
| 20 | With Plane open the flat pane refits curves on every hover move and frame, with no cache | `js/editor.js:28-34` | Cache by layer and path; stay rough while dragging | S, low | Measured (browser) |
| 21 | Kerning drags and typing fit curves on every event, about doubling the frame (node: 30 against 14 ms at 300 letters) | `js/render.js:40` | Stay rough during the gesture, refine after it | S-M, low | Measured (node) |
| 22 | A cache miss in `layerShape` fits curves twice, and fits them even mid-drag | `js/layers-view.js:71-76` | Reuse `geo.d`; refit later if rough | S, low | Reproduced |
| 23 | Shape caches never drop deleted layers, roughly 1-2 MB each at 21 letters; every copy and Option-drag adds some | `js/layers-view.js:5`, `js/bend.js:7`, `js/block.js:24` | Evict ids that no longer exist | S, low | Reproduced |
| 24 | Picking an installed face hashes the whole file once per library entry: 50 entries and a 20 MB face block for about 1 s | `js/local-fonts.js:126` | Hash once | S, none | Measured (node) |
| 25 | Export builds the SVG 2-3 times per click (75 ms each for the long text) | `js/export.js:72-93` | Build once | S, none | Read, measured |
| 26 | Smaller: text assembly grows quadratically (`concat` per letter, 106 against 3 ms at 3000 letters); a point drag redoes text layout each frame | `js/layout.js:113`, `js/render.js:8-42` | `push` (S, none). Cache the flat outlines while only the warp changes (M, medium) | S and M | Measured (node) |
| 27 | Startup parses every font that any saved state uses, and retries broken files each time | `js/font-store.js:226-239` | Parse on demand | M, medium | Read |

## 4. Junk

All S and very low risk.

- Never called: `isMember` (`js/block.js:12`), `hostBlock` (`js/bend.js:88`), `activePane`
  (`js/panes.js:16`), `orderLayer` (`js/layers.js:122`).
- Used only by a test: `orderLayerAction` (`js/layers-panel.js:113`). The `'order'` undo branch
  (`js/layers.js:164-166`) is unreachable.
- Duplicates: `pointInPolygon` (`js/leading.js:41`) and `pointInside`; `gfEsc`
  (`js/google-catalog.js:92`) and `escHtml`; `bez` (`js/geometry.js:5`) and `bezAt`; the edge
  sampling in `frameBounds` and `bendBounds`.
- Unused: `corner` parameter of `sizeSession` (`js/resize.js:85`); `id="libDetails"` and class
  `gfcyr` in `index.html`; field `p` in `data/google-fonts.json` (8.5 KB the browser never reads).
- `typeof fn === 'function'` guards that exist only because tests load some of the files. After a
  rename they would silently skip work, for example `settleLayers()` inside `packState()`.

Checked and clean: no duplicate global names across 52 files, no load-order faults, no unused CSS
classes or variables, no unused files or assets.

## 5. Module structure

No file is oversized (largest 290 lines). The problems are a few misplaced responsibilities.

| | Move | Effort, risk | Verdict |
|---|---|---|---|
| A | New `js/util.js` for scattered pure helpers (`unionRect`, `pointsRect`, `pointInPolygon`, `boxPoints`, `pathOf`, `escHtml`, `sameShape`); move `snapPointToGuides` into `guide-math.js`, which claims to be pure and is not | S, very low | Do |
| B | New `js/undo.js`: stack, dispatcher and snapshots out of `handles.js`; one place that restores selection (fixes 9 and 18) | S, low | Do |
| C | Tests build their load list from `index.html`; then remove the partial-load guards | S-M, low | Do |
| D | Panel Copy and × use the same code as Cmd+D and Delete; delete the second set of functions and undo ops (fixes 13). Changes behaviour: the copy offset, and × clears the selection | M, medium | Do, with your OK on the change |
| E | Move the canvas move tool out of `layers-view.js`; `resetSelection` into `selection.js` | M, low-medium | Later, when next touched |
| F | Rename or split `block-panel.js` (it syncs much of the panel) | S, low | Leave to UI 3.0 |
| G | Folders under `js/` | M, merge conflicts | Not now |
| H | Split `render.js`; ES modules or a bundler | M-L | No. Modules would also stop the page opening from disk |

A to D stay in the logic layer. F, G and anything that restructures panel code would collide with
the UI 3.0 redesign.

## 6. Tests, docs, compatibility

- No test loads `google-dialog.js` or `main.js`; `block-panel.js` has no function executed.
- The fake fonts are rectangles, so curve flattening and the Bezier refit that SVG export relies
  on never run. Also untested: perspective math (`computeH`, `isConvex`), snapping to whole
  degrees, the screen-to-flat inverse, pulling a guide from a ruler.
- The layer test harness stubs `render` and `syncUI`, which is why faults 9-12 pass the suite.
- No test covers a failed load followed by a save. One test asserts that Clear deletes the old
  state key.
- `CLAUDE.md` is largely accurate. Wrong or broken rules: selection changes only through
  `setSelection()` (fault 9); guides only through `paneGuides()` (18); `guide-math.js` "Pure";
  the `block-panel.js` row is incomplete. A few font sizes (13px, 16px glyphs) and gaps (2, 5, 6,
  10px) fall outside the stated scales.
- `docs/superpowers/` is dated design history and mentions removed state (`S.stack`, `S.plane`).
  One line in `CLAUDE.md` saying so would help.
- Safari: apart from 7 and 17, no blocker was found in the code. It still needs a real run.

## Suggested batches

1. **Protect saved work**: 1, 2, 3, 5, 6, 8, plus `persist()` from 7.
2. **Seam faults**: 9-12, 14-18, with module move B.
3. **Speed, low risk**: 19, 20, 22-25 and the `push` fix from 26; then 21.
4. **Cleanup and structure**: section 4, moves A and C, docs fixes, missing tests.
5. **Needs a decision**: 4 (two tabs), move D with 13, backup export (7), 27 and layout caching (26).
