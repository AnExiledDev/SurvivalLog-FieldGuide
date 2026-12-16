// Just enough of Root.html, the HUD page (UI/CoreUI1.html), the phone (UI/PhoneSMS.html), the backpack, the trade
// screen and the maps for page.js to run in Jint: the root document with its page iframes, the vuplex bridge, the
// pointer, and events that bubble. Test code only; nothing here ships.
var window = this;

var location = { protocol: 'file:', href: 'file:///game/WebUI/Root.html' };

var innerWidth = 1000;
var innerHeight = 500;

var intervals = [];

// Root.html's window: the site's pages post their messages to it.
var windowListeners = {};

window.addEventListener = function (type, listener) {
  (windowListeners[type] = windowListeners[type] || []).push(listener);
};

// A site page in the named frame says which page it is on, as src/designs/depot/Frame.astro does.
function siteSays(frameName, at) {
  (windowListeners.message || []).forEach(function (listener) { listener({ data: 'slfg-at|' + frameName + '|' + at }); });
}

function setInterval(callback) {
  intervals.push(callback);

  return intervals.length;
}

// One run of every interval the script set: its 400 ms page check and its one-second report.
function poll() {
  intervals.slice().forEach(function (callback) { callback(); });
}

function getComputedStyle() {
  return { cursor: 'ew-resize' };
}

// Mutation observers, called only by flush(), the way a browser calls them before it paints, and animation frames
// the tests run with nextFrame().
var observers = [];
var pendingObservers = [];
var frameCallbacks = [];

function MutationObserver(callback) {
  this.callback = callback;
  this.targets = [];
  this.records = [];
}

MutationObserver.prototype.observe = function (target, options) {
  this.targets.push({ node: target, options: options });

  if (observers.indexOf(this) < 0) observers.push(this);
};

function isInside(node, ancestor) {
  if (node.ownerDocument === ancestor) return true;

  for (var at = node; at; at = at.parentElement) {
    if (at === ancestor) return true;
  }

  return false;
}

function report(record) {
  observers.forEach(function (observer) {
    var hears = observer.targets.some(function (t) {
      if (record.type === 'attributes' && (!t.options.attributes || (t.options.attributeFilter && t.options.attributeFilter.indexOf(record.attributeName) < 0))) return false;
      if (record.type === 'childList' && !t.options.childList) return false;

      return t.node === record.target || (t.options.subtree && isInside(record.target, t.node));
    });

    if (!hears) return;

    observer.records.push(record);

    if (pendingObservers.indexOf(observer) < 0) pendingObservers.push(observer);
  });
}

function childrenChanged(parent, added) {
  report({ type: 'childList', target: parent, addedNodes: added });
}

// An observer that keeps waking itself fails the test instead of hanging it.
function flush() {
  for (var round = 0; pendingObservers.length > 0; round++) {
    if (round > 50) throw new Error('an observer keeps waking itself');

    var due = pendingObservers;

    pendingObservers = [];
    due.forEach(function (observer) {
      var records = observer.records;

      observer.records = [];
      observer.callback(records);
    });
  }
}

function requestAnimationFrame(callback) {
  frameCallbacks.push(callback);

  return frameCallbacks.length;
}

function nextFrame() {
  var due = frameCallbacks;

  frameCallbacks = [];
  due.forEach(function (callback) { callback(); });
  flush();
}

var FakeElement = class {
  constructor(tagName, ownerDocument) {
    var element = this;

    this.tagName = String(tagName).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = ownerDocument;
    this.id = '';
    this.parentElement = null;
    this.children = [];
    this.text = '';
    this.attrs = {};
    this.classes = [];
    this.listeners = {};
    this.style = {};
    this.classList = {
      contains: function (name) { return element.classes.indexOf(name) >= 0; },
      add: function (name) { if (element.classes.indexOf(name) < 0) element.classes.push(name); },
      remove: function (name) { element.classes = element.classes.filter(function (c) { return c !== name; }); }
    };
  }

  get parentNode() { return this.parentElement; }

  // On the page while its topmost ancestor is the document's head or body.
  get isConnected() {
    var top = this;

    while (top.parentElement) top = top.parentElement;

    return top === this.ownerDocument.head || top === this.ownerDocument.body;
  }

  get firstChild() { return this.children.length ? this.children[0] : null; }

  get className() { return this.classes.join(' '); }

  set className(value) { this.classes = String(value).split(' ').filter(function (name) { return name !== ''; }); }

  get textContent() {
    return this.text + this.children.map(function (child) { return child.textContent; }).join('');
  }

  set textContent(value) {
    this.children.slice().forEach(function (child) { this.removeChild(child); }, this);
    this.text = value == null ? '' : String(value);
  }

  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }

  getAttribute(name) { return this.hasAttribute(name) ? this.attrs[name] : null; }

  setAttribute(name, value) { this.attrs[name] = String(value); }

  addEventListener(type, listener) {
    (this.listeners[type] = this.listeners[type] || []).push(listener);
  }

  appendChild(child) {
    if (child.parentElement) child.parentElement.removeChild(child);

    child.parentElement = this;
    this.children.push(child);
    childrenChanged(this, [child]);

    return child;
  }

  insertBefore(child, before) {
    if (!before) return this.appendChild(child);

    if (child.parentElement) child.parentElement.removeChild(child);

    child.parentElement = this;
    this.children.splice(this.children.indexOf(before), 0, child);
    childrenChanged(this, [child]);

    return child;
  }

  replaceChild(child, old) {
    if (child.parentElement) child.parentElement.removeChild(child);

    this.children[this.children.indexOf(old)] = child;
    child.parentElement = this;
    old.parentElement = null;
    childrenChanged(this, [child]);

    return old;
  }

  removeChild(child) {
    this.children = this.children.filter(function (c) { return c !== child; });
    child.parentElement = null;
    childrenChanged(this, []);

    return child;
  }

  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }

  // The box on screen, as Chromium gives it: what the page laid out (offsetWidth and offsetHeight, which tests set,
  // in the element's own px) times the element's zoom.
  getBoundingClientRect() {
    var zoom = Number(this.style.zoom) || 1;

    return { width: (this.offsetWidth || 0) * zoom, height: (this.offsetHeight || 0) * zoom };
  }

  contains(other) {
    for (var element = other; element; element = element.parentElement) {
      if (element === this) return true;
    }

    return false;
  }

  matches(selector) {
    var element = this;

    return selectorSteps(selector).every(function (step) { return matchesStep(element, step); });
  }

  closest(selector) {
    for (var element = this; element; element = element.parentElement) {
      if (element.matches(selector)) return element;
    }

    return null;
  }

  querySelectorAll(selector) {
    return descendantsOf([this]).filter(function (element) { return element.matches(selector); });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  getElementsByTagName(tagName) {
    return this.querySelectorAll(tagName);
  }
};

// Compound selectors of a tag, classes, ids and attributes; the script uses nothing else.
function selectorSteps(selector) {
  var steps = selector.match(/^[a-z]+|\.[\w-]+|#[\w-]+|\[[\w-]+\]/g) || [];

  if (steps.join('') !== selector) throw new Error('the fake page does not know the selector "' + selector + '"');

  return steps;
}

function matchesStep(element, step) {
  switch (step.charAt(0)) {
    case '.':
      return element.classList.contains(step.slice(1));
    case '#':
      return element.id === step.slice(1);
    case '[':
      return element.hasAttribute(step.slice(1, -1));
    default:
      return element.tagName === step.toUpperCase();
  }
}

function descendantsOf(roots) {
  var found = [];

  roots.forEach(function (root) {
    root.children.forEach(function walk(child) {
      found.push(child);
      child.children.forEach(walk);
    });
  });

  return found;
}

var FakeDocument = class {
  constructor(href) {
    this.listeners = {};
    this.defaultView = { location: { href: href || 'about:blank' }, MutationObserver: MutationObserver };
    this.head = new FakeElement('head', this);
    this.body = new FakeElement('body', this);
  }

  createElement(tagName) { return new FakeElement(tagName, this); }

  createElementNS(namespace, tagName) { return new FakeElement(tagName, this); }

  addEventListener(type, listener) {
    (this.listeners[type] = this.listeners[type] || []).push(listener);
  }

  getElementById(id) {
    return descendantsOf([this.head, this.body]).filter(function (element) { return element.id === id; })[0] || null;
  }

  querySelectorAll(selector) {
    return descendantsOf([this.head, this.body]).filter(function (element) { return element.matches(selector); });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  getElementsByTagName(tagName) {
    return this.querySelectorAll(tagName);
  }
};

// Root.html's own document, which holds the page iframes.
var document = new FakeDocument('file:///game/WebUI/Root.html');

// What the script posts to the plugin.
var posted = [];

// What the game sends the pages, which Root.html receives first.
var vuplexListeners = [];

window.vuplex = {
  postMessage: function (message) { posted.push(message); },
  addEventListener: function (type, listener) { if (type === 'message') vuplexListeners.push(listener); }
};

// Root.html's protocol: type 8 forwards to the page with that frame id, then the message type, then its JSON.
function unitySays(pageId, type, data) {
  var message = ['8', pageId, type, JSON.stringify(data)].join('\u001e');

  vuplexListeners.forEach(function (listener) { listener({ data: message }); });
}

// A workbench page's item grid (webui-bag.js): each item element is named by its instance id and holds an icon.
function workbenchPage(src, itemIds) {
  var doc = frame(src);
  var grid = doc.body.appendChild(new FakeElement('div', doc));

  grid.className = 'grid';
  itemIds.forEach(function (itemId) {
    var item = grid.appendChild(new FakeElement('div', doc));

    item.className = 'item';
    item.id = String(itemId);
    item.appendChild(new FakeElement('img', doc)).className = 'icon';
  });

  return doc;
}

function itemIcon(doc, itemId) {
  return doc.getElementById(String(itemId)).querySelector('.icon');
}

// ===== Events =====

// Dispatched on the target and bubbled up to its document until a listener stops it.
function fire(type, target, fields) {
  var isStopped = false;
  var event = {
    type: type, target: target, button: 0, clientX: 0, clientY: 0,
    stopPropagation: function () { isStopped = true; },
    preventDefault: function () {}
  };

  Object.keys(fields || {}).forEach(function (key) { event[key] = fields[key]; });

  for (var node = target; node && !isStopped; node = node.parentElement) {
    (node.listeners[type] || []).slice().forEach(function (listener) { listener(event); });
  }

  if (!isStopped && target.ownerDocument) (target.ownerDocument.listeners[type] || []).slice().forEach(function (listener) { listener(event); });
}

function click(target) {
  fire('click', target);
}

// A press at one point, the pointer moved to another, and the button let go there, as a player drags.
function dragFrom(target, fromX, fromY, toX, toY) {
  fire('mousedown', target, { clientX: fromX, clientY: fromY });
  fire('mousemove', document.getElementById('fg-shield') || target, { clientX: toX, clientY: toY });
  fire('mouseup', document.getElementById('fg-shield') || target, { clientX: toX, clientY: toY });
}

// ===== The game's pages =====

function frame(src) {
  var node = document.body.appendChild(new FakeElement('iframe', document));

  node.src = src;
  node.contentDocument = new FakeDocument(src);

  return node.contentDocument;
}

function pageOf(pattern) {
  var found = document.querySelectorAll('iframe').filter(function (node) { return pattern.test(node.src); })[0];

  return found ? found.contentDocument : null;
}

function dropPage(pattern) {
  document.querySelectorAll('iframe').filter(function (node) { return pattern.test(node.src); }).forEach(function (node) { node.remove(); });
}

// A Vue page: its root element carries the component's setup state, as the game's production build exposes it.
function vuePage(src, state) {
  var doc = frame(src);
  var app = doc.body.appendChild(new FakeElement('div', doc));

  app.id = 'app';
  app._vnode = { component: { setupState: state } };

  return doc;
}

// The Survival Codex (Codex.html): a grid of .entry cells, one per element of filteredEntries, and the right-hand
// panel for the selected entry. The game sends the tabs it shows, each with its category (1 Food to 9 Bartend) and
// mod tabs with isMod; it leaves out a category with nothing in it, so currentTab is a place in that list. category is
// the open tab's category, or 'mod'; shown is the list of tabs, every category in order unless a test says otherwise.
function codexPage(category, entries, selectedEntry, shown) {
  shown = shown || [1, 2, 3, 4, 5, 6, 7, 8, 9];

  var tabs = shown.map(function (c) { return c === 'mod' ? { categoryId: 0, isMod: true } : { categoryId: c, isMod: false }; });
  var state = { tabs: tabs, currentTab: shown.indexOf(category) };
  var doc = vuePage('file:///game/WebUI/UI/Codex/Codex.html', { state: state, filteredEntries: entries, selectedEntry: selectedEntry || null });
  var root = doc.getElementById('app').appendChild(new FakeElement('div', doc));
  var grid = root.appendChild(new FakeElement('div', doc));
  var right = root.appendChild(new FakeElement('div', doc));

  root.className = 'codex-root';
  grid.className = 'grid';
  right.className = 'col-right';
  right.appendChild(new FakeElement('div', doc)).className = 'detail-name';
  entries.forEach(function () {
    var entry = grid.appendChild(new FakeElement('div', doc));

    entry.className = 'entry';
    entry.appendChild(new FakeElement('div', doc)).className = 'entry-name';
  });

  return doc;
}

function codexEntry(doc, at) {
  return doc.querySelectorAll('.entry')[at].querySelector('.entry-name');
}

function openHud() {
  var doc = frame('file:///game/WebUI/UI/CoreUI1/CoreUI1.html');
  var column = doc.body.appendChild(new FakeElement('div', doc));

  column.className = 'vertical-tools';
  column.appendChild(new FakeElement('button', doc)).className = 'ui-btn icon-sq';

  return doc;
}

function hudButton() {
  return pageOf(/CoreUI1/).querySelector('.fg-hud-btn');
}

// The phone's SMS page: its panel, and the home screen's app grid the game leaves empty.
function openPhone() {
  return buildPhone(frame(PHONE_URL));
}

var PHONE_URL = 'file:///game/WebUI/UI/PhoneSMS/PhoneSMS.html';

function buildPhone(doc) {
  var panel = doc.body.appendChild(new FakeElement('div', doc));
  var stage = panel.appendChild(new FakeElement('div', doc));

  panel.className = 'sms-panel';
  stage.className = 'home-stage';
  stage.appendChild(new FakeElement('div', doc)).className = 'app-grid';

  return doc;
}

// The phone as the game opens it: the frame goes in holding an empty document, and the phone page takes its place a
// moment later. The observers hear the new frame before anything paints.
function addPhoneFrame() {
  var node = document.body.appendChild(new FakeElement('iframe', document));

  node.src = PHONE_URL;
  node.contentDocument = new FakeDocument('about:blank');
  flush();

  return node;
}

function phoneArrives(node) {
  node.contentDocument = new FakeDocument(node.src);

  return node.contentDocument;
}

function fireLoad(node) {
  (node.listeners.load || []).slice().forEach(function (listener) { listener({ type: 'load', target: node }); });
  flush();
}

// A frame that already holds a page is sent to another one.
function navigate(node, src) {
  node.src = src;
  node.contentDocument = new FakeDocument('about:blank');
  report({ type: 'attributes', target: node, attributeName: 'src' });
  flush();
}

function phonePage() {
  return pageOf(/PhoneSMS/);
}

// Counts the searches a document is asked for from now on.
function countSearches(doc) {
  var searches = { count: 0 };

  ['querySelector', 'querySelectorAll', 'getElementById', 'getElementsByTagName'].forEach(function (name) {
    var search = doc[name];

    doc[name] = function () {
      searches.count++;
      return search.apply(doc, arguments);
    };
  });

  return searches;
}

// A map page with one marker per shown location, in list order.
function openMap(name, mapList) {
  var doc = vuePage('file:///game/WebUI/UI/' + name + '/' + name + '.html', { mapList: mapList });
  var shown = name === 'ExploreMap' ? mapList.filter(function (entry) { return entry.lockState !== 2; }) : mapList;

  shown.forEach(function () {
    doc.body.appendChild(new FakeElement('div', doc)).className = 'map-marker';
  });

  return doc;
}

function marker(doc, index) {
  return doc.querySelectorAll('.map-marker')[index];
}

// ===== The window =====

function guideWindow() {
  return document.getElementById('fg-win');
}

function windowButton(act) {
  return guideWindow().querySelectorAll('[data-act]').filter(function (node) { return node.getAttribute('data-act') === act; })[0];
}

function guideFrame() {
  return guideWindow().querySelector('.fg-frame');
}
