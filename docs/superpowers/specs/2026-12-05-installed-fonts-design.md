# Installed fonts

Date: 2026-12-05. Approved in chat ("Yes, build it").

## Intent
Fonts installed on the computer appear in Type Warp's font pickers without adding files, and the list loads
by itself after access is allowed once.

## What was checked (headless Chrome 157, macOS)
- `queryLocalFonts()` needs a click while permission is `prompt`; once `granted` it works on page load.
  When `denied` it resolves with an empty list.
- 2122 faces in 330 families; the first listing takes 3 to 8 s.
- `blob()` returns one face as a plain sfnt, also for `.ttc` files.
- Every named instance of a variable font is listed as a face; all return the same file, and the face's
  style equals the instance name.
- opentype.js 2.0.0 failed on 14 of 304 sampled faces. Those with a format 6 cmap subtable (Helvetica,
  Menlo, Zapfino) parse once the unsupported encoding records are dropped. Skia and a few others still fail.

## Approaches
- **Searchable dropdown in both family pickers** (picked): search, then Library, then Installed.
- Native select with two groups: less new interface, no search across 330 families.
- Separate dialog like Google Fonts: fonts would not appear in the pickers by themselves.

## Requirements
1. **Access.** A "Use installed fonts" button in the Font group (and in the dropdown) asks for access.
   With access granted the list loads on startup. A dismissed prompt returns to the button; refused access
   says how to allow it. Without the API: "Installed fonts need Chrome or Edge on a computer. Here, add
   font files, several at once."
2. **Pickers.** The family list of the default font and of a text field is a dropdown with search. Families
   in the library are listed once, under Library, and their style list includes the other installed styles.
3. **Use.** A face is read and parsed only when picked. Its bytes are saved in the library, so saved work
   survives the font being uninstalled. The save format does not change. Nothing is removed automatically.
4. **Variable fonts.** Picking a named style sets the matching axis coordinates.
5. **Refusals.** A file that cannot be parsed, has no letter outlines, or is over 100 MB shows a message
   and joins nothing.
6. **Repair.** Unsupported cmap records are skipped for any font, added or installed; stored bytes and ids
   stay those of the original file.
7. **Typing is not disturbed** when the list arrives.

## Not included
Previews of names in their own faces; moving saved work between browsers.
