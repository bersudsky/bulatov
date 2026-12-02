# Font library and styles (step 1 of 3)

Date: 2026-12-02. Approved in chat ("Yes, that order"). This file is also the plan for step 1.
Steps 2 (opentype.js 2.0.0, variable fonts) and 3 (Google Fonts) get their own notes.

## Why
Fonts can only be loaded one at a time, through the top block or a field, and an unused font is
deleted at startup. The user wants to load fonts once, keep them, and pick them from storage, with a
choice of style (Regular, Bold Italic, ...).

## Requirements
1. **Library.** Every font added anywhere (top block, a field's Load, drop) goes into a library that
   survives reloads. It is kept until the user removes it. The startup cleanup is removed.
2. **Several files at once** in the top block, a field's Load, and by drop. All are added to the library.
   The Regular-like one (weight nearest 400, not italic) becomes the default font (top block) or the
   field's font (Load).
3. **Pickers.** The top block and every field get a family list and, when the family has two or more
   styles, a style list. A field's family list starts with "Default font". Changing the family keeps
   the style that is closest in weight and slant. Choosing a style stores that style's font id in
   `L.font`; saved states need no migration.
4. **Library list.** A collapsed "Library" section lists families with their style counts. Remove
   takes two presses. A family that holds the default font cannot be removed. Fonts used by fields
   or saved states are marked in use; removing one makes those fields show "Missing" as before.
5. **Index.** The library is an index of metadata (`typewarp:library`) next to the font bytes.
   Only fonts that fields or the default need are parsed at startup; others are parsed when picked.
   Fonts stored by older versions but missing from the index are added to it at startup (parsed once).
6. Without Remember, the library lives until reload. Clear removes the library with the fonts.

Not in this step: variable fonts (one style is shown for them), woff2, Google Fonts.

## Modules
`js/font-library.js` gets metadata and pure grouping. `js/font-store.js` gets the index and loses the
cleanup. `js/font.js` adds files. `js/fonts-panel.js` (new) renders the default pickers and the library.
`js/field-fonts.js` renders and handles a field's pickers. `css/fonts.css` (new).
