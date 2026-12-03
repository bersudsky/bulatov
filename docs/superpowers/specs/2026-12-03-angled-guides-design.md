# Type Warp: angled and converging guides

Date: 2026-12-03. Status: approved and built. Built on `claude/project-continuation-edd617` (layers).

**(my call)** marks a decision that was not discussed. Check those first.

## Intent

Guides today are only horizontal or vertical. The composition needs guides at any angle, and sets of
guides that meet at one point, that behave like the existing ones: things stick to them, they are saved
and they can be undone.

Not in scope: tying guides to the envelope or distorting it from a set, guides in saved States, guides
per layer, guides in export, locking guides, typing coordinates for a meeting point.

Failure even if it works: lost existing guides, a second behaviour for old guides, one large file.

## Approaches

- **A (chosen).** One line math under every guide; today's records stay as they are, new shapes sit
  beside them. Old settings load untouched. Cost: three record shapes.
- **B.** Rewrite all guides into one format. Tidier data, but needs a conversion of saved settings.
- **C.** A separate tool beside the old one. Selecting, undo and snapping written twice.

## What the user gets

### Angled guides

- Pulled from a ruler as today: flat from the top one, upright from the left one.
- **Click** a guide (press and release without moving 3 px): it is selected and a small window opens
  beside the pointer. **Drag**: it moves without turning, and no window opens.

```
  Angle [ 32 ] °
  Delete
```

- 0° is flat, positive rises to the right, upright is 90°. Values wrap into 0 to 180 (−30 becomes 150),
  two decimals at most. **(my call: wrapping, decimals)**
- The guide turns around the spot that was clicked. Enter or leaving the field applies; arrow up and
  down step 1°, with Shift 10°, applied at once. Escape or a press elsewhere closes the window.
  **(my call)**
- A guide set back to 0° or 90° becomes an ordinary guide again. **(my call)**
- Delete with the window's button, the Delete key, or by dropping the guide on a ruler. An ordinary guide
  is deleted on its own ruler, as today; an angled one on either. **(my call)**

### Converging sets

- A canvas button **Converge** next to Points and Boxes adds a set: a meeting point at the middle of
  the view and two lines at 20° and 160°. If rulers are off, it turns them on. **(my call: name,
  place of the point, angles)**
- Each line runs across the whole canvas through the meeting point and carries a round **marker**.
  The meeting point is a diamond.

```
        ╲                 ╱
         ●  marker       ●
           ╲           ╱
             ╲  40°  ╱
               ╲   ╱
                 ◆   meeting point
               ╱   ╲
```

- Drag a marker, or the line itself: that line turns around the meeting point. The readout shows its
  angle and the angle to the nearest other line of the set.
- Drag the diamond: the whole set moves. It may sit far outside the lettering; zoom out to place it.
- A marker stays where it was last dragged along its line (at first 120 screen px from the point). When
  that spot is off screen, it moves in along its own side of the line; when the meeting point is off
  screen too, it sits in the middle of the visible part, so the line can still be turned. Changed after
  review: always using the middle piled the markers onto the point when zoomed in. **(my call)**
- Click a line or marker for the window: **Angle**, **Add line**, **Delete line**, **Delete set**.
  A new line goes halfway between the chosen one and the next line counterclockwise, and becomes the
  chosen one. **(my call: where it goes)**
- Click the diamond: the window has **Add line** and **Delete set**. **(my call)**
- Delete key removes the selected line, or the whole set when the diamond is selected. A set left with
  one line becomes an ordinary angled guide through the same point. Sets are not deleted by dropping
  them on a ruler, so that a far meeting point is never lost by accident. **(my call)**

## Sticking

All of it works only with **Snapping** on and rulers shown, within 6 screen px, as today.

A **crossing** is where any two guide lines intersect, including meeting points.

| What is dragged | Sticks to, first match wins |
|---|---|
| Envelope point | a crossing; then the nearer of an angled line (shortest way onto it) or ordinary guides (per axis, as today) |
| Layer | a snap point of the layer onto a crossing; then onto the nearer of an angled line or ordinary guides and the ruler zero |
| Guide moved without turning | a letter point, so the line passes through it |
| Marker (turning a line) | a letter point, so the line passes through it; otherwise whole degrees |
| Meeting point | a letter point; then a crossing of other guides; then a line of another guide |

- Letter points are those of the selected layer. For an angled line the tips of curves are measured
  square to that line, so a round letter can touch it.
- With a locked direction (Shift, or Move points vertically only) the point slides along its allowed
  direction until it meets the line; the locked coordinate never changes.
- A guide still beats whole-degree corner snapping, as today.

## Data

`S.rulerGuides` stays the single list. Positions are in canvas units from the ruler zero.

- ordinary (unchanged): `{id, axis:'x'|'y', pos}`
- angled: `{id, x, y, angle}`, where `x, y` is the spot it turns around
- set: `{id, x, y, rays:[{id, angle, grip}]}`, `grip` is the signed distance of the marker from the point

Because it is one list, undo (`guideSnapshot()`), Reset all, saving and the exclusion from saved States
keep working. Existing records are not converted, so the saved format version stays 11. **(my call)**
One action is one undo step: a drag, an applied angle, Add line, a deletion, a new set. A drag that ends
where it began leaves no step.

## Code

| File | Holds |
|---|---|
| `js/guide-math.js` (new) | pure: records to lines, angles, projection, crossings, point and shift snapping |
| `js/guides.js` | pulling, drawing, selecting, moving, turning and deleting guides |
| `js/guide-sets.js` (new) | Converge button, markers, meeting point, adding lines |
| `js/guide-popup.js` + `css/guides.css` (new) | the window |
| `js/letter-points.js` | letter points measured square to any angle |
| `js/handles.js`, `js/layers-view.js` | use the shared snapping |

Tests in `node --test tests/` cover the math, each snapping rule, record changes, undo and loading
settings that hold only old guides. Then a check in the browser. `CLAUDE.md` gets the new rows and
`index.html` a new `?v=`.

## Left to the builder

Sizes and colors of markers and the window (follow today's guide color and the app's spacing and type
scales), function names, and how the window is positioned near the edges.
