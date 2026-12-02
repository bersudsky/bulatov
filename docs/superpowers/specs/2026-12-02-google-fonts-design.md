# Google Fonts (step 3 of 3)

Date: 2026-12-02. Approved in chat ("Yes, start step 3"). Plan for step 3.

## What was checked
- Google's own CSS and font service sends browsers WOFF2 split by script; the reader cannot use it.
- The `google/fonts` repository holds TTF files. jsDelivr serves them with CORS, and a commit hash can be
  pinned (`cdn.jsdelivr.net/gh/google/fonts@<sha>/<dir>/<file>`).
- The repository tree (GitHub API) lists every file with its size; Google's metadata list has category,
  subsets and popularity. The metadata endpoint does not appear to allow browsers, so the catalog is
  generated ahead of time and bundled.

## Requirements
1. **Catalog.** `tools/build-google-catalog.py` writes `data/google-fonts.json` from the GitHub tree and the
   metadata list: family, category, subsets, popularity, folder, files, total size, license folder, and the
   pinned commit. A family with top-level variable files uses only those; otherwise its top-level static
   files. `static/` subfolders are ignored. The page loads the catalog when the dialog first opens.
2. **Dialog.** A "Google Fonts" button in the Font group opens a dialog with search, a category list and a
   Cyrillic filter. Rows show name, category, variable or style count and size, sorted by popularity, 60
   at a time with "Show more".
3. **Adding.** "Add" downloads every file of the family, all or nothing, and passes them to
   `addFontFiles()`, so they join the library and are stored like uploaded fonts. If no default font exists
   the family's Regular becomes it. Families already in the library show "In library". A download of more
   than 8 MB asks for a second press first.
4. **Failure.** No network, a missing file or a catalog that cannot load show a message in the row or the
   dialog; nothing is half-added. Opened from disk (`file://`), the catalog cannot load and the dialog says so.
5. **Disclosure.** The dialog says fonts come from the open google/fonts repository through jsDelivr, which can
   see the request, and that Google's fonts are under open licenses (OFL, Apache, UFL).

6. **Previews (added after step 3 shipped).** Each row draws the family name in its own typeface, plus
   "Привет" for families with Cyrillic. The face is a tiny sample file (`css2?family=…&text=…`) from
   Google's font service, requested once per family and only when its row scrolls into view. Google can
   see which fonts are browsed; the dialog says so. Offline, rows keep the interface font.

Not in this step: picking single styles of a static family, updating added fonts.

## Modules
`js/google-catalog.js` (loading, filtering, URLs, downloading), `js/google-dialog.js` (dialog), `data/`,
`tools/`, additions to `css/fonts.css` and `index.html`.
