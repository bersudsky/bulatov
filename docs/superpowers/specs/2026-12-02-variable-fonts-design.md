# Variable fonts (step 2 of 3)

Date: 2026-12-02. Approved in chat ("Go to step 2"). Plan for step 2; step 3 is Google Fonts.

## Why
Many fonts, including most popular Google fonts, are one file with all weights. opentype.js 1.3.4 shows
only their default style. opentype.js 2.0.0 reads the variation tables (checked in its source and
documentation; cdnjs only has 1.3.4, so the page loads 2.0.0 from jsDelivr, pinned).

## Requirements
1. **Reader.** `index.html` loads `opentype.js@2.0.0` from jsDelivr. Static fonts render as before.
2. **Axes.** A font entry records its axes (`tag, name, min, def, max`) and named instances. The
   library index stores them. Older index entries without `axes` are re-read once at startup.
3. **Styles.** A variable font contributes one style per named instance to its family's style list.
   Choosing one sets `L.font` and `L.axes` (coordinates). No named instances: one style.
4. **Axis controls.** A field and the default font get a row of number chips (up to six axes: wght,
   wdth, slnt, ital, opsz first). Values are clamped to the axis range. A value that matches no
   instance shows "Custom" in the style list.
5. **Axes in state.** `L.axes` belongs to the field and is saved with states. The default font's
   axes are stored beside the default pointer (`typewarp:defaultAxes`), not in `S`, because states do
   not carry the default font. Changing the default font resets its axes.
6. **Layout.** Every glyph of a variable font is measured and drawn with the field's full
   coordinates (the reader mutates a shared glyph's advance), so two fields with one file and
   different weights never affect each other.
7. Cap height and other metrics stay measured at the default coordinates.

Not in this step: Google Fonts, an axis slider on the canvas.

## Modules
`font-library.js` (axes, instances, style values), `layout.js` (coordinates per row), `field-fonts.js`
and `fonts-panel.js` (style values, axis chips), `font-store.js` (default axes, rescan).
