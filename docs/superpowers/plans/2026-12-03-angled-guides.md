# Angled and Converging Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Guides at any angle and sets of guides meeting at one point, with snapping, saving and undo.

**Architecture:** `S.rulerGuides` stays the single list with three record shapes. A pure module turns every
record into a line; all snapping works on lines and their crossings. The window and the sets are separate files.

**Tech Stack:** classic browser scripts, `node --test tests/`.

**Spec:** `docs/superpowers/specs/2026-12-03-angled-guides-design.md`

## Global Constraints

- Interface text English, never «·». Spacing `--s1..--s5`; type 11px/600 uppercase, 12px, 14px; weights 400/600.
- Classic `defer` scripts, load-time code uses only earlier files. Bump `?v=` to 21.
- Snapping tolerance 6 screen px; only with `S.snap` and `S.rulers`.
- Angles: 0 flat, positive rises to the right, stored in [0,180), two decimals.
- Saved format stays `v: 11`; old `{id, axis, pos}` records are never converted.

## Review Focus

1. Meeting point far off screen: lines still drawn and grabbable, marker on the visible part (Task 3).
2. Parallel or identical lines: no crossing, no NaN (Task 1).
3. Settings with only old guides, and mixed lists reaching old per-axis code (`layerSnapTargets`) (Task 4).
4. Empty or non-numeric text in the angle field: record unchanged, no undo step (Task 2).
5. Undo, Delete or rulers off while the window is open: window closes, no stale edit (Task 2).

---

### Task 1: Line math and snapping

**Files:** create `js/guide-math.js`, `tests/guide-math.test.js`; modify `js/letter-points.js`.

**Produces:**
- `normAngle(deg)`; `dirOf(angle) -> {x,y}` (y down; exact at 0 and 90); `angleTo(from, to) -> deg`
- `guideLines(guides, zero) -> [{id, ray, plain, angle, x, y, dx, dy}]` (`ray` null unless a set line)
- `projectOnLine(p, line) -> {x, y, d}`; `crossings(lines) -> [{x,y}]`; `nearestPoint(p, points, tol)`
- `snapToGuides(p, guides, zero, tol, allow) -> {x,y,sx,sy}`: crossing (both axes allowed), else the nearer
  of an angled line and `snapPointToGuides` (guides.js)
- `shiftToCrossing(points, crossings, tol) -> {dx,dy,d}|null`; `shiftToLines(points, lines, tol, allow) -> {dx,dy,d}|null`
- `letterPointsAt(subs, warped, angle) -> points` (nodes and tips square to a line at `angle`)

- [ ] Tests: `normAngle(-30)===150`, `normAngle(180)===0`, `normAngle(32.456)===32.46`; a 45° line through
  (0,0) projects (10,0) to (5,-5); parallel lines give no crossing; two rays of a set cross at its point;
  `snapToGuides` prefers a crossing, projects onto an angled line, with `{x:false,y:true}` keeps x and moves y,
  ignores lines beyond tol; `shiftToLines` with one axis locked changes only the other; the tip of an arc
  measured at 30° lies farther along the 30° normal than any node.
- [ ] Run, see them fail; implement; run, pass; commit.

### Task 2: Angled guides and the angle window

**Files:** modify `js/guides.js`, `js/handles.js` (undo closes the window), `index.html`, test file lists;
create `js/guide-popup.js`, `css/guides.css`, `tests/guide-angle.test.js`.

**Consumes:** Task 1.

**Produces:**
- `guideById(id)`; `guideAt(p) -> {g, ray}|null`; globals `guideSel`, `guideRay`
- `setGuideAngle(g, rayId, angle, pivot)` mutates the record (0/90 become `{id,axis,pos}`)
- `commitGuideAngle(g, rayId, text, pivot) -> bool` pushes one `guideSnapshot()` step if changed
- `moveGuideSession(hit, ev)`: under 3 px is a click (selects, opens window), else moves
- `openGuidePopup(target, screenPoint)` with `target={gid, ray, pivot}`; `closeGuidePopup(commit)`
- `guideReadout(text)`; deletion `deleteSelectedGuide()`

- [ ] Tests: setting 32 on `{axis:'y',pos:50}` at pivot x=10 gives `{id,x:10,y:50,angle:32}`; setting 0 gives
  `{id,axis:'y',pos:50}` back; `''` and `'abc'` change nothing and push no step; undo restores; a drag moves an
  angled guide without turning it and sticks it to a letter point; release on either ruler deletes it; a
  press without movement leaves records and `UNDO` untouched.
- [ ] Fail; implement; pass; commit. The window is `div#guidePop.gpop` inside `.stage`, input `#guideAngle`
  not autofocused; Enter/blur apply; arrows step 1, Shift 10; Escape discards; outside press commits and closes;
  an `overlayLayer` closes it when its guide is gone or rulers are off.

### Task 3: Converging sets

**Files:** create `js/guide-sets.js`, `tests/guide-sets.test.js`; modify `index.html` (`#btnConverge` after Boxes),
`js/guides.js`, `js/guide-popup.js`.

**Produces:**
- `addGuideSet()`: point at `viewCenter()`, rays 20 and 160, `grip = 120*unitsPerPx()`; turns rulers on
- `markerPoint(g, ray) -> screen point|null` (at grip if on screen, else middle of the visible part)
- `turnSession(g, rayId, ev, byMarker)`, `pointSession(g, ev)`
- `addRay(g, rayId|null)` (halfway to next counterclockwise; null splits the widest gap); `removeRay(g, rayId)`
  (one ray left: record becomes angled); `rayGap(g, rayId)`

- [ ] Tests: new set shape and one undo step; `addRay` on ray 20 gives 90; removing to one ray gives
  `{id,x,y,angle}`; turning by marker rounds to whole degrees with Snapping, passes exactly through a letter
  point near the cursor, and keeps grip on the cursor's side; dragging the point moves it, sticks to a letter
  point, then a crossing, then a line; a point at (-100000, 500) still yields a marker inside the canvas and
  `guideAt` hits its line; Delete on the diamond removes the set; drop on a ruler does not.
- [ ] Fail; implement; pass; commit.

### Task 4: Snapping of envelope points and layers; docs

**Files:** modify `js/handles.js`, `js/layers-view.js`, `CLAUDE.md`, `index.html` (`?v=21`);
test `tests/guide-snapping.test.js`.

**Produces:** `layerGuideShift(points, tol, allow) -> {dx,dy}`: crossing, else nearer of angled line or
`layerSnap` with plain guides and zero.

- [ ] Tests: `layerSnapTargets()` with a mixed list holds only plain guides and zero; a layer point lands on a
  45° line and on a crossing; a locked move changes one axis; settings holding only old guides pass
  `migrateSettings` unchanged and still snap.
- [ ] Fail; implement; `node --test tests/` all pass; commit.

### Task 5: Verify

- [ ] Browser check on a local server: pull, click, type angle, drag, delete, undo; Converge, markers, Add line,
  far meeting point; envelope point and layer sticking; reload keeps guides; no console errors.
- [ ] One Opus reviewer over the branch diff from `claude/project-continuation-edd617`; fix findings.
