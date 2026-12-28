// Field Guide's web half. Runs in Root.html, the document every game page iframe sits in. Draws a floating window
// over all of them that shows the Survival Log Database and can be dragged by its title bar and resized from any edge
// or corner, puts a button in the HUD's tool column built like the game's buttons there, adds a Field Guide app to
// the phone's home screen, and on the hotkey opens the page for whatever the pointer is over. Exiled's Toolkit's page
// API (window.ExiledToolkit, through its ready queue) places the HUD button, watches the game's pages, sends the
// messages to the plugin ("slmod|fieldguide|<verb>"), adds the styles and draws the window at the UI size. The script
// is driven by window.__slfieldguide.
(function () {
  if (window.__slfieldguide) return;

  var PREFIX = 'slmod|fieldguide|';
  var HUD_ID = 'fg-hud-btn';
  // The guide's place in the HUD's tool column when Exiled's Toolkit lays it out in columns of four.
  var DOCK_ORDER = 21;
  var PHONE_APP_CLASS = 'fg-app';
  var PHONE_VIEW_CLASS = 'fg-phone';
  var PHONE_STYLE_ID = 'fg-phone-style';
  var PHONE_PAGE = /PhoneSMS\.html/;
  var CHASE_FRAMES = 120;
  var MIN_W = 0.15;
  var MIN_H = 0.2;
  // The site's text size in the window, in percent (TextSize.cs).
  var TEXT_MIN = 50;
  var TEXT_MAX = 150;
  var TEXT_STEP = 10;
  // The site shows only its name and search box in a frame with this name, since the window has its own Home.
  var FRAME_NAME = 'field-guide';
  var PHONE_FRAME_NAME = 'field-guide-phone';
  var GRIPS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // An open book, drawn on the 24-unit grid the game's HUD icons use; filled, holes by the even-odd rule.
  var BOOK_FILL = 'M2 4h7c1.2 0 2.3.5 3 1.3.7-.8 1.8-1.3 3-1.3h7v15h-7c-1.1 0-2 .9-2 2h-2c0-1.1-.9-2-2-2H2V4zm2 2v11h5c.7 0 1.4.2 2 .5V7.5c0-.8-.7-1.5-1.5-1.5H4zm9 1.5v10c.6-.3 1.3-.5 2-.5h5V6h-5.5c-.8 0-1.5.7-1.5 1.5z';
  // The same book as two strokes, for the phone's app icons, which are drawn in outline.
  var BOOK_STROKES = ['M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z', 'M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z'];
  // The window buttons, drawn on a 10-unit grid the way a desktop window draws them.
  var ICONS = {
    home: 'M1 5.2L5 1.5l4 3.7M2.2 4.4v4.1h5.6V4.4',
    back: 'M6.5 1.5L3 5l3.5 3.5',
    minimize: 'M1.5 8.5h7',
    maximize: 'M1.5 1.5h7v7h-7z',
    restore: 'M3.5 1.5h5v5M1.5 3.5h5v5h-5z',
    expand: 'M6 1.5h2.5V4M8.5 1.5L5.5 4.5M4 8.5H1.5V6M1.5 8.5l3-3'
  };
  // The title bar's height with the window's border, which is all a minimized window keeps.
  var BAR_PX = 22;
  // How many pages the window's Back button remembers.
  var TRAIL_MAX = 50;
  // The site names the page it is on in a message to the game's root page (src/designs/depot/Frame.astro).
  var SITE_AT = 'slfg-at|';
  // The plugin hands over the words in the game's language (Texts.cs) before its first call and whenever the language
  // changes; English stands in until then.
  var ENGLISH = {
    title: 'Field Guide', tip: 'The Survival Log Database. Hover an item, a map location or a Codex entry and press {0} to look it up',
    tipNoKey: 'The Survival Log Database',
    close: 'Close', back: 'Back', smaller: 'Smaller text', bigger: 'Larger text',
    minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore', expand: 'Open in the large window',
    needCopy: 'Source is set to Offline and there is no offline copy yet. Download it here, or set Source to Auto to read the site online.'
  };

  var view = { base: null, lang: 'en', layout: { x: 0.6, y: 0.08, w: 0.36, h: 0.8 }, textSize: 80, source: null, action: null, canDownload: false, hotkey: '/' };
  var hasView = false;
  var rect = null;
  var textSize = null;
  var ui = null;
  var drag = null;
  var isOpen = false;
  var isMaximized = false;
  var isMinimized = false;
  var path = null;
  // The pages read before this one, newest last, and whether a page the guide asked for has yet to say where it is.
  var trail = [];
  var isArriving = false;
  var phone = { isOpen: false, path: null };
  var hasReportedPageAccess = false;
  var hasReportedHudPlaced = false;
  var hasReportedPhonePlaced = false;
  // Exiled's Toolkit's page API and the HUD button it placed, once its script has run.
  var etk = null;
  var hud = null;

  function say(key) {
    var words = window.__slfieldguideWords || ENGLISH;
    var text = words[key] || ENGLISH[key] || key;

    for (var i = 1; i < arguments.length; i++) text = text.split('{' + (i - 1) + '}').join(String(arguments[i]));

    return text;
  }

  function send(message) {
    if (etk) etk.send(PREFIX, message);
  }

  function make(doc, tag, className, text) {
    var node = doc.createElement(tag);

    if (className) node.className = className;
    if (text != null) node.textContent = text;

    return node;
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
  }

  function round(value) {
    return String(Math.round(value * 10000) / 10000);
  }

  function rectText(r) {
    return [r.x, r.y, r.w, r.h].map(round).join(',');
  }

  // The live site's analytics count a visit as the Field Guide's by its utm tags; the offline copy has no analytics.
  function siteAddress(to, medium) {
    if (!view.campaign) return view.base + to;

    var joiner = to.indexOf('?') < 0 ? '?' : '&';

    return view.base + to + joiner + view.campaign + '&utm_medium=' + medium;
  }

  function homePath() {
    return '/' + view.lang + '/';
  }

  // A stroked icon in the current color, for a window button.
  function drawIcon(button, name) {
    var doc = button.ownerDocument;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    var line = doc.createElementNS(SVG_NS, 'path');

    svg.setAttribute('viewBox', '0 0 10 10');
    svg.setAttribute('class', 'fg-icon');
    line.setAttribute('d', ICONS[name]);
    svg.appendChild(line);
    button.textContent = '';
    button.appendChild(svg);
    button.setAttribute('data-icon', name);
  }

  // The site's address for the page it says it is on, without the analytics tags the guide added.
  function pageFromSite(at) {
    var parts = at.split('?');
    var kept = (parts[1] || '').split('&').filter(function (pair) { return pair && pair.indexOf('utm_') !== 0; });

    return parts[0] + (kept.length ? '?' + kept.join('&') : '');
  }

  // "slfg-at|<frame name>|<path>" from a site page, so the guide knows where the reader is when it reloads or moves
  // the page. Only plain site paths are taken.
  function onSiteMessage(e) {
    var data = e && typeof e.data === 'string' ? e.data : '';

    if (data.indexOf(SITE_AT) !== 0) return;

    var parts = data.substring(SITE_AT.length).split('|');
    var at = parts[1] || '';

    if (at.charAt(0) !== '/' || at.charAt(1) === '/') return;
    if (parts[0] === FRAME_NAME && isOpen) arrive(pageFromSite(at));
    else if (parts[0] === PHONE_FRAME_NAME && phone.screen) phone.at = pageFromSite(at);
  }

  // A page the guide asked for names itself once it loads. Any page after that is a link the reader followed.
  function arrive(at) {
    if (!isArriving && at !== path) remember(path);

    isArriving = false;
    path = at;
    renderBack();
  }

  // The go page only sends the reader on to another page, so going back to it would bring them right here again.
  function remember(at) {
    if (!at || at.indexOf('/go/') >= 0) return;

    trail.push(at);

    if (trail.length > TRAIL_MAX) trail.shift();
  }

  function goBack() {
    if (trail.length) load(trail.pop());
  }

  // ===== The window =====

  var CSS = [
    '#fg-win{position:fixed;z-index:2147483000;display:none;flex-direction:column;background:#17130f;border:1px solid #5a4d3e;border-radius:10px;overflow:hidden;font-family:"Noto Sans SC","Microsoft YaHei","PingFang SC",sans-serif}',
    '#fg-win.is-open{display:flex}',
    '.fg-bar{flex:none;display:flex;align-items:center;gap:4px;height:20px;padding:0 3px 0 9px;background:#2c251e;color:#ece6da;cursor:move;user-select:none;font-size:11px}',
    '.fg-title{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:bold;color:#ffc933;white-space:nowrap}',
    '.fg-chip{flex:none;font-size:9px;line-height:14px;color:#a9a196;background:#0f0c0a;border-radius:7px;padding:0 6px;white-space:nowrap}',
    '.fg-gap{flex:1}',
    '.fg-size{flex:none;min-width:26px;text-align:center;font-size:10px;color:#a9a196}',
    '.fg-btn{flex:none;background:#40372d;color:#ece6da;border:none;border-radius:4px;padding:0 6px;font-family:inherit;font-size:10px;line-height:16px;cursor:pointer;white-space:nowrap}',
    '.fg-btn:hover{background:#5a4d3e}',
    '.fg-btn:disabled{opacity:.45;cursor:default}',
    '.fg-btn:disabled:hover{background:#40372d}',
    '.fg-get{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;background:#ffc933;color:#17130f;font-weight:bold}',
    '.fg-get:hover{background:#ffd865}',
    '.fg-get:disabled,.fg-get:disabled:hover{background:#40372d;color:#ece6da;opacity:1}',
    '.fg-x,.fg-win-btn,.fg-win-btn:disabled:hover{background:transparent}',
    '.fg-x{font-size:14px;padding:0 5px}',
    '.fg-win-btn{padding:3px 5px;line-height:0}',
    '.fg-icon{width:10px;height:10px;fill:none;stroke:currentColor;stroke-width:1.2}',
    '#fg-win.is-min .fg-body,#fg-win.is-min .fg-grip,#fg-win.is-min .fg-gap,#fg-win.is-min .fg-get,#fg-win.is-min .fg-back,#fg-win.is-min .fg-size,#fg-win.is-max .fg-grip{display:none}',
    '#fg-win.is-min{border-radius:7px}',
    '#fg-win.is-max{border-radius:0}',
    '#fg-win.is-max .fg-bar{cursor:default}',
    '.fg-body{flex:1;position:relative;background:#17130f}',
    '.fg-frame{position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#17130f;transform-origin:0 0}',
    '.fg-empty{position:absolute;left:0;top:0;right:0;bottom:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;color:#d9cfc0;font-size:14px;line-height:1.5;text-align:center}',
    '.fg-empty .fg-get{flex:none;max-width:100%;border-radius:8px;padding:0 14px;font-size:13px;line-height:32px}',
    '.fg-body.is-empty .fg-empty{display:flex}',
    '.fg-body.is-empty .fg-frame{display:none}',
    '.fg-grip{position:absolute;z-index:2}',
    '.fg-n,.fg-s{left:10px;right:10px;height:6px;cursor:ns-resize}',
    '.fg-n{top:0}.fg-s{bottom:0}',
    '.fg-e,.fg-w{top:10px;bottom:10px;width:6px;cursor:ew-resize}',
    '.fg-e{right:0}.fg-w{left:0}',
    '.fg-ne,.fg-nw,.fg-se,.fg-sw{width:12px;height:12px}',
    '.fg-ne{top:0;right:0;cursor:nesw-resize}.fg-sw{bottom:0;left:0;cursor:nesw-resize}',
    '.fg-nw{top:0;left:0;cursor:nwse-resize}.fg-se{bottom:0;right:0;cursor:nwse-resize}',
    '#fg-shield{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483001;display:none}'
  ].join('\n');

  function build() {
    if (ui && document.body.contains(ui.root)) return;

    addStyle();

    var root = make(document, 'div');
    var bar = make(document, 'div', 'fg-bar');
    var body = make(document, 'div', 'fg-body');
    var frame = make(document, 'iframe', 'fg-frame');
    var empty = make(document, 'div', 'fg-empty');
    var shield = make(document, 'div');

    root.id = 'fg-win';
    frame.name = FRAME_NAME;
    shield.id = 'fg-shield';
    bar.appendChild(make(document, 'span', 'fg-title'));
    bar.appendChild(make(document, 'span', 'fg-chip'));
    bar.appendChild(actButton('download', 'fg-btn fg-get'));
    bar.appendChild(make(document, 'span', 'fg-gap'));
    bar.appendChild(actButton('back', 'fg-btn fg-win-btn fg-back'));
    bar.appendChild(actButton('home', 'fg-btn fg-win-btn fg-home'));
    bar.appendChild(actButton('smaller', 'fg-btn fg-smaller', 'A-'));
    bar.appendChild(make(document, 'span', 'fg-size'));
    bar.appendChild(actButton('bigger', 'fg-btn fg-bigger', 'A+'));
    bar.appendChild(actButton('minimize', 'fg-btn fg-win-btn fg-min'));
    bar.appendChild(actButton('maximize', 'fg-btn fg-win-btn fg-max'));
    bar.appendChild(actButton('close', 'fg-btn fg-x', '\u00d7'));
    empty.appendChild(make(document, 'div', 'fg-empty-text'));
    empty.appendChild(actButton('download', 'fg-btn fg-get'));
    body.appendChild(frame);
    body.appendChild(empty);
    root.appendChild(bar);
    root.appendChild(body);
    GRIPS.forEach(function (kind) {
      var grip = make(document, 'div', 'fg-grip fg-' + kind);

      grip.setAttribute('data-grip', kind);
      root.appendChild(grip);
    });

    document.body.appendChild(root);
    document.body.appendChild(shield);

    root.addEventListener('click', onClick);
    root.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', endDrag);

    ui = { root: root, bar: bar, body: body, frame: frame, shield: shield };
    path = null;
    trail = [];
    drawIcon(root.querySelector('.fg-back'), 'back');
    drawIcon(root.querySelector('.fg-home'), 'home');
    sizeWindow();
  }

  // Hands the window to Exiled's Toolkit to be drawn at the player's UI size. The window is as big as the player made
  // it, so it is never shrunk; each new size places it again. A window built before the Toolkit's script ran is
  // handed over when it runs.
  function sizeWindow() {
    if (etk && ui) etk.size(ui.root, { mod: 'FieldGuide', fit: false, onZoom: onZoom });
  }

  // The UI size the Toolkit draws the window at. Every length inside the window is multiplied by it, its place on
  // screen included, so place() divides that back out.
  function zoom() {
    var value = ui ? Number(ui.root.style.zoom) : 0;

    return value > 0 ? value : 1;
  }

  function onZoom() {
    place();
    report();
  }

  function actButton(act, className, text) {
    var node = make(document, 'button', className, text);

    node.setAttribute('data-act', act);

    return node;
  }

  // The style outlives a lost window; the Toolkit keeps one copy per id, so a rebuild does not stack another.
  function addStyle() {
    if (etk) etk.addStyle(document, 'fg-style', CSS);
  }

  function render() {
    if (!ui) return;

    var chip = ui.root.querySelector('.fg-chip');
    var gets = ui.root.querySelectorAll('.fg-get');

    ui.root.querySelector('.fg-title').textContent = say('title');
    ui.root.querySelector('.fg-x').title = say('close');
    renderWindowButtons();
    ui.root.querySelector('.fg-smaller').title = say('smaller');
    ui.root.querySelector('.fg-bigger').title = say('bigger');
    ui.root.querySelector('.fg-empty-text').textContent = say('needCopy');
    chip.textContent = view.source || '';
    chip.style.display = view.source ? '' : 'none';
    gets.forEach(function (node) {
      node.textContent = view.action || '';
      node.style.display = view.action ? '' : 'none';
      node.disabled = !view.canDownload;
    });
    ui.body.className = view.base ? 'fg-body' : 'fg-body is-empty';
    renderBack();
    scaleFrame();

    // A minimized bar is as wide as its buttons, and their text can change while it is down.
    if (isMinimized) report();
  }

  function renderBack() {
    if (ui) ui.root.querySelector('.fg-back').disabled = !trail.length;
  }

  function renderWindowButtons() {
    var min = ui.root.querySelector('.fg-min');
    var max = ui.root.querySelector('.fg-max');

    drawIcon(min, isMinimized ? 'restore' : 'minimize');
    drawIcon(max, isMaximized ? 'restore' : 'maximize');
    min.title = say(isMinimized ? 'restore' : 'minimize');
    max.title = say(isMaximized ? 'restore' : 'maximize');
    ui.root.classList[isMinimized ? 'add' : 'remove']('is-min');
    ui.root.classList[isMaximized ? 'add' : 'remove']('is-max');
  }

  // The frame is laid out larger and shrunk back to the window, so the site reflows to the size it is read at.
  function scaleFrame() {
    var scale = textSize / 100;
    var style = ui.frame.style;

    style.width = round(100 / scale) + '%';
    style.height = round(100 / scale) + '%';
    style.transform = 'scale(' + round(scale) + ')';
    ui.root.querySelector('.fg-size').textContent = textSize + '%';
  }

  function resizeText(step) {
    var next = clamp(textSize + step, TEXT_MIN, TEXT_MAX);

    if (next === textSize) return;

    textSize = next;
    scaleFrame();
    send('textsize|' + textSize);
  }

  // A minimized window shrinks to its title bar's buttons and keeps its right edge, so restore stays under the pointer.
  function place() {
    var style = ui.root.style;
    var shown = isMaximized ? { x: 0, y: 0, w: 1, h: 1 } : rect;
    var share = 100 / zoom();

    style.top = shown.y * share + 'vh';

    if (isMinimized) {
      style.left = 'auto';
      style.right = (1 - shown.x - shown.w) * share + 'vw';
      style.width = 'auto';
      style.height = BAR_PX + 'px';
      return;
    }

    style.right = 'auto';
    style.left = shown.x * share + 'vw';
    style.width = shown.w * share + 'vw';
    style.height = shown.h * share + 'vh';
  }

  // The bar's width on screen once it has shrunk; before the page has laid it out, the window's width.
  function barWidth(shown) {
    var px = ui ? ui.root.getBoundingClientRect().width : 0;

    return px > 0 ? Math.min(px / window.innerWidth, shown.w) : shown.w;
  }

  // A window minimized near an edge is moved on restore until all of it shows, and that place is saved.
  function fitOnScreen() {
    if (!rect) return;

    var left = clamp(rect.x, 0, 1 - rect.w);
    var top = Math.min(rect.y, 1 - rect.h);

    if (left === rect.x && top === rect.y) return;

    rect = { x: left, y: top, w: rect.w, h: rect.h };
    send('moved|' + rectText(rect));
  }

  // Where the window is on screen: the whole screen when maximized, its title bar alone when minimized.
  function screenRect() {
    var shown = isMaximized ? { x: 0, y: 0, w: 1, h: 1 } : rect;

    if (!isMinimized) return shown;

    var w = barWidth(shown);

    return { x: shown.x + shown.w - w, y: shown.y, w: w, h: Math.min(BAR_PX * zoom() / window.innerHeight, shown.h) };
  }

  // Maximize and minimize change only how the window is shown, never the place the player saved.
  function setShape(maximized, minimized) {
    var wasMinimized = isMinimized;

    isMaximized = maximized;
    isMinimized = minimized;

    if (wasMinimized && !minimized) fitOnScreen();

    renderWindowButtons();
    place();
    report();
  }

  function navigate(to) {
    if (to !== path) remember(path);

    load(to);
  }

  function load(to) {
    path = to;
    isArriving = true;
    renderBack();

    if (view.base) ui.frame.src = siteAddress(to, 'window');
  }

  function open(to) {
    build();
    render();
    place();

    if (to || !path) navigate(to || homePath());

    ui.root.classList.add('is-open');
    isOpen = true;
    setShape(isMaximized, false);
  }

  // Closing keeps the page and whether the window was maximized, so the next open picks up where the player was.
  function close() {
    if (ui) ui.root.classList.remove('is-open');

    endDrag();
    if (isMinimized) fitOnScreen();
    isOpen = false;
    isMinimized = false;
    send('hidden');
  }

  // The hotkey and the HUD button bring a minimized window back rather than closing it.
  function toggle() {
    if (isOpen && isMinimized) setShape(isMaximized, false);
    else if (isOpen) close();
    else open(null);
  }

  // The plugin keeps clicks over the window for the page only while it hears where the window is.
  function report() {
    if (isOpen && !drag) send('shown|' + rectText(screenRect()));
  }

  function onClick(e) {
    var target = e.target.closest('[data-act]');

    if (!target) return;

    e.stopPropagation();

    if (target.disabled) return;

    var act = target.getAttribute('data-act');

    if (act === 'close') close();
    else if (act === 'minimize') setShape(isMaximized, !isMinimized);
    else if (act === 'maximize') setShape(!isMaximized, false);
    else if (act === 'back') goBack();
    else if (act === 'home') navigate(homePath());
    else if (act === 'smaller') resizeText(-TEXT_STEP);
    else if (act === 'bigger') resizeText(TEXT_STEP);
    else if (act === 'download') send('download');
  }

  // A press on the title bar moves the window, on a grip resizes it. The shield covers the whole page until the
  // button comes up, so the pointer can cross the game's page frames without them taking the drag.
  function onMouseDown(e) {
    e.stopPropagation();

    if (e.button !== 0 || e.target.closest('[data-act]')) return;

    var grip = e.target.getAttribute('data-grip');
    var kind = grip || (e.target.closest('.fg-bar') ? 'move' : null);

    if (!kind || isMaximized) return;

    e.preventDefault();
    drag = { kind: kind, x: e.clientX, y: e.clientY, from: rect };
    ui.shield.style.cursor = kind === 'move' ? 'move' : getComputedStyle(e.target).cursor;
    ui.shield.style.display = 'block';
    send('dragging');
  }

  function onMouseMove(e) {
    if (!drag) return;

    rect = dragRect(drag.from, drag.kind, (e.clientX - drag.x) / window.innerWidth, (e.clientY - drag.y) / window.innerHeight);
    place();
  }

  function endDrag() {
    if (!drag) return;

    drag = null;
    ui.shield.style.display = 'none';
    send('moved|' + rectText(rect));
    report();
  }

  // Moves keep the size; resizes move only the edges named, never below the minimum size or off the screen.
  function dragRect(from, kind, dx, dy) {
    // Only what shows has to stay on screen: a minimized bar sits at the window's right edge.
    if (kind === 'move') {
      var shown = screenRect();

      return { x: clamp(from.x + dx, isMinimized ? shown.w - from.w : 0, 1 - from.w), y: clamp(from.y + dy, 0, 1 - shown.h), w: from.w, h: from.h };
    }

    var left = from.x;
    var top = from.y;
    var right = from.x + from.w;
    var bottom = from.y + from.h;

    if (kind.indexOf('w') >= 0) left = clamp(left + dx, 0, right - MIN_W);
    if (kind.indexOf('e') >= 0) right = clamp(right + dx, left + MIN_W, 1);
    if (kind.indexOf('n') >= 0) top = clamp(top + dy, 0, bottom - MIN_H);
    if (kind.indexOf('s') >= 0) bottom = clamp(bottom + dy, top + MIN_H, 1);

    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  // ===== What the plugin calls =====

  // A new view keeps the window where the player put it; the saved place only applies before the first one.
  function setup(next) {
    var hadBase = view.base;

    view = next;

    if (!hasView || !rect) rect = next.layout;
    if (!hasView || textSize === null) textSize = next.textSize;

    hasView = true;
    render();

    if (ui && path && next.base && next.base !== hadBase) load(path);

    showHudWords();
    refreshPhone();
  }

  // The page for what the pointer is over, or the window toggled when it is over nothing the site knows.
  function lookup() {
    var hit = hovered();

    if (!hit) {
      toggle();

      return;
    }

    show(hit.kind, hit.id);
  }

  // Opens the page for a game id: an item, furniture or place, as the site's go page takes them.
  function show(kind, id) {
    open('/' + view.lang + '/go/?' + encodeURIComponent(kind) + '=' + encodeURIComponent(id));
  }

  // ===== What the pointer is over =====

  function vueSetup(doc) {
    var app = doc.getElementById('app');

    return app && app._vnode && app._vnode.component ? app._vnode.component.setupState : null;
  }

  // The backpack's item tooltip names the item's config id.
  function backpackHit(doc) {
    var state = vueSetup(doc);
    var hover = state && state.tooltipState;
    var item = hover && hover.visible ? hover.item : null;

    return item && item.cfgId ? { kind: 'item', id: item.cfgId } : null;
  }

  // Shelf items carry their config id as id; the trader's other items and the bag's are named by instance id, which
  // only some carry a config id beside.
  function tradeHit(doc) {
    var state = vueSetup(doc);
    var hover = state && state.tooltipState;
    var item = hover && hover.visible ? hover.item : null;

    if (!item || state.kinTipText || item.dimTip) return null;

    var shelf = state.shelf && state.shelf.items ? state.shelf.items : [];
    var id = shelf.indexOf(item) >= 0 ? item.id : item.cfgId;

    return id ? { kind: 'item', id: id } : null;
  }

  // Map markers are drawn one per location in the page's list (the explore map leaves out the hidden ones), so the
  // marker under the pointer is found by its place among them. Over no marker, the selected location stands in.
  function mapHit(doc, isShown) {
    var state = vueSetup(doc);
    var list = state && state.mapList ? Array.prototype.slice.call(state.mapList).filter(isShown) : [];
    var marker = list[doc.__fgMarker];
    var active = list.filter(function (entry) { return entry.isActive; })[0];
    var entry = marker || active;

    return entry && entry.configId ? { kind: 'place', id: entry.configId } : null;
  }

  function watchMarkers(doc) {
    if (doc.__fgWatched) return;

    doc.__fgWatched = true;
    doc.__fgMarker = -1;
    doc.__fgMarkerNode = null;
    // Mouseover fires for every element the pointer crosses, so the markers are only counted again once the pointer
    // reaches another marker or leaves them.
    doc.addEventListener('mouseover', function (e) {
      var marker = e.target && e.target.closest ? e.target.closest('.map-marker') : null;

      if (marker === doc.__fgMarkerNode) return;

      doc.__fgMarkerNode = marker;
      doc.__fgMarker = marker ? Array.prototype.indexOf.call(doc.querySelectorAll('.map-marker'), marker) : -1;
    });
  }

  // The config id of every item instance the game has sent a page, by instance id. Instance ids are unique, so one map
  // serves every page; it is emptied when it grows large, since a page resends its items whenever they change.
  var itemConfigs = {};
  var itemConfigCount = 0;
  var MAX_ITEM_CONFIGS = 20000;
  var isHearingGame = false;

  function hearGame() {
    if (isHearingGame || !window.vuplex || !window.vuplex.addEventListener) return;

    isHearingGame = true;
    window.vuplex.addEventListener('message', function (e) {
      try {
        learnItems(e.data);
      } catch (err) {}
    });
  }

  // Root.html's protocol: type 8 hands a page a message, fields split by the record separator, JSON last.
  function learnItems(message) {
    if (typeof message !== 'string' || message.indexOf('8\u001e') !== 0) return;
    if (message.indexOf('"configId"') < 0 || !hasNewItem(message)) return;

    // The JSON starts after the third separator; it can hold separators itself, so the rest is taken whole.
    var second = message.indexOf('\u001e', 2);
    var at = second < 0 ? -1 : message.indexOf('\u001e', second + 1);

    if (at < 0) return;

    collectItems(JSON.parse(message.substring(at + 1)));
  }

  var ITEM_ID = /"itemId":"?(-?\d+)/g;

  // The game sends many messages a second, some of them large, and most only repeat items already learned. Their item
  // ids are read straight from the text, so only a message with an item not seen yet is parsed. With no id in a form
  // this read knows, the message is parsed to be sure.
  function hasNewItem(message) {
    var seen = 0;
    var match;

    ITEM_ID.lastIndex = 0;

    while ((match = ITEM_ID.exec(message))) {
      seen++;

      if (!(match[1] in itemConfigs)) return true;
    }

    return seen === 0 && message.indexOf('"itemId"') >= 0;
  }

  function collectItems(node) {
    if (!node || typeof node !== 'object') return;

    if (node.itemId != null && node.configId) rememberItem(String(node.itemId), node.configId);

    // Parsed JSON holds only its own keys, so no inherited ones need skipping.
    for (var key in node) collectItems(node[key]);
  }

  function rememberItem(itemId, configId) {
    if (itemConfigCount >= MAX_ITEM_CONFIGS) {
      itemConfigs = {};
      itemConfigCount = 0;
    }

    if (!(itemId in itemConfigs)) itemConfigCount++;

    itemConfigs[itemId] = configId;
  }

  function watchItems(doc) {
    if (doc.__fgItemsWatched) return;

    doc.__fgItemsWatched = true;
    doc.__fgItem = null;
    doc.addEventListener('mouseover', function (e) {
      var item = e.target && e.target.closest ? e.target.closest('.item') : null;

      doc.__fgItem = item && item.id ? item.id : null;
    });
    // Leaving the page altogether fires no mouseover inside it, so the last item would otherwise stay hovered.
    doc.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget) doc.__fgItem = null;
    });
  }

  // ===== The Survival Codex =====

  // The Codex's categories, each numbered here by its category minus 1: Food, Dish, Plant, Prey, Craft, Furniture,
  // Decor, Feed, Bartend. Food, Prey and Feed entries are items and Furniture entries furniture; the others are named
  // by a recipe, plant or style id, and the plugin sends the item behind each.
  var CODEX_KINDS = ['item', null, null, 'item', null, 'furniture', null, 'item', null];
  var codexItems = {};

  function setCodexItems(maps) {
    codexItems = maps && typeof maps === 'object' ? maps : {};
  }

  // The open tab's category minus 1, or -1 on a mod's tab. The Codex leaves out a tab with nothing in it, so the
  // tab's place in the row does not say which category it shows.
  function codexTab(state) {
    var tab = state.tabs ? state.tabs[state.currentTab] : null;

    return tab && !tab.isMod && tab.categoryId > 0 ? tab.categoryId - 1 : -1;
  }

  // The page for one Codex entry, or null when the site has none for it. tab is the entry's category minus 1.
  function codexPage(tab, sourceId) {
    var kind = CODEX_KINDS[tab];

    if (kind) return sourceId > 0 ? { kind: kind, id: sourceId } : null;

    var item = codexItems[tab] ? codexItems[tab][sourceId] : null;

    return item > 0 ? { kind: 'item', id: item } : null;
  }

  // The grid draws one .entry per element of filteredEntries, in order. Over the right-hand panel the entry is the
  // selected one.
  function watchEntries(doc) {
    if (doc.__fgEntriesWatched) return;

    doc.__fgEntriesWatched = true;
    doc.__fgEntry = null;
    doc.addEventListener('mouseover', function (e) {
      var target = e.target && e.target.closest ? e.target : null;

      doc.__fgEntry = target ? target.closest('.entry') || (target.closest('.col-right') ? 'selected' : null) : null;
    });
    doc.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget) doc.__fgEntry = null;
    });
  }

  function codexHit(doc, frame) {
    var over = doc.__fgEntry;
    var state = over ? vueSetup(doc) : null;

    if (!state || !state.state || (frame && frame.style.display === 'none')) return null;

    var entry = null;

    if (over === 'selected') {
      entry = state.selectedEntry;
    } else if (over.isConnected !== false && over.parentElement) {
      var at = Array.prototype.indexOf.call(over.parentElement.children, over);

      entry = state.filteredEntries ? state.filteredEntries[at] : null;
    }

    return entry ? codexPage(codexTab(state.state), entry.sourceId) : null;
  }

  function gridItemHit(doc) {
    var configId = doc.__fgItem ? itemConfigs[doc.__fgItem] : null;

    return configId ? { kind: 'item', id: configId } : null;
  }

  var LOOKUPS = [
    { pattern: /Codex\.html/, hit: codexHit },
    { pattern: /BackpackUI\.html/, hit: backpackHit },
    { pattern: /TradeUI\.html/, hit: tradeHit },
    { pattern: /ExploreMap\.html/, hit: function (doc) { return mapHit(doc, function (entry) { return entry.lockState !== 2; }); } },
    { pattern: /PreDisasterMap\.html/, hit: function (doc) { return mapHit(doc, function () { return true; }); } },
    { pattern: /\.html/, hit: gridItemHit }
  ];

  function hovered() {
    var docs = gameDocs();

    for (var i = 0; i < LOOKUPS.length; i++) {
      for (var j = 0; j < docs.length; j++) {
        if (!LOOKUPS[i].pattern.test(docs[j].src)) continue;

        try {
          var hit = LOOKUPS[i].hit(docs[j].doc, docs[j].frame);

          if (hit) return hit;
        } catch (e) {}
      }
    }

    return null;
  }

  // ===== The game's pages =====

  // The address of the page in frame. The Toolkit (0.50.2 and newer) knows the bag and trade screens when another mod
  // has renamed their files.
  function addressOf(frame) {
    return etk && etk.pageAddress ? etk.pageAddress(frame) : frame.src || '';
  }

  // The game's pages are same-origin iframes, so their documents can be reached from here.
  function gameDocs() {
    var frames = document.querySelectorAll('iframe');
    var docs = [];

    for (var i = 0; i < frames.length; i++) {
      var src = addressOf(frames[i]);
      var doc = null;

      if (ui && frames[i] === ui.frame) continue;

      try {
        doc = frames[i].contentDocument;
      } catch (e) {}

      if (doc) docs.push({ src: src, doc: doc, frame: frames[i] });
      else if (/\.html/.test(src) && src.indexOf('file:') === 0 && !hasReportedPageAccess) {
        hasReportedPageAccess = true;
        send('diag|cannot reach a game page document (root ' + location.protocol + ', iframe ' + src + ')');
      }
    }

    return docs;
  }

  // The game creates and drops its page iframes whenever it likes; Exiled's Toolkit checks for them (see start).
  function watchGamePages() {
    etk.watchPages(/ExploreMap\.html|PreDisasterMap\.html/, watchMarkers);
    etk.watchPages(PHONE_PAGE, patchPhone, { everyCheck: true });
    etk.watchPages(/Codex\.html/, watchEntries);
    etk.watchPages(/\.html/, function (doc, frame) {
      if (ui && frame === ui.frame) return;

      watchItems(doc);
    });
  }

  // The Toolkit's page check only adds things to pages. This check notices when the game takes the phone away with
  // the app still open. Only asked while the app is open, so a closed app costs no search of the phone page.
  function checkPhone() {
    hearGame();

    if (!phone.screen) return;

    var isPhoneShown = gameDocs().some(function (page) {
      return PHONE_PAGE.test(page.src) && page.frame.style.display !== 'none' && !!page.doc.querySelector('.' + PHONE_VIEW_CLASS);
    });

    if (!isPhoneShown) phoneClosed();
  }

  function checkPhoneSafely() {
    try {
      checkPhone();
    } catch (e) {}
  }

  // The game builds a new phone page every time the phone opens and shows it two frames after the page starts, long
  // before the next page check. So a phone page is watched from the moment its frame appears, and the app goes in
  // while the game builds the page. The observer runs before the next paint; patchPhone only adds what is missing.
  function watchPhonePage(frame) {
    try {
      var doc = frame.contentDocument;
      var win = doc && doc.defaultView;

      if (!doc || !win || !PHONE_PAGE.test(String(win.location.href))) return false;

      // The game and other mods change the phone page constantly while it is open, so once the app is in, each
      // change costs one check that it is still on the page, and no search.
      if (!doc.fgPhoneWatched && typeof win.MutationObserver !== 'undefined') {
        doc.fgPhoneWatched = true;
        new win.MutationObserver(function () {
          if (!hasPhoneApp(doc)) patchPhoneSafely(doc);
        }).observe(doc, { childList: true, subtree: true });
      }

      patchPhoneSafely(doc);

      return true;
    } catch (e) {
      // A page from another origin, or one being torn down: the page check tries again.
      return true;
    }
  }

  function patchPhoneSafely(doc) {
    try {
      patchPhone(doc);
    } catch (e) {}
  }

  // A new frame first holds an empty document; the phone page replaces it a moment later. Look each frame until it is
  // there, for about two seconds at most. A new look at a frame ends the one before it, so a frame has one chase.
  function chasePhonePage(frame) {
    var chase = frame.fgPhoneChase = (frame.fgPhoneChase || 0) + 1;
    var framesLeft = CHASE_FRAMES;

    function step() {
      if (frame.fgPhoneChase !== chase || watchPhonePage(frame) || --framesLeft <= 0 || typeof requestAnimationFrame === 'undefined') return;

      requestAnimationFrame(step);
    }

    step();
  }

  function onFrame(frame) {
    if (!PHONE_PAGE.test(String(frame.src || ''))) return;

    if (!frame.fgPhoneFrame) {
      frame.fgPhoneFrame = true;
      frame.addEventListener('load', function () { chasePhonePage(frame); });
    }

    chasePhonePage(frame);
  }

  // Every game page is an iframe in this document: a new one, or one sent to a new address, is looked at at once.
  function watchFrames() {
    if (typeof MutationObserver === 'undefined') return;

    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var record = records[i];

        if (record.type === 'attributes') {
          if (record.target.tagName === 'IFRAME') onFrame(record.target);

          continue;
        }

        for (var j = 0; j < record.addedNodes.length; j++) {
          var node = record.addedNodes[j];

          if (node.nodeType !== 1) continue;

          if (node.tagName === 'IFRAME') {
            onFrame(node);
            continue;
          }

          var inner = node.getElementsByTagName('iframe');

          for (var k = 0; k < inner.length; k++) onFrame(inner[k]);
        }
      }
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }

  // The HUD button, placed by Exiled's Toolkit first in the tool column of the HUD (CoreUI1) and of the HUD before the
  // disaster (CoreUI0), built like the game's buttons there. The column hides itself in build mode, and the
  // button with it.
  function addHudButton() {
    hud = etk.addHudButton({
      id: HUD_ID, order: DOCK_ORDER, icon: BOOK_FILL, evenOdd: true, title: say('title'), tip: tipText(),
      pages: /CoreUI[01]\.html/,
      onClick: function () { send('toggle'); },
      onPlace: function () {
        if (!hasReportedHudPlaced) send('diag|HUD button placed in the tool column');
        hasReportedHudPlaced = true;
      }
    });
  }

  // The tip names the look-up key, or leaves it out when no key is set.
  function tipText() {
    return view.hotkey ? say('tip', view.hotkey) : say('tipNoKey');
  }

  // A key or language changed in game reaches a button already in place at once.
  function showHudWords() {
    if (hud) hud.update({ title: say('title'), tip: tipText() });
  }

  // ===== The phone app =====

  // The app sits on the phone's home screen beside the game's, and opens the site in the phone's own frame, where
  // its narrow width gives the site's phone layout.
  var PHONE_CSS = [
    '.app.is-fg .app-icon{background:linear-gradient(180deg,#9fd77a,#3f7a2a)}',
    '.fg-phone{position:absolute;left:0;top:0;right:0;bottom:0;z-index:50;display:flex;flex-direction:column;background:#17130f}',
    '.fg-phone-bar{flex:none;display:flex;align-items:center;gap:8px;height:42px;padding:0 8px;background:#2c251e;color:#ece6da;font-size:15px}',
    '.fg-phone-back{flex:none;background:#40372d;border:none;border-radius:8px;color:#ece6da;padding:0 12px;font-size:13px;line-height:28px;cursor:pointer}',
    '.fg-phone-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:bold;color:#ffc933}',
    '.fg-phone-btn{flex:none;background:transparent;border:none;border-radius:8px;color:#ece6da;padding:7px;line-height:0;cursor:pointer}',
    '.fg-phone-back:hover,.fg-phone-btn:hover{background:#5a4d3e}',
    '.fg-phone-x{font-size:20px;line-height:16px;padding:5px 7px}',
    '.fg-icon{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.2}',
    '.fg-phone-frame{flex:1;width:100%;border:0;background:#17130f}',
    '.fg-phone-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;color:#d9cfc0;font-size:14px;line-height:1.5;text-align:center}',
    '.fg-phone-get{background:#ffc933;border:none;border-radius:8px;color:#17130f;font-weight:bold;padding:0 14px;font-size:13px;line-height:32px;cursor:pointer}',
    '.fg-phone-get:hover{background:#ffd865}',
    '.fg-phone-get:disabled,.fg-phone-get:disabled:hover{background:#40372d;color:#ece6da;cursor:default}'
  ].join('\n');

  // The app this page was given, while it is still on the page. Exiled's Toolkit moves it into the phone's dock, which
  // keeps it on the page.
  function hasPhoneApp(doc) {
    var app = doc.fgPhoneApp;

    return !!app && app.isConnected === true;
  }

  function patchPhone(doc) {
    if (!etk || hasPhoneApp(doc)) return;

    // Look for an app anywhere on the page, not only in the grid, in case one went in before this page was known.
    var found = doc.querySelector('.' + PHONE_APP_CLASS);

    if (found) {
      doc.fgPhoneApp = found;
      return;
    }

    var grid = doc.querySelector('.app-grid');

    if (!grid) return;

    etk.addStyle(doc, PHONE_STYLE_ID, PHONE_CSS);
    doc.fgPhoneApp = grid.appendChild(phoneApp(doc));

    if (!hasReportedPhonePlaced) send('diag|app placed on the phone');
    hasReportedPhonePlaced = true;
  }

  // The markup of the phone's own apps: an icon square with a stroked glyph, and the label under it.
  function phoneApp(doc) {
    var app = make(doc, 'div', 'app is-fg ' + PHONE_APP_CLASS);

    // Exiled's Toolkit puts marked apps in the phone's dock, lowest number first.
    app.setAttribute('data-etk-phone', '10');
    var icon = make(doc, 'div', 'app-icon');
    var glyph = make(doc, 'div', 'icon-glyph');
    var svg = doc.createElementNS(SVG_NS, 'svg');

    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    BOOK_STROKES.forEach(function (d) {
      var stroke = doc.createElementNS(SVG_NS, 'path');

      stroke.setAttribute('d', d);
      stroke.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(stroke);
    });
    glyph.appendChild(svg);
    icon.appendChild(glyph);
    app.appendChild(icon);
    app.appendChild(make(doc, 'div', 'app-label', say('title')));
    app.addEventListener('click', function (e) {
      e.stopPropagation();
      openPhone(doc);
    });

    return app;
  }

  // Tapping the app shows a minimized screen again as it was left; otherwise it starts at the site home.
  function openPhone(doc) {
    var panel = doc.querySelector('.sms-panel');
    var existing = panel ? panel.querySelector('.' + PHONE_VIEW_CLASS) : null;

    if (!panel) return;

    if (existing) {
      if (existing === phone.screen && !phone.isOpen) showPhone(true);

      return;
    }

    var screen = phoneScreen(doc);

    panel.appendChild(screen);
    phone = { isOpen: true, path: homePath(), at: null, screen: screen };
    fillPhone();
    send('phone|1');
  }

  function phoneScreen(doc) {
    var screen = make(doc, 'div', PHONE_VIEW_CLASS);
    var bar = make(doc, 'div', 'fg-phone-bar');

    bar.appendChild(phoneButton(doc, 'fg-phone-back', say('back'), closePhone));
    bar.appendChild(make(doc, 'span', 'fg-phone-title', say('title')));
    bar.appendChild(phoneIconButton(doc, 'minimize', function () { showPhone(false); }));
    bar.appendChild(phoneIconButton(doc, 'expand', expandPhone));
    bar.appendChild(phoneButton(doc, 'fg-phone-btn fg-phone-x', '\u00d7', closePhone)).title = say('close');
    screen.appendChild(bar);
    screen.addEventListener('mousedown', function (e) { e.stopPropagation(); });

    return screen;
  }

  function phoneButton(doc, className, text, act) {
    var button = make(doc, 'button', className, text);

    button.addEventListener('click', function (e) {
      e.stopPropagation();
      act();
    });

    return button;
  }

  function phoneIconButton(doc, name, act) {
    var button = phoneButton(doc, 'fg-phone-btn fg-phone-' + name, null, act);

    drawIcon(button, name);
    button.title = say(name);

    return button;
  }

  // A minimized screen stays in the phone, page and all, behind the home screen, and gives the keyboard back.
  function showPhone(isShown) {
    phone.screen.style.display = isShown ? '' : 'none';
    phone.isOpen = isShown;

    if (isShown) fillPhone();

    send('phone|' + (isShown ? 1 : 0));
  }

  function closePhone() {
    if (phone.screen) phone.screen.remove();

    phoneClosed();
  }

  // The page the phone is on moves to the large window, and the phone app closes.
  function expandPhone() {
    var to = phone.at || phone.path || homePath();

    closePhone();
    open(to);
  }

  function phoneClosed() {
    phone = { isOpen: false, path: null };
    send('phone|0');
  }

  // Draws the phone screen under its bar for the current view: the site, or the download offer when there is no site.
  function fillPhone() {
    var doc = phone.screen.ownerDocument;
    var current = phone.screen.querySelector('.fg-phone-slot');

    if (view.base && current && current.getAttribute('data-base') === view.base) return;

    var next = view.base ? phoneSite(doc) : phoneOffer(doc);

    if (current) current.parentNode.replaceChild(next, current);
    else phone.screen.appendChild(next);
  }

  function phoneSite(doc) {
    var site = make(doc, 'iframe', 'fg-phone-slot fg-phone-frame');

    site.name = PHONE_FRAME_NAME;
    site.setAttribute('data-base', view.base);
    site.src = siteAddress(phone.path, 'phone');

    return site;
  }

  function phoneOffer(doc) {
    var offer = make(doc, 'div', 'fg-phone-slot fg-phone-empty');
    var get = make(doc, 'button', 'fg-phone-get', view.action || '');

    offer.appendChild(make(doc, 'div', null, say('needCopy')));
    get.disabled = !view.canDownload;
    get.style.display = view.action ? '' : 'none';
    get.addEventListener('click', function (e) {
      e.stopPropagation();
      send('download');
    });
    offer.appendChild(get);

    return offer;
  }

  function refreshPhone() {
    if (phone.isOpen && phone.screen && phone.screen.parentNode) fillPhone();
  }

  // ===== Start =====

  // Exiled's Toolkit may load before or after this script. Its ready list runs start as soon as the Toolkit is there.
  function start(api) {
    etk = api;

    // A window opened before the Toolkit loaded gets its look and its size now.
    if (ui) {
      addStyle();
      sizeWindow();
    }

    addHudButton();
    watchGamePages();
    send('ready');
  }

  watchFrames();
  setInterval(checkPhoneSafely, 400);
  window.addEventListener('message', onSiteMessage);
  // The plugin forgets the window's place, and a drag, if it stops hearing about them.
  setInterval(function () {
    if (drag) send('dragging');
    else report();
  }, 1000);

  // show and codexPage are for other mods too: Checklist links a Codex entry to its page with them.
  window.__slfieldguide = { setup: setup, toggle: toggle, lookup: lookup, close: close, show: show, codexPage: codexPage, codexItems: setCodexItems };
  (window.ExiledToolkitReady = window.ExiledToolkitReady || []).push(start);
})();
