# Installed Fonts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Installed fonts appear in the font pickers and are copied into the library when picked.

**Architecture:** `font-library.js` merges installed families into the library's (`allFamilies()`);
`local-fonts.js` owns the browser API; `font-menu.js` is the searchable family dropdown.

**Tech Stack:** classic scripts, opentype.js 2.0.0, Local Font Access API, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-05-installed-fonts-design.md`

## Global Constraints
- Interface text is English, never the middle dot. Type 11/12/14px, weights 400 and 600. Spacing `--s1..--s5`.
- No build step, no dependencies. Bump `?v=` to 33 on every link in `index.html`.
- Save format stays `payload.v` 13. Library fonts are never removed automatically.

## Review Focus
- Prompt dismissed (empty list, state still `prompt`): the button stays usable. (Task 2)
- Font removed from the computer after listing: `blob()` rejects, message, field unchanged. (Task 2)
- Library family and installed family of one name: listed once, no repeated style. (Task 1)
- Search with spaces, other case, Cyrillic; no match says so. (Task 3)
- List arrives while typing in a field: the textarea is not rebuilt. (Task 4, browser check)

---

### Task 1: Library side
**Files:** modify `js/font-library.js`; test `tests/local-fonts.test.js`.

**Produces:** `readableCmap(buf) -> ArrayBuffer|null`, `parseFont(buf) -> Font`,
`registerFont(buf, name, accept?)` (throws `Error('rejected')` when `accept(font)` is false),
`libraryAdopt(entry, family|null, ps)` (meta `sys` keeps the computer's family name across re-reads,
`ps` lists picked faces), `var INSTALLED = []`, `allFamilies()`, styles `{local, label, weight, italic, wide}`,
`styleValue` gives `'local:'+ps`.

- [ ] Failing tests: cmap record of format 6 is dropped and a good one kept; nothing to drop gives null;
  a rejected font joins nothing; `sys` survives a second `registerFont`; merged family lists once without
  repeated styles; `pickStyle` prefers Regular over Condensed.
- [ ] Implement, run `node --test tests/`, commit.

### Task 2: Browser API
**Files:** create `js/local-fonts.js`; test `tests/local-fonts.test.js`.

**Consumes:** Task 1.
**Produces:** `localTraits(style) -> {weight, italic, wide}`, `localFamilies(faces) -> family[]`,
`matchInstance(entry, style) -> coords|null`, `hasOutlines(font) -> bool`, `var LOCAL_STATUS`
(`unsupported|prompt|loading|ready|denied|error`), `loadLocalFonts()`, `initLocalFonts()`,
`localNote() -> {text, button}`, `useLocalFace(ps) -> Promise<{id, axes}|null>`, `LOCAL_MAX = 100e6`.

- [ ] Failing tests: traits table; families grouped and ordered; empty list with state prompt/denied;
  picking stores bytes and adopts the family; variable face gives its coordinates; rejected `blob()`,
  no outlines, over `LOCAL_MAX` add nothing.
- [ ] Implement, run tests, commit.

### Task 3: Dropdown
**Files:** create `js/font-menu.js`, `css/fontmenu.css`; test `tests/font-menu.test.js`.

**Produces:** `fontMenuHTML({families, libKeys, current, query, extra}) -> string` (rows are
`button[data-value]`; headings Library and Installed; "No fonts found"),
`openFontMenu(anchor, {current, extra, onPick(value)})`, `closeFontMenu()`, `refreshFontMenu()`.

- [ ] Failing tests for sections, search, selection, escaping.
- [ ] Implement (arrows, Enter, Escape, outside press closes), run tests, commit.

### Task 4: Wiring
**Files:** `js/field-fonts.js`, `js/fonts-panel.js`, `js/main.js`, `index.html`, `CLAUDE.md`,
`tests/font-library.test.js`.

**Produces:** `resolveStyle(value) -> Promise<{id, axes}|null>`, `familyButtonHTML(label, attrs)`,
`refreshStyleRows()`; `#localOpen`, `#localInfo`.

- [ ] Update picker tests to the button; add: choosing an installed family resolves through `useLocalFace`.
- [ ] Wire, bump `?v=33`, update `CLAUDE.md`, run tests, commit.
- [ ] Verify in headless Chrome with permission granted: list loads, search, pick Helvetica and a variable
  face, reload keeps the font, typing during load keeps focus. Check refused state in the built-in browser.
