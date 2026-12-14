# Type Warp

Browser tool that sets text layers on a free canvas, warps their outlines with a 4-point envelope and
a skew over it (one per free layer or block), and exports SVG/PNG.
Static site, no build step. Live at https://bersudsky.github.io/bulatov/ (GitHub Pages, `main`, repo root).

## Where things live

Open only the file for the mechanic you are changing.

| File | What it does |
|---|---|
| `index.html` | Markup only. Load order of scripts matters. |
| `js/state.js` | Settings object `S`, defaults, canvas `view`. Loaded first. |
| `js/icons.js` | `icon(name, cls)`: Lucide symbols from the inline sprite in `index.html` (`tools/build-icons.py`). Converge, Group and the block alignment icons (`block-left`, `block-center`, `block-right`) are the owner's own drawings with their own `viewBox` in `tools/icons.json`; Group is a plain group, Block is auto layout. |
| `js/messages.js` | The message line above the island: `readout()` for drag values, `showMessage()` for notes and errors (storage notes echo there). |
| `js/popover.js` | One open menu or popover at a time (View, zoom, Export): open, close, a press outside closes it. |
| `js/util.js` | Pure helpers used everywhere: rectangles, polygons, Bezier point, path strings, `escHtml()`. |
| `js/color-math.js` | Hex, RGB, HSV, HSL, opacity (`opacityOf()`), WCAG contrast, the 4.5:1 boundary of the picker, the ink for words on the canvas (`stageInk()`). Pure. |
| `js/colors.js` | Background and text colour rows (swatch, hex, opacity), `setColor()`, `setInkOpacity()`, picker targets, palette for canvas chrome (`chrome()`). |
| `js/color-picker.js` | The colour picker popover: square, hue, opacity, eyedropper, Hex/RGB/HSL fields; one undo step per gesture. |
| `js/layers.js` | Layer records, the working one checked out into `S`, structure changes, reset. |
| `js/undo.js` | The undo and redo stacks, every kind of snapshot and its counter, restoring a step, value steps. |
| `js/selection-math.js` | Toggling a selection, rectangle hits. Pure. |
| `js/escape.js` | `escapeAction()`: what one press of Escape leaves (menu, typing, Kern, tool, split view, guide, block, selection). Pure. |
| `js/selection.js` | What is selected (none, one, several items), the block stepped into, the focused layer. |
| `js/block-math.js` | Block arithmetic: places of members, bounds, nesting (chains, levels, `fixParents()`), list order of members, drag plan. Pure. |
| `js/block.js` | Block records: members, measuring, auto layout, group, ungroup, join, place, undo step. |
| `js/bend.js` | A block's bend: frame, mapping of members, screen mapping for tools, whose points are shown. |
| `js/editor.js` | The flat editor of one item: pane roles, what each pane draws, open, close, follow the selection. |
| `js/geometry.js` | Envelope math: four corners (bilinear, or homography in Converging mode), skew over them, `warpUV()`. |
| `js/font-library.js` | Registry of parsed fonts (`FONTS`), the library index (`LIB`), families and styles, metrics per font, `fontFor(line)`. |
| `js/metrics.js` | Cap height, x-height, ascender, descender; Vertical trim frame. |
| `js/layout.js` | Text fields and wrapped rows, Line height, Leading, kerning, glyph outlines (`charCommands`). |
| `js/curves.js` | Refits warped polylines into Bezier curves for display and export. |
| `js/render.js` | `recompute()`, `render()`, `refit()`, `fitView()`. Letters, kerning cursor, area outline, envelope points (`hPos()`). |
| `js/markers.js` | Canvas marker styles (bend points, size handles, readout pill), `HIT_RADIUS`, `pickMarker()`. Pure. |
| `js/overlay.js` | `#overlay` above the canvas: screen coordinates, layers, pointer tools by priority. |
| `js/tools.js` | Island tools Select V, Text T, Scale K, Hand H (`TOOL`, `setTool()`): the Text tool is how a layer is added (click empty canvas) or typed in; it gives way to Select as soon as the caret is placed. |
| `js/panes.js` | Flat and bent panes while the editor is open (headers Flat and Result, close button): current and active pane, markup, divider. |
| `js/rulers.js` | Rulers, their zero point, `fitViewBox()`. |
| `js/letter-points.js` | Nodes and curve tips of the warped letters that guides stick to. |
| `js/guide-math.js` | Every guide record as a line; angles, projection, crossings, snapping of points and shifts to any guide. Pure. |
| `js/guides.js` | Ordinary and angled guides: pulled from the rulers, drawn, selected, moved, turned by angle, deleted; sticking to letter points. |
| `js/guide-popup.js` | The window of a guide: its angle, adding and deleting lines. |
| `js/guide-sets.js` | Converging sets: guides through one point, markers, the Converge button. |
| `js/leading.js` | On-canvas leading: junction zones, indicator, dragging. |
| `js/resize.js` | The focused layer's field on the canvas: its box and outline, picking it by a click. No handles: scaling is the Scale tool's. |
| `js/boxes.js` | Boxes layer: one warped outline per text field. |
| `js/caret.js` | Cursor math for typing on the canvas (pure functions). |
| `js/typing.js` | Typing on the canvas: hidden textarea, caret and selection along the warp. |
| `js/layers-view.js` | Shapes of all visible layers (others cached), hit testing and moving the selection on the canvas. |
| `js/item-ops.js` | Move, copy, paste, duplicate, delete, select all, group keys, and their undo. |
| `js/marquee.js` | Selection rectangle, Space panning, outlines of selected items (an entered block dashed, its selected member solid). |
| `js/view-toggles.js` | Points (`S.mesh`) and Boxes (`S.guides`) rows of the View menu, Shift+G, the island's Canvas / Split switch. |
| `js/view-menu.js` | The island's View menu: Points, Boxes, Rulers, Snapping, Move points vertically only. |
| `js/viewport.js` | Zoom and each pane's zoom menu, pan, keyboard shortcuts (`onKey()`), Escape (`pressEscape()`), resize. |
| `js/handles.js` | Point dragging, snapping to whole degrees, manual kerning. |
| `js/scale-math.js` | The Scale frame in screen px: eight handles, which one a press takes, the point that stays, the factor of a drag. Pure. |
| `js/scale.js` | The Scale tool: a frame with handles around the selection, shown only while Scale is on; a handle scales sizes, places and gaps about the opposite corner or side (Option: the middle), one undo step. |
| `js/export.js` | SVG and PNG export of the selection, or of all visible layers; `exportScopeLabel()` says which. |
| `js/export-popover.js` | The right panel's Export button and its popover (scope, Bounds by frame, Download SVG, PNG ×2, Copy SVG). |
| `js/controls.js` | Number scrubbing, sliders, toggles, skew, Reset all, `syncUI()`. |
| `js/reorder.js` | Drag to reorder rows of the layers and text lists, on pointer events (no native drag and drop). |
| `js/lines-panel.js` | Field size helpers: cap height in px of a field and back to its scale. |
| `js/carry-over.js` | Saves of the version tagged `before-layers`: its Plane and single block become block records. Pure. |
| `js/storage.js` | Settings persistence and migrations: artifact `window.storage` or `localStorage`. Remember, Clear, failed loads. Keys `typewarp:*`. |
| `js/font-store.js` | Font bytes in IndexedDB (old storage as fallback), the library index, `ensureFont()`, legacy migration, startup. |
| `js/tabs.js` | Tabs of the left panel (Layers, States). |
| `js/layers-panel.js` | Layers list: select, show or hide, duplicate, delete, reorder; `addLayerBelow()` (used by the Text tool and Enter). |
| `js/inspector-model.js` | What the right inspector shows for a selection: mode, its sections, shared or Mixed values, title, the contextual bar's verbs. Pure. |
| `js/inspector.js` | Right inspector: header title (a member's block name selects the block), sections by mode, shared values, Mixed placeholders. |
| `js/context-bar.js` | The contextual bar above the island: Edit text, Kern, Select block, Group, Ungroup, Copy SVG by selection. |
| `js/multi-edit.js` | Editing the field of every selected layer at once, as one undo step. |
| `js/block-panel.js` | The Block section (auto layout, gap, alignment, ungroup), greyed-out parts. |
| `js/field-fonts.js` | Family and style pickers of a text field (one family row with Mixed for a block or several layers), shared list builders, file dialog, file drop. |
| `js/font-menu.js` | The searchable family dropdown of both font pickers (Library and Installed sections, remove from library), and the plus button's add menu. |
| `js/presets.js` | Saved states and sets of four mirrored variations; miniatures of their real letters (built aside with `withStateAside()`, cached per state, never stored); Place all puts a set's four variations on the canvas. |
| `js/font.js` | Adding font files (several at once) to the library. |
| `js/split-fields.js` | Migration: a layer saved with several fields becomes one layer per field in a block. Pure. |
| `js/fonts-panel.js` | Font group: default font pickers and the library list with removal. |
| `js/google-catalog.js` | Google Fonts catalog (`data/google-fonts.json`), filtering, file URLs, downloading a family. |
| `js/google-dialog.js` | Google Fonts dialog: search, filters, list, Add. |
| `js/local-fonts.js` | Installed fonts (Local Font Access API): permission, the list, reading a picked face. |
| `js/main.js` | Startup. Loaded last. |
| `css/tokens.css` | Design tokens: the only place for raw colours, sizes, spacing, radii. Loaded first. |
| `css/*.css` | Split by area, loaded in cascade order: tokens, base, panel, inspector, lines, layers, selection, fonts, controls, states, stage, panes, overlay, guides, picker. |

`tools/build-icons.py` rebuilds the icon sprite from `tools/icons.json`.
`tools/build-google-catalog.py` regenerates `data/google-fonts.json` (run when the list should be refreshed).

Checks: `node --test tests/` (no dependencies). Not needed to run the site. Tests that need the whole app
load `appFiles()` from `tests/load.js`, which reads the script list from `index.html`.

## Docs

- `docs/product.md`: what the product does today (pieces, screen, behaviour, keys, look). Read it before
  changing behaviour; update it in the same commit when what the user sees changes.
- `docs/architecture.md`: how the code is wired (layers, selection, blocks, bends, panes, guides, fonts,
  saving, undo, caches). Read the part for the mechanic you change; keep it true.
- `docs/README.md`: which older specs still hold. `docs/superpowers/` is history, not the current code.

## Always

- Classic scripts with `defer`, one global scope, no modules, no build step. Load-time code may only use
  what an earlier file defines; startup calls belong in `main.js`.
- Saved work is never thrown away: migrate old versions in `storage.js`, keep `migrateStateShape()`
  idempotent, never write over a save that could not be read. Fonts are never deleted automatically.
- Selection, the working layer and blocks have their own rules (`docs/architecture.md`): move a block
  member through its block, touch another layer only inside `withLayer()`, edit shapes through
  `bendOwner()` / `envelope()`.
- After an edit call `settle()` or `render()`; `refit()` only on startup, applying a State, opening or
  closing the editor. While typing, `redrawInPlace()`.
- Undo: push a step only once something really changed; one step per gesture.
- After editing CSS or JS, bump `?v=` on the links in `index.html` so browsers fetch the new files.

## Rules

- Interface text is English. Never use the middle dot «·» anywhere in the UI.
- Spacing scale is `--s1..--s5` (4/8/12/16/24); vertical gaps are 8px.
- Type: Inter (variable, `@fontsource-variable/inter` from jsDelivr, system sans as fallback), 12px everywhere (`--fs`),
  weights 400 and 500 only. Section titles 12px/500 in sentence case; no uppercase, no tracked caps anywhere.
  Number fields use tabular figures. Side panels are 280px (`--panel-w`). One exception: ruler numbers are 9px/400.
- Colours come from tokens (`css/tokens.css`) or `chrome()`; no raw hex or `rgb()` in other stylesheets. Panels, island
  and popovers are dark (`--bg-panel`); fills and lines are white at low alpha over it. Blue only for selection, focus,
  checked and the one primary button; active tools, segments and list rows use the neutral `--bg-selected`.
- One control kit (`css/controls.css`): `.ctl` number field (24px, icon or short label left that scrubs, unit right,
  `.ctlgrid` puts two to a row), `.seg` segmented (words or icons), `.row` list row (28px), `.toggle` checkbox row,
  `.hbtn` icon button, `.btn` (primary, `ghost`, `danger`). Panel sections are `.sect` with an `h2.sect-h` 32px title row,
  icon actions on its right. Number fields are text inputs (`inputmode="decimal"`): decimals always with a dot.
