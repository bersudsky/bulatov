# Canvas Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** цвета, свой шрифт у каждого поля, линейки и направляющие, интерлиньяж мышью на холсте.

**Architecture:** новые механики живут в отдельных файлах `js/`. Всё новое поверх холста рисуется в `<svg id="overlay">` с `pointer-events:none`; события по-прежнему приходят на `#svg`, поэтому колесо и щипок работают без пересылки. Шрифты: реестр разобранных файлов в памяти плюс хранилище в IndexedDB, поле держит только идентификатор.

**Tech Stack:** классические скрипты без сборки и зависимостей, opentype.js 1.3.4, `node --test` (Node 26) только для проверок.

**Spec:** `docs/superpowers/specs/2026-12-01-canvas-tools-design.md`. Читать вместе с планом.

## Global Constraints

- Без сборки и модулей: классические скрипты с `defer`, общая область видимости, страница открывается с диска.
- При загрузке файл использует только то, что объявлено в нём или раньше. Стартовые вызовы в `main.js`.
- Интерфейс на английском, без «·». Отступы `--s1..--s5`, по вертикали 8px. Шрифт 11px/600, 12px, 14px; веса 400 и 600.
- Миграции сохранений только в `storage.js`, данные не удаляются. Формат `payload.v = 10`.
- В каждой задаче, меняющей CSS или JS, все `?v=` у `css/` и `js/` в `index.html` повышаются на 1.
- Новый файл в той же задаче добавляется в `index.html` и в таблицу `CLAUDE.md`.
- Комментарии в коде на русском, как в проекте.
- Коммиты локальные, в текущей ветке. Без push и без изменения `main`.

## Review Focus

1. Отмена или Escape после изменения интервала при искажённой рамке: точки и углы должны вернуться точно (задача 6).
2. Не прочитались настройки или States: очистка шрифтов не должна ничего удалить (задача 3).
3. Битый файл или woff2, назначенный полю: поле сохраняет прежний шрифт, видна ошибка (задача 3).
4. IndexedDB недоступна или запись не удалась: приложение работает, старый `typewarp:font` не удалён (задача 3).
5. Пустые поля и поля из пробелов: нет `NaN`, исключений и невозможных зон интерлиньяжа (задачи 2 и 7).

## Общая проверка в браузере

- `.claude/launch.json` (не коммитить): конфигурация `static`, `python3 -m http.server 8123`, порт 8123.
- Тестовые шрифты копируются в `tests/fonts/` (в `.gitignore`) из `/System/Library/Fonts/Supplemental/`: `Arial.ttf`, `Impact.ttf` (upm 2048) и `STIXGeneral.otf` (upm 1000). В странице: `fetch('tests/fonts/Arial.ttf').then(r=>r.arrayBuffer())`.
- Перед первой правкой сохранить эталон на нынешнем коде: в `localStorage` настройки v9 с двумя полями, переносом Shift+Enter, искажением и одним набором States, шрифт Arial. Записать `geo.d` в scratchpad. Этот же эталон проверяет миграции в задачах 1, 2, 3 и 6: после обновления `geo.d` совпадает.
- В каждой задаче: нет ошибок в консоли, `node --test tests/` проходит.

## Файлы

| Новый файл | Ответственность |
|---|---|
| `js/colors.js` | цвета и палитра служебных элементов |
| `js/font-library.js` | реестр шрифтов, шрифт поля |
| `js/font-store.js` | байты шрифтов в IndexedDB, перенос, очистка |
| `js/field-fonts.js` | выбор шрифта в блоке поля |
| `js/overlay.js` | слой поверх холста, координаты, раздача нажатий |
| `js/rulers.js` | линейки и ноль |
| `js/guides.js` | направляющие и прилипание |
| `js/leading.js` | интерлиньяж на холсте |
| `css/overlay.css` | слой, смещение кнопок зума |
| `tests/load.js`, `tests/*.test.js` | проверки чистой логики |

---

### Task 1: Проверки и цвета

**Files:** Create `tests/load.js`, `tests/colors.test.js`, `tests/migrate.test.js`, `js/colors.js`. Modify `js/state.js`, `js/render.js`, `js/export.js`, `js/controls.js`, `js/storage.js`, `js/presets.js`, `index.html`, `css/controls.css`, `css/stage.css`, `.gitignore`, `CLAUDE.md`.

**Interfaces, produces:**
- `load(files: string[], globals?: object) -> context`: выполняет файлы в одном `vm`-контексте с заглушками `document`, `window`, `localStorage`.
- `normalizeHex(str) -> '#rrggbb' | null` (3 или 6 знаков, с `#` и без).
- `isLightColor(hex) -> boolean`: `(0.2126R + 0.7152G + 0.0722B)/255 > 0.5`.
- `chrome() -> object`: все служебные цвета холста по `S.bg`; светлый и тёмный наборы берут нынешние значения из `render.js`; `handleFill` равен `S.bg`.
- `syncColorsUI()`.
- `migrateSettings(saved) -> saved` в `storage.js`: цепочка 8 → 9 → 10; ветка старых версий только при `v < 8` или без `v`.
- `migrateStateShape(st) -> st`: идемпотентна по наличию полей; вызывается из `migrateSettings` и для каждого состояния и варианта набора в `loadPresets`. Следующие задачи дописывают в неё свои поля.

- [ ] **Step 1:** снять эталон (см. «Общая проверка»).
- [ ] **Step 2:** `tests/load.js` и падающие тесты:

```js
// colors
assert.equal(normalizeHex('F4F3EF'), '#f4f3ef');
assert.equal(normalizeHex('#abc'), '#aabbcc');
assert.equal(normalizeHex('zzz'), null);
assert.equal(isLightColor('#f2f1ec'), true);
assert.equal(isLightColor('#16161a'), false);
// migrate
const a = migrateStateShape({inv:true});
assert.deepEqual([a.ink, a.bg, 'inv' in a], ['#16161a', '#f2f1ec', false]);
const b = migrateStateShape({inv:false});
assert.deepEqual([b.ink, b.bg], ['#f4f3ef', '#16161a']);
assert.deepEqual(migrateStateShape({ink:'#ff0000', bg:'#000000'}).ink, '#ff0000');
const c = migrateSettings({v:9, mode:'mesh', guides:true, track:2});
assert.deepEqual([c.v, c.mode, c.guides, c.track], [10, 'mesh', true, 2]);
```

- [ ] **Step 3:** `node --test tests/` падает: функций нет.
- [ ] **Step 4:** `S.bg='#16161a'`, `S.ink='#f4f3ef'` вместо `S.inv`. В группе View вместо Dark on light две строки Background и Text color (`<input type="color">` плюс поле HEX) и кнопка Swap colors. Неверный HEX возвращает прежнее значение. `render()` берёт цвета из `S` и `chrome()`, задаёт фон `.stage` и класс `light` по `isLightColor(S.bg)`.
- [ ] **Step 5:** экспорт: цвет `S.ink`, из PNG убрать `fillRect`.
- [ ] **Step 6:** тесты проходят. В браузере: эталон совпадает; выбор, HEX и Swap работают; на белом фоне видны сетка, точки, кнопки и HUD; State восстанавливает цвета; в SVG нет фона; у PNG в углу альфа 0.
- [ ] **Step 7:** Commit `Add background and text colors, transparent export` (вместе со спецификацией и планом).

### Task 2: Метрики и контуры по шрифту поля

**Files:** Create `js/font-library.js`, `tests/layout.test.js`. Modify `js/metrics.js`, `js/layout.js`, `js/render.js`, `js/lines-panel.js`, `js/font.js`, `js/storage.js`.

**Interfaces, produces:**
- `FONTS: {[id]: Entry}`, `Entry = {id, name, font, metrics, size}`; `DEFAULT_FONT_ID: string|null`.
- `fontId(buf: ArrayBuffer) -> string`: FNV-1a по байтам плюс длина (`crypto.subtle` не использовать: нужен запуск с диска).
- `registerFont(buf, name) -> Entry`: бросает исключение при неразборчивом файле, реестр не меняя.
- `fontFor(L) -> Entry|null`: `FONTS[L.font]`, иначе общий. `isFontMissing(L) -> boolean`.
- `computeMetrics(font) -> metrics`: чистая функция. Глобальный `METRICS` удаляется; глобальный `font` остаётся общим разобранным шрифтом.
- Ряды `lineLayout()` получают `fe: Entry|null` и `capK: number` (0.7 без метрик).
- В `L`: `font: string|null`, `fontName: string`.

- [ ] **Step 1:** падающие тесты на подставных шрифтах: A (`upm 1000`, `cap 700`) и B (`upm 2048`, `cap 1000`).

```js
// size 100, второй ряд из B, gap/space 120, vs 80%
assert.equal(rows[0].capK, 0.7);
assert.equal(rows[1].capK, 1000/2048);
assert.ok(Math.abs(rows[1].y - (120 - (1000/2048)*100*0.2)) < 1e-9);
assert.equal(fontFor({font:'нет-такого'}).id, DEFAULT_FONT_ID);
assert.equal(isFontMissing({font:'нет-такого'}), true);
// пустое поле и поле из пробелов: все rows[i].y конечны, metricExtents() не NaN
```

- [ ] **Step 2:** тесты падают.
- [ ] **Step 3:** перевести расчёты на `row.fe`: кернинг, `unitsPerEm`, `getPath`, обе ветки `metricExtents` (опорные линии и `hasDesc` по шрифту ряда), линии шрифта и замеры, `lineCapPx`, `capPxToScale`. `migrateStateShape` добавляет `font:null`.
- [ ] **Step 4:** тесты проходят; эталон `geo.d` совпадает. Через консоль зарегистрировать STIXGeneral и назначить второму полю: высота прописных в чипе, замер на холсте и Vertical trim согласованы.
- [ ] **Step 5:** Commit `Compute metrics and outlines per field font`.

### Task 3: Хранилище и выбор шрифта поля

**Files:** Create `js/font-store.js`, `js/field-fonts.js`, `tests/font-store.test.js`. Modify `js/storage.js`, `js/font.js`, `js/lines-panel.js`, `js/presets.js`, `js/main.js`, `css/lines.css`.

**Interfaces, consumes:** задача 2. **Produces:**
- `fontStore.put({id,name,size,buf}) -> Promise<boolean>` (`true`, если переживёт перезагрузку), `get(id)`, `ids()`, `remove(id)`, `clear()`, `setDefault(id)`, `getDefault()`. Указатель общего: ключ `typewarp:defaultFont`. IndexedDB: база `typewarp`, хранилище `fonts`. Запасной путь: `STORE`, ключи `typewarp:font:<id>`, лимит `MAX_B64`.
- `migrateLegacyFont() -> Promise`: `typewarp:font` → `fontStore`, становится общим; старый ключ удаляется только после `put === true` и сохранённого указателя.
- `unusedFontIds(storedIds, lines, presets, defaultId) -> string[]`: учитывает одиночные состояния и все варианты наборов.
- `setLineFont(i, id|null)`: сохраняет неокруглённую высоту прописных. `assignFontFile(i, file)`.

- [ ] **Step 1:** падающие тесты: `unusedFontIds(['a','b','c','d','e'], [{font:'a'}], [{state:{lines:[{font:'b'}]}}, {items:[{state:{lines:[{font:'c'}]}}]}], 'd')` равно `['e']`; `migrateLegacyFont` с `put`, дающим `false` или отклонённый Promise, не вызывает удаления старого ключа; с `true` вызывает.
- [ ] **Step 2:** тесты падают, затем реализовать `font-store.js`.
- [ ] **Step 3:** порядок запуска в `main.js`: настройки и States → перенос старого шрифта → загрузка всех нужных шрифтов → очистка. Очистка запускается только если и настройки, и States прочитаны без ошибок и `S.remember` включён. Тест: отклонённое чтение любого из них не вызывает `remove`.
- [ ] **Step 4:** в блоке поля `<select>`: Default font, загруженные по имени, Load file…; при отсутствии файла строка `Missing: <name>`. Файл, брошенный на `.lblock`, идёт полю и не доходит до оконного обработчика; в другое место заменяет общий. Новое поле наследует шрифт предыдущего **(решение плана, согласуется с наследованием кегля и выключки)**. Remember и Clear действуют на все файлы. Сообщения о размере и квоте сохраняются, но лимит `MAX_B64` для IndexedDB не применяется.
- [ ] **Step 5:** в браузере: эталон v9 переносится и совпадает; два шрифта переживают перезагрузку; `.txt`, назначенный полю, даёт ошибку и не меняет шрифт; при подменённом на `undefined` `indexedDB` страница работает; State с удалённым файлом показывает Missing и оживает после повторной загрузки.
- [ ] **Step 6:** Commit `Add per-field fonts stored in IndexedDB`.

### Task 4: Слой поверх холста и линейки

**Files:** Create `js/overlay.js`, `js/rulers.js`, `css/overlay.css`, `tests/rulers.test.js`. Modify `index.html`, `js/state.js`, `js/render.js`, `js/handles.js`, `js/viewport.js`, `js/controls.js`, `js/presets.js`.

**Interfaces, produces:**
- `canvasToScreen(x,y)`, `screenToCanvas(x,y)`, `overlayPoint(ev) -> {x,y}` (px от левого верхнего угла `#svg`, через `getScreenCTM`).
- `overlayLayer(order, draw(g))`, `drawOverlay()`: перерисовывает только `#overlay`; вызывается из `render()` до раннего выхода.
- `overlayTool(priority, hit(p) -> Hit|null)`; `Hit = {cursor, hover(), leave(), start(ev) -> Session}`; `Session = {move(ev), end(ev), cancel()}`.
- `overlayPointerDown(ev) -> boolean`, `overlayPointerMove(ev) -> boolean`, `overlayCancel() -> boolean` (Escape), `isInteracting() -> boolean`. Порядок в `handles.js`: линейки, точка с `data-key`, остальные инструменты по приоритету (rulers 100, guides 80, leading 60), кернинг, сдвиг холста.
- `RULER = 20`; `rulerStep(pxPerUnit, minPx=60) -> number` (1, 2, 5 × 10ⁿ, не меньше 1); `rulerZero() -> {x,y}`: `x = geo.bb.x + geo.bb.w/2`, `y = 0`, без геометрии прежнее значение.
- `fitViewBox(bounds, cw, ch, inset) -> view`; `viewCenter() -> {x,y}`: центр видимой части без линеек.
- `S.rulers = true`; исключается из `presetSnapshot()`.

- [ ] **Step 1:** падающие тесты:

```js
assert.equal(rulerStep(1), 100);
assert.equal(rulerStep(0.5), 200);
assert.equal(rulerStep(3), 20);
assert.equal(rulerStep(100), 1);
const v = fitViewBox({minX:0,minY:0,maxX:100,maxY:50}, 1000, 600, 20);
const k = 1000 / v.w;                       // экранных px в единице
assert.ok(Math.abs((50 - v.x)*k - 510) < 1e-6);   // центр между линейкой и краем
assert.ok(Math.abs((25 - v.y)*k - 310) < 1e-6);
```

- [ ] **Step 2:** тесты падают, затем реализовать слой, линейки, `fitViewBox`, центр зума.
- [ ] **Step 3:** галочка Rulers в View; Shift+R по `ev.code === 'KeyR'`, не в полях ввода; кнопки зума опускаются ниже линейки.
- [ ] **Step 4:** в браузере: деления следуют за зумом, сдвигом и изменением окна; ноль не движется при перетаскивании точек; колесо и щипок работают над линейками; нажатие на линейку не сдвигает холст; при скрытых линейках вписывание как раньше.
- [ ] **Step 5:** Commit `Add canvas overlay and rulers`.

### Task 5: Направляющие и прилипание

**Files:** Create `js/guides.js`, `tests/guides.test.js`. Modify `js/state.js`, `js/handles.js`, `js/viewport.js`, `js/presets.js`, `js/controls.js`.

**Interfaces, consumes:** задача 4. **Produces:**
- `S.rulerGuides = [{id, axis:'x'|'y', pos:int}]`: `axis:'y'` горизонтальная (из верхней линейки), `'x'` вертикальная; `pos` от `rulerZero()`. Исключается из `presetSnapshot()`, переживает Reset all, `migrateStateShape` его в состояния не добавляет.
- `snapPointToGuides(pt, guides, zero, tol, allow:{x,y}) -> {x, y, sx, sy}`: ближайшая в пределах `tol` по каждой оси.
- `undoSnapshot() -> string`, `pushUndo(snap?)`, `restoreSnapshot(snap)` в `handles.js`. Снимок: `h`, `prev` (копия `PREV`), `kern`, `spacing` (`gap`, `space` по полям), `guides`. `kern` и `spacing` применяются только при совпадении числа полей; `PREV = prev` восстанавливается вместе с `h`, иначе `recompute()` повторно пересчитает уже возвращённые точки.
- `deleteSelectedGuide() -> boolean`.

- [ ] **Step 1:** падающие тесты (`zero {x:100,y:0}`, направляющие `x:10`, `y:50`, `tol 6`):

```js
assert.deepEqual(snap({x:113,y:47}, {x:true,y:true}),  {x:110,y:50,sx:true,sy:true});
assert.deepEqual(snap({x:120,y:47}, {x:true,y:true}),  {x:120,y:50,sx:false,sy:true});
assert.deepEqual(snap({x:113,y:47}, {x:false,y:true}), {x:113,y:50,sx:false,sy:true});
// отмена: snap = undoSnapshot() при PREV {w:100,h:50}; изменить S.h и PREV; restoreSnapshot(snap) возвращает и то, и другое
```

- [ ] **Step 2:** тесты падают, затем реализовать: вытягивание из линейки, перетаскивание (зона ±4 px, целые px, координата рядом с курсором и в HUD), удаление отпусканием на своей линейке, выделение, Delete и Backspace вне полей ввода, снятие Escape и кликом мимо. Шаг отмены записывается только если что-то изменилось. Направляющие скрыты и неактивны при `S.rulers=false`.
- [ ] **Step 3:** прилипание в `pointermove` точек: расстояние от позиции курсора (до расчёта угла) не больше `6*unitsPerPx()`; сначала `snapCorner`, затем прилипшая ось заменяется; `allow` выключает заблокированную ось; условие `S.snap && S.rulers`.
- [ ] **Step 4:** в браузере: все пункты шага 2, прилипание всех 12 точек, отмена создания, переноса и удаления, State не трогает направляющие, в SVG их нет, перезагрузка их сохраняет.
- [ ] **Step 5:** Commit `Add draggable guides with point snapping`.

### Task 6: Отдельный интервал на каждом стыке

**Files:** Modify `js/layout.js`, `js/controls.js`, `js/lines-panel.js`, `js/storage.js`, `js/handles.js`. Test `tests/spacing.test.js`.

**Interfaces, consumes:** снимок из задачи 5. **Produces:** `L.space: number` (% кегля нижнего ряда); `setAllSpacing(v)`: пишет `S.softLead` и все `L.space`.

- [ ] **Step 1:** падающие тесты:

```js
assert.deepEqual(migrateStateShape({softLead:140, lines:[{gap:90},{gap:100}]}).lines.map(l=>l.space), [140,140]);
assert.equal(migrateStateShape({lines:[{space:70}], softLead:140}).lines[0].space, 70);
// три поля, size 100, space [120,150,80], опорное первое: y рядов 0, 150, 230
// reorderLine(2,1): space и gap по позициям не изменились
// искажённые h, snapshot → изменить space, recompute → restoreSnapshot, recompute: S.h и geo.d равны исходным (до 1e-9)
```

- [ ] **Step 2:** тесты падают, затем: первый ряд поля берёт `L.space` вместо `S.softLead`; слайдер Line height через `setAllSpacing`; `reorderLine` держит `space` на позиции; новое поле получает `space = S.softLead`.
- [ ] **Step 3:** тесты проходят; эталон совпадает; слайдер ведёт себя как раньше.
- [ ] **Step 4:** Commit `Store spacing per junction`.

### Task 7: Интерлиньяж на холсте

**Files:** Create `js/leading.js`, `tests/leading.test.js`. Modify `js/render.js`, `js/lines-panel.js`.

**Interfaces, consumes:** задачи 4, 5, 6. **Produces:**
- `leadingJunctions(rows) -> [{lower:int, li:int, prop:'space'|'gap'}]` (`lower` индекс нижнего ряда; `gap` если оба ряда из одного поля).
- `leadingDirection(lower, anchorRow) -> 1|-1`: `lower > anchorRow ? 1 : -1`; `anchorRow` это первый ряд опорного поля.
- `leadingSteps(junctions, junction, anchorRow) -> int`: для `space` 1; для `gap` число стыков того же поля от опорного ряда до захваченного включительно.
- `leadingValue(start, dy, size, dir, steps, shift) -> number`: `delta = dir*dy/size*100/steps`, округление до 1 или 10; нулевая дельта возвращает `start`; результат в пределах `min(0,start) .. max(300,start)`.

- [ ] **Step 1:** падающие тесты:

```js
assert.equal(leadingValue(120, 25, 100, 1, 1, false), 145);
assert.equal(leadingValue(120, -25, 100, -1, 1, false), 145);
assert.equal(leadingValue(120, 24, 100, 1, 1, true), 140);
assert.equal(leadingValue(100, 40, 100, 1, 2, false), 120);
assert.equal(leadingValue(120, 900, 100, 1, 1, false), 300);
assert.equal(leadingValue(400, 0.1, 100, 1, 1, false), 400);
assert.equal(leadingValue(400, -10, 100, 1, 1, false), 390);
// стыки полей ['A\nB\nC', '', 'D']: prop gap,gap,space,space
// leadingSteps для второго стыка поля A при anchorRow 0 равен 2; при опорном 'D' для первого стыка равен 2
```

- [ ] **Step 2:** тесты падают, затем реализовать чистые функции.
- [ ] **Step 3:** инструмент `overlayTool(60, …)`. Зона: между `y` верхнего ряда и `y - capK*size*vs` нижнего по всей ширине `geo.bb`, обе кромки по 33 точки через `warpUV`; уже 8 экранных px или наезд: 8 px вокруг средней линии. Попадание: точка в многоугольнике. Пересечение зон: ближайшая к курсору средняя линия. Нет `geo.bb` или `S.kernMode`: инструмент молчит.
- [ ] **Step 4:** вид при наведении: изогнутый пунктир по середине зоны, ручка в центре, подпись `<значение>%` и `<просвет> px` двумя элементами; курсор `ns-resize`; для `gap` подсвечены все стыки поля.
- [ ] **Step 5:** перетаскивание: на старте снимок, `dir`, `steps` и местный вертикальный масштаб искажения в точке захвата (по модулю; меньше 0.2 или не конечен: 1); `dy` курсора в единицах холста делится на него. Только `render()`, без `refit()`. `isInteracting()` отключает подгонку кривых в `recompute()`. Чип Leading обновляется без перестройки панели; после отмены тоже. Escape: `restoreSnapshot`; отпускание: `pushUndo(snap)`, если значение изменилось.
- [ ] **Step 6:** в браузере: всё из раздела «Проверка» спецификации про интерлиньяж; без искажения захваченный стык идёт за курсором с точностью до шага в обе стороны, включая второй перенос; `view` до и после равен; после Cmd+Z и Escape при искажении `S.h` и `geo.d` исходные; пустые поля без ошибок.
- [ ] **Step 7:** Commit `Add on-canvas leading control`.

### Task 8: Общая проверка и документация

**Files:** Modify `CLAUDE.md`, `index.html`.

- [ ] **Step 1:** `node --test tests/` проходит.
- [ ] **Step 2:** пройти раздел «Проверка» спецификации и пять пунктов Review Focus; отдельно открыть `index.html` с диска.
- [ ] **Step 3:** таблица в `CLAUDE.md` полная, дописана команда проверок и правило про `PREV` в снимках отмены.
- [ ] **Step 4:** Commit `Document canvas tools`.
