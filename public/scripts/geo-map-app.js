// geo-map-app.js — common GeoMap engine adapted from the Canadian chapter's
// atlas app (public/ca/geological-sites-of-canada.html + ca-atlas-app.js),
// reused verbatim for chapter embeds and the homepage/standalone global map.
// Differences from the Canada original: data comes from GeoHive public
// geo-map endpoints instead of embedded #site-data, suggestions persist in
// localStorage (no Firebase caps in this context), and a chapter filter
// (global mode) joins the region/kind/search filters. With a chapter
// config (`data-geomap-config`, hardcoded igymweb params — see
// src/lib/chapter-geomaps.ts) the basemap, projection, labels, region
// highlight/zoom/pick and hero/highlights all match the bespoke chapter
// atlas; without one the basemap is the same-origin Natural Earth
// countries asset on a Mercator projection.
(() => {

(function () {
  'use strict';
  var $ = function (s) { return ROOT ? ROOT.querySelector(s) : document.querySelector(s); };
  var SITES = [];
  var BASEMAP = {
    provinces: { type: 'FeatureCollection', features: [] },
    neighbors: { type: 'FeatureCollection', features: [] },
    waterline: null, borders: null, coast: null, fitObject: null
  };
  var ROOT = document.querySelector('.geo-map-app');
  var MODE = ROOT && ROOT.dataset.mode === 'global' ? 'global' : 'chapter';
  var GEO_BASE = ((ROOT && ROOT.dataset.geohiveBase) || 'https://geohive.i-gymyouth.org').replace(/\/$/, '');
  var GEO_ENDPOINT = MODE === 'global'
    ? GEO_BASE + '/api/public/geo-map'
    : GEO_BASE + '/api/public/chapters/' + encodeURIComponent((ROOT && ROOT.dataset.code) || '') + '/geo-map';
  var COUNTRIES_URL = ROOT ? ROOT.dataset.countriesUrl : '';
  var CHAPTERS_META = [];
  var CONFIG = null;
  try { CONFIG = ROOT && ROOT.dataset.geomapConfig ? JSON.parse(decodeURIComponent(ROOT.dataset.geomapConfig)) : null; } catch (e) { CONFIG = null; }
  var PROV_CODE_TO_NAME = {};
  var PROV_NAME_TO_CODE = {};
  if (CONFIG && Array.isArray(CONFIG.provinces)) {
    CONFIG.provinces.forEach(function (p) {
      if (p && p[0] && p[1]) { PROV_CODE_TO_NAME[p[0]] = p[1]; PROV_NAME_TO_CODE[p[1]] = p[0]; }
    });
  }
  var hasChapterBasemap = false;
  function buildProjection(d3) {
    var cfg = CONFIG && CONFIG.projection ? CONFIG.projection : null;
    if (!cfg || !cfg.type || cfg.type === 'geoMercator') return d3.geoMercator();
    var proj = null;
    if (cfg.type === 'geoConicConformal') proj = d3.geoConicConformal();
    else if (cfg.type === 'geoConicEqualArea') proj = d3.geoConicEqualArea();
    else if (cfg.type === 'geoTransverseMercator') proj = d3.geoTransverseMercator();
    else return d3.geoMercator();
    if (Array.isArray(cfg.parallels) && proj.parallels) proj.parallels(cfg.parallels);
    if (Array.isArray(cfg.rotate)) proj.rotate(cfg.rotate);
    return proj;
  }

  var KINDS = {
    fossils: { label: 'Fossil sites', short: 'Fossils', one: 'Fossil site', shape: 'circle' },
    rocks: { label: 'Rocks & minerals', short: 'Rocks', one: 'Rocks & minerals', shape: 'diamond' },
    landforms: { label: 'Landforms', short: 'Landforms', one: 'Landform', shape: 'triangle' },
    museums: { label: 'Museums', short: 'Museums', one: 'Museum', shape: 'square' }
  };
  var KIND_ORDER = ['fossils', 'rocks', 'landforms', 'museums'];
  var PROVINCES = [];
  var PROV_NAME = {};
  var PROV_RANK = {};
  function buildProvinceMeta() {
    PROV_NAME = {};
    PROV_RANK = {};
    PROVINCES.forEach(function (p, i) { PROV_NAME[p[0]] = p[1]; PROV_RANK[p[0]] = i; });
  }

  var PERIODS = [
    ['Holocene', 0.0117, '#FEF2E0'], ['Pleistocene', 2.58, '#FFF2AE'], ['Neogene', 23.03, '#FFE619'],
    ['Paleogene', 66.0, '#FD9A52'], ['Cretaceous', 145.0, '#7FC64E'], ['Jurassic', 201.4, '#34B2C9'],
    ['Triassic', 251.9, '#812B92'], ['Permian', 298.9, '#F04028'], ['Carboniferous', 358.9, '#67A599'],
    ['Devonian', 419.2, '#CB8C37'], ['Silurian', 443.8, '#B3E1B6'], ['Ordovician', 486.9, '#009270'],
    ['Cambrian', 538.8, '#7FA056'], ['Ediacaran', 635, '#FED96A'], ['Proterozoic', 2500, '#F73563'],
    ['Archean', 4031, '#F0047F'], ['Hadean', Infinity, '#AE027E']
  ];
  var ERAS = [
    ['Archean', 4031, 2500, '#F0047F'], ['Proterozoic', 2500, 538.8, '#F73563'],
    ['Paleozoic', 538.8, 251.9, '#99C08D'], ['Mesozoic', 251.9, 66, '#67C5CA'], ['Cenozoic', 66, 0, '#F2F91D']
  ];
  var ERA_STOPS = [0, 0.15, 0.36, 0.6, 0.78, 1];
  var DT_TICKS = [[0, '4 Ga'], [0.15, '2.5 Ga'], [0.36, '539 Ma'], [0.6, '252 Ma'], [0.78, '66 Ma'], [1, 'Now']];
  var SHAPES = {
    circle: 'M5.6,0A5.6,5.6,0,1,1,-5.6,0A5.6,5.6,0,1,1,5.6,0Z',
    diamond: 'M0,-7.2L7.2,0L0,7.2L-7.2,0Z',
    triangle: 'M0,-8.3L7.4,4.5L-7.4,4.5Z',
    square: 'M-4.9,-4.9H4.9V4.9H-4.9Z'
  };
  var ICONS = {
    close: 'M5 5L15 15M15 5L5 15',
    prev: 'M12 4L6 10L12 16',
    next: 'M8 4L14 10L8 16',
    external: 'M11 3H17V9M17 3L9.5 10.5M15 12.5V17H3V5H7.5'
  };
  var PROV_LABELS = [
    ['BC', -124.6, 54.4], ['AB', -114.6, 55.0], ['SK', -105.9, 54.6], ['MB', -97.6, 55.6],
    ['ON', -86.3, 50.4], ['QC', -72.4, 52.4], ['NL', -62.2, 53.8], ['NB', -66.4, 46.6],
    ['NS', -63.4, 45.1], ['PE', -63.2, 46.45], ['YT', -135.6, 63.6], ['NT', -119.5, 64.6], ['NU', -99.0, 65.5]
  ];
  var SMALL_PROVS = { NB: 1, NS: 1, PE: 1 };
  var WATER_LABELS = [
    ['Pacific Ocean', -133.5, 48.5, 0], ['Atlantic Ocean', -55.5, 43.8, 0], ['Hudson Bay', -86.5, 59.0, 0],
    ['Beaufort Sea', -137.5, 71.5, 0], ['Labrador Sea', -56.0, 57.5, 0], ['Baffin Bay', -67.0, 73.5, 1.4],
    ['Gulf of St. Lawrence', -61.6, 48.4, 3], ['Great Bear Lake', -121.3, 66.0, 3, true],
    ['Great Slave Lake', -114.6, 61.6, 3, true], ['Lake Winnipeg', -97.9, 52.6, 3.5, true],
    ['Lake Superior', -87.5, 47.6, 2.5, true]
  ];
  var NATION_LABELS = [['United States', -101.0, 44.2], ['Greenland', -48.0, 74.5]];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LABEL_FONT = 'px Barlow, "Helvetica Neue", Arial, sans-serif';
  var mq = window.matchMedia('(min-width: 900px)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var state = {
    kinds: new Set(), showSuggestions: true, prov: '', q: '', chapter: '',
    selected: null, view: 'list', panel: false, order: [], suggestions: [], picking: false, pickLL: null
  };
  var caps = { db: null, user: null, downloads: null, me: null, owner: false, canWrite: null };

  var els = {
    stage: $('#stage'), nav: $('#nav'), hero: $('#hero'),
    mapPane: $('#map-pane'), panel: $('#panel'), detail: $('#detail'), form: $('#suggest'),
    listWrap: $('#list-wrap'), list: $('#list'), listCount: $('#list-count'), clear: $('#clear-filters'),
    legend: $('#legend'), prov: $('#f-prov'), q: $('#f-q'), chapter: $('#f-chapter'), tip: $('#tip'), toast: $('#toast'),
    btnIndex: $('#btn-index'), btnSuggest: $('#btn-suggest'), btnCsv: $('#btn-csv'),
    panelBack: $('#panel-back'), panelTitle: $('#panel-title'),
    pickBanner: $('#pick-banner'), formError: $('#s-error'), cursorLL: $('#cursor-ll')
  };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      n.setAttribute(k, v === true ? '' : v);
    });
    add(n, kids);
    return n;
  }
  function add(n, kids) {
    if (kids == null) return;
    if (Array.isArray(kids)) { kids.forEach(function (k) { add(n, k); }); return; }
    n.append(kids instanceof Node ? kids : document.createTextNode(String(kids)));
  }
  function sv(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function icon(name) {
    var s = sv('svg', { 'class': 'icon', viewBox: '0 0 20 20', width: '18', height: '18', 'aria-hidden': 'true', focusable: 'false' });
    s.append(sv('path', { d: ICONS[name] }));
    return s;
  }
  function glyph(cat, hollow) {
    var s = sv('svg', { 'class': 'glyph', viewBox: '-9.5 -9.5 19 19', width: '15', height: '15', 'aria-hidden': 'true', focusable: 'false' });
    s.append(sv('path', { d: SHAPES[KINDS[cat].shape], 'class': 'glyph-mark k-' + cat + (hollow ? ' is-hollow' : '') }));
    return s;
  }
  function iconButton(name, label, onClick) {
    var b = el('button', { type: 'button', 'class': 'icon-btn', 'aria-label': label }, icon(name));
    b.addEventListener('click', onClick);
    return b;
  }
  function norm(s) { return String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); }
  function periodOf(s) {
    if (s.period) return PERIODS.find(function (p) { return p[0] === s.period; }) || null;
    if (s.age == null) return null;
    return PERIODS.find(function (p) { return s.age < p[1]; }) || null;
  }
  function luminance(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function inkFor(hex) {
    var L = luminance(hex);
    return (1.05 / (L + 0.05)) > ((L + 0.05) / (luminance('#111a1a') + 0.05)) ? '#ffffff' : '#111a1a';
  }
  function fmtCoords(lat, lon) {
    return Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lon).toFixed(2) + '° ' + (lon < 0 ? 'W' : 'E');
  }
  function kindText(s) { return s.sub || KINDS[s.cat].one; }
  function dur() { return reduceMotion.matches ? 0 : 650; }
  function behavior() { return reduceMotion.matches ? 'auto' : 'smooth'; }
  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 4500);
  }
  function creditNodes(ph) {
    return [
      'Photo: ', el('a', { href: ph.page, target: '_blank', rel: 'noopener noreferrer' }, ph.artist), ' · ',
      ph.licenseUrl ? el('a', { href: ph.licenseUrl, target: '_blank', rel: 'noopener noreferrer' }, ph.license) : ph.license,
      ' · Wikimedia Commons'
    ];
  }

  function allSites() { return state.suggestions.length ? SITES.concat(state.suggestions) : SITES; }
  function findSite(id) {
    var list = allSites();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function timeX(age) {
    if (age >= ERAS[0][1]) return 0;
    for (var i = 0; i < 4; i++) {
      var e = ERAS[i];
      if (age >= e[2]) return ERA_STOPS[i] + (ERA_STOPS[i + 1] - ERA_STOPS[i]) * (e[1] - age) / (e[1] - e[2]);
    }
    var hi = Math.log10(66), lo = Math.log10(0.0001);
    var f = (hi - Math.log10(Math.max(age, 0.0001))) / (hi - lo);
    return ERA_STOPS[4] + (ERA_STOPS[5] - ERA_STOPS[4]) * Math.min(1, Math.max(0, f));
  }
  function deepTime(age) {
    var x = (timeX(age) * 100).toFixed(2) + '%';
    var bar = el('div', { 'class': 'dt-bar' }, ERAS.map(function (e, i) {
      var seg = el('span', { title: e[0] });
      seg.style.width = ((ERA_STOPS[i + 1] - ERA_STOPS[i]) * 100) + '%';
      seg.style.background = e[3];
      return seg;
    }));
    var caret = el('span', { 'class': 'dt-caret' });
    caret.style.left = x;
    var line = el('span', { 'class': 'dt-line' });
    line.style.left = x;
    var ticks = el('div', { 'class': 'dt-ticks' }, DT_TICKS.map(function (tk) {
      var s = el('span', null, tk[1]);
      s.style.left = (tk[0] * 100) + '%';
      return s;
    }));
    return el('div', { 'class': 'deep-time', 'aria-hidden': 'true', title: 'Where this sits in Earth history (bar stretched toward the present)' }, [bar, caret, line, ticks]);
  }

  function isFiltered() {
    return state.kinds.size < KIND_ORDER.length || !!state.prov || !!state.q || !!state.chapter ||
      (!state.showSuggestions && state.suggestions.length > 0);
  }
  function matches(s) {
    if (!state.kinds.has(s.cat)) return false;
    if (s.suggested && !state.showSuggestions) return false;
    if (state.prov && s.prov !== state.prov) return false;
    if (state.chapter && s.chapter !== state.chapter) return false;
    if (state.q) {
      var hay = norm([s.name, PROV_NAME[s.prov], KINDS[s.cat].label, s.sub || '', s.why, (s.tags || []).join(' '), (periodOf(s) || [''])[0]].join(' '));
      var words = state.q.split(/\s+/);
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) === -1) return false;
    }
    return true;
  }
  function sortKey(s) { return s.name.replace(/^The\s+/i, ''); }
  function orderSites(list) {
    return list.slice().sort(function (a, b) {
      var sa = a.suggested ? 1 : 0, sb = b.suggested ? 1 : 0;
      if (sa !== sb) return sa - sb;
      if (sa) return (b.at || 0) - (a.at || 0);
      return (PROV_RANK[a.prov] - PROV_RANK[b.prov]) || sortKey(a).localeCompare(sortKey(b));
    });
  }

  var sugRow = null;
  function legendRow(glyphNode, long, short, count) {
    return el('button', { type: 'button', 'class': 'lg-row', 'aria-pressed': 'true' },
      [glyphNode, el('span', { 'class': 'long' }, long), el('span', { 'class': 'short' }, short), el('span', { 'class': 'count' }, String(count))]);
  }
  function buildLegend() {
    KIND_ORDER.forEach(function (k) {
      var n = SITES.filter(function (s) { return s.cat === k; }).length;
      var b = legendRow(glyph(k), KINDS[k].label, KINDS[k].short, n);
      b.addEventListener('click', function () {
        if (state.kinds.has(k)) state.kinds.delete(k); else state.kinds.add(k);
        b.setAttribute('aria-pressed', String(state.kinds.has(k)));
        render();
      });
      els.legend.append(b);
    });
    var hollow = sv('svg', { 'class': 'glyph', viewBox: '-9.5 -9.5 19 19', width: '15', height: '15', 'aria-hidden': 'true', focusable: 'false' });
    hollow.append(sv('path', { d: SHAPES.circle, 'class': 'glyph-mark is-hollow k-suggested' }));
    sugRow = legendRow(hollow, 'Member suggestions', 'Suggested', 0);
    sugRow.hidden = true;
    sugRow.addEventListener('click', function () {
      state.showSuggestions = !state.showSuggestions;
      sugRow.setAttribute('aria-pressed', String(state.showSuggestions));
      render();
    });
    els.legend.append(sugRow);
  }
  function updateSugRow() { if (!sugRow) return;
    sugRow.hidden = state.suggestions.length === 0;
    sugRow.querySelector('.count').textContent = String(state.suggestions.length);
  }
  function buildSelects() {
    PROVINCES.forEach(function (p) {
      var n = SITES.filter(function (s) { return s.prov === p[0]; }).length;
      els.prov.append(el('option', { value: p[0] }, p[1] + ' (' + n + ')'));
    });
    var sCat = $('#s-cat'), sProv = $('#s-prov');
    KIND_ORDER.forEach(function (k) { sCat.append(el('option', { value: k }, KINDS[k].label)); });
    sProv.append(el('option', { value: '' }, 'Choose…'));
    PROVINCES.forEach(function (p) { sProv.append(el('option', { value: p[0] }, p[1])); });
  }
  function fillFigures() {
    var provs = new Set(), oldest = 0;
    SITES.forEach(function (s) {
      provs.add(s.prov);
      if (s.age != null && s.age > oldest) oldest = s.age;
    });
    var _sp = $('#stat-provs'); if (_sp) _sp.textContent = String(provs.size);
    var _so = $('#stat-oldest'); if (_so) _so.textContent = (oldest / 1000).toFixed(1);
    ROOT.querySelectorAll('[data-credit]').forEach(function (p) {
      var s = findSite(p.getAttribute('data-credit'));
      if (s && s.photo) { p.replaceChildren(); add(p, creditNodes(s.photo)); }
    });
  }
  function clearFilters() {
    state.kinds = new Set(KIND_ORDER);
    state.showSuggestions = true;
    state.prov = '';
    state.q = '';
    els.legend.querySelectorAll('.lg-row').forEach(function (c) { c.setAttribute('aria-pressed', 'true'); });
    els.prov.value = '';
    els.q.value = '';
    state.chapter = '';
    if (els.chapter) els.chapter.value = '';
    render();
    if (map) { map.highlightProvince(''); map.fit(); }
  }

  function metaNodes(s) {
    var mark = glyph(s.cat, s.suggested);
    if (s.suggested) return [mark, el('span', null, 'Suggestion · ' + KINDS[s.cat].one)];
    var p = periodOf(s);
    if (!p) return [mark, el('span', null, kindText(s))];
    var sw = el('span', { 'class': 'sw', 'aria-hidden': 'true' });
    sw.style.background = p[2];
    return [mark, el('span', null, kindText(s)), el('span', { 'aria-hidden': 'true' }, '·'), sw, el('span', null, p[0])];
  }
  function thumbFor(s) {
    if (s.photo) return el('img', { 'class': 'thumb', src: s.photo.thumb, alt: '', loading: 'lazy', decoding: 'async', width: '52', height: '52' });
    var tile = el('span', { 'class': 'thumb', 'aria-hidden': 'true' });
    tile.append(glyph(s.cat, s.suggested));
    return tile;
  }
  function group(title, items) {
    var ul = el('ul');
    items.forEach(function (s) {
      var b = el('button', { type: 'button', 'class': 'site-row', 'data-id': s.id, 'aria-current': s.id === state.selected ? 'true' : 'false' },
        [thumbFor(s), el('span', { 'class': 'row-text' }, [el('span', { 'class': 'name' }, s.name), el('span', { 'class': 'meta' }, metaNodes(s))])]);
      b.addEventListener('click', function () { select(s.id, { from: 'list' }); });
      b.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse' && map) map.hot(s.id); });
      b.addEventListener('pointerleave', function () { if (map) map.hot(null); });
      ul.append(el('li', null, b));
    });
    return el('section', { 'class': 'group' }, [el('h3', null, [el('span', null, title), el('span', null, String(items.length))]), ul]);
  }
  function renderList() {
    var vis = state.order;
    var frag = document.createDocumentFragment();
    var curated = vis.filter(function (s) { return !s.suggested; });
    var sugg = vis.filter(function (s) { return s.suggested; });
    PROVINCES.forEach(function (p) {
      var items = curated.filter(function (s) { return s.prov === p[0]; });
      if (items.length) frag.append(group(p[1], items));
    });
    if (sugg.length) frag.append(group('Member suggestions', sugg));
    if (!vis.length) {
      var btn = el('button', { type: 'button', 'class': 'btn btn-sm' }, 'Clear filters');
      btn.addEventListener('click', clearFilters);
      frag.append(el('div', { 'class': 'empty' }, [el('p', null, 'No sites match these filters.'), btn]));
    }
    els.list.replaceChildren(frag);
    var nCur = curated.length, nSug = sugg.length;
    var text = isFiltered() ? 'Showing ' + nCur + ' of ' + SITES.length + ' sites' : SITES.length + ' sites';
    if (nSug) text += ' · ' + nSug + (nSug === 1 ? ' suggestion' : ' suggestions');
    els.listCount.textContent = text;
    els.clear.hidden = !isFiltered();
  }
  function markCurrentRow() {
    els.list.querySelectorAll('.site-row').forEach(function (b) {
      b.setAttribute('aria-current', b.getAttribute('data-id') === state.selected ? 'true' : 'false');
    });
  }

  function resolveName(s, node) {
    if (!caps.user || s.uid === caps.me) return;
    Promise.resolve(caps.user.profiles([s.uid])).then(function (ps) {
      var n = ps && ps[s.uid] && ps[s.uid].name;
      if (n && node.isConnected) node.textContent = 'Suggested by ' + n + '. Not yet checked by the chapter.';
    }).catch(function () {});
  }
  function removeZone(s) {
    var zone = el('div', { 'class': 'remove-zone' });
    var start = el('button', { type: 'button', 'class': 'btn btn-sm' }, 'Remove suggestion');
    start.addEventListener('click', function () {
      var yes = el('button', { type: 'button', 'class': 'btn btn-sm btn-solid' }, 'Remove');
      var no = el('button', { type: 'button', 'class': 'btn btn-sm' }, 'Keep');
      yes.addEventListener('click', function () {
        yes.disabled = true;
        removeSuggestion(s).then(function () {
          toast('Suggestion removed.');
          closeDetail();
        }).catch(function () {
          yes.disabled = false;
          toast("Couldn't remove the suggestion. Try again.");
        });
      });
      no.addEventListener('click', renderDetail);
      zone.replaceChildren(el('span', null, 'Remove this suggestion for everyone?'), yes, no);
    });
    zone.append(start);
    return zone;
  }
  function specRow(label, value, cls) {
    return el('div', { 'class': 'spec-row' }, [el('dt', null, label), el('dd', cls ? { 'class': cls } : null, value)]);
  }
  function renderDetail() {
    var s = findSite(state.selected);
    var d = els.detail;
    d.replaceChildren();
    if (!s) return;
    var top = el('header', { 'class': 'd-top' + (s.photo ? ' has-photo' : '') });
    if (s.photo) top.append(el('img', { src: s.photo.src, alt: 'Photo of ' + s.name, decoding: 'async', width: '640', height: '480' }));
    top.append(el('div', { 'class': 'd-head' }, [
      el('p', { 'class': 'kind-line' }, [glyph(s.cat, s.suggested), el('span', null, s.suggested ? 'Member suggestion · ' + KINDS[s.cat].one : kindText(s))]),
      el('h2', { id: 'detail-title' }, s.name),
      el('p', { 'class': 'd-prov' }, PROV_NAME[s.prov])
    ]));
    var close = iconButton('close', 'Close details', closeDetail);
    close.classList.add('sheet-close');
    top.append(close);
    d.append(top);
    d.setAttribute('aria-labelledby', 'detail-title');
    if (s.photo) d.append(el('p', { 'class': 'credit' }, creditNodes(s.photo)));

    var body = el('div', { 'class': 'd-body' });
    if (s.suggested) {
      var by = el('p', { 'class': 'by' }, s.uid === caps.me ? 'Suggested by you. Not yet checked by the chapter.' : 'Suggested by a chapter member. Not yet checked by the chapter.');
      body.append(by);
      resolveName(s, by);
    }
    body.append(el('p', { 'class': 'd-lead' }, s.why));
    var per = periodOf(s);
    if (per || s.ageText) {
      body.append(el('h3', null, 'Geologic time'));
      var row = el('div', { 'class': 'age' });
      if (per) {
        var chip = el('span', { 'class': 'period' }, per[0]);
        chip.style.background = per[2];
        chip.style.color = inkFor(per[2]);
        row.append(chip);
      }
      if (s.ageText) row.append(el('span', null, s.ageText));
      body.append(row);
      if (s.age != null) body.append(deepTime(s.age));
    }
    if (s.visit) body.append(el('h3', null, 'Visiting'), el('p', { 'class': 'body' }, s.visit));
    var rows = [];
    if (s.tags && s.tags.length) rows.push(specRow('Designations', s.tags.join(' · ')));
    rows.push(specRow('Pinned at', s.pin || (s.suggested ? 'Location given by the member' : 'The site itself')));
    rows.push(specRow('Coordinates', fmtCoords(s.lat, s.lon), 'coords'));
    body.append(el('dl', { 'class': 'spec' }, rows));
    if (s.link) {
      body.append(el('a', { 'class': 'btn more', href: s.link, target: '_blank', rel: 'noopener noreferrer' },
        [s.suggested ? 'Source link' : 'Read more', icon('external')]));
    }
    if (s.suggested) body.append(removeZone(s));
    var order = state.order;
    var i = -1;
    for (var j = 0; j < order.length; j++) if (order[j].id === s.id) { i = j; break; }
    if (i !== -1 && order.length > 1) {
      var prev = el('button', { type: 'button', 'class': 'btn btn-sm', disabled: i === 0 }, [icon('prev'), 'Previous']);
      var next = el('button', { type: 'button', 'class': 'btn btn-sm', disabled: i === order.length - 1 }, ['Next', icon('next')]);
      prev.addEventListener('click', function () { select(order[i - 1].id, { zoom: true }); });
      next.addEventListener('click', function () { select(order[i + 1].id, { zoom: true }); });
      body.append(el('div', { 'class': 'detail-nav' }, [prev, el('span', null, (i + 1) + ' of ' + order.length), next]));
    }
    d.append(body);
  }

  function placeDetail() {
    if (mq.matches) { if (els.detail.parentNode !== els.panel) els.panel.querySelector('.panel-bar').after(els.detail); }
    else if (els.detail.parentNode !== els.mapPane) els.mapPane.append(els.detail);
  }
  function updateHero() {
    var on = mq.matches && !state.panel && (!map || map.zoomLevel() < 1.3);
    els.stage.classList.toggle('hero-off', !on);
  }
  function showView() {
    var desktop = mq.matches;
    var open = desktop && state.panel;
    els.detail.hidden = !(state.view === 'detail' && state.selected);
    els.form.hidden = state.view !== 'suggest';
    els.listWrap.hidden = desktop ? state.view !== 'list' : state.view === 'suggest';
    els.stage.classList.toggle('is-panel-open', open);
    els.btnIndex.setAttribute('aria-expanded', String(open));
    els.panelBack.hidden = state.view === 'list';
    els.panelBack.lastChild.textContent = state.view === 'suggest' ? 'Back' : 'Index';
    els.panelTitle.hidden = state.view !== 'list';
    updateHero();
  }
  function select(id, opts) {
    opts = opts || {};
    var s = findSite(id);
    if (!s) return;
    if (state.view === 'suggest') stopPick();
    state.selected = id;
    state.view = 'detail';
    state.panel = true;
    placeDetail();
    renderDetail();
    showView();
    markCurrentRow();
    if (mq.matches) els.panel.scrollTop = 0;
    if (map) {
      map.hot(null);
      map.refreshSelection();
      if (opts.zoom || opts.from === 'list') map.zoomToSite(s);
      else if (mq.matches) map.rehome(s);
      else map.panToSite(s);
    }
    if (opts.from === 'list') {
      if (mq.matches) els.detail.focus({ preventScroll: true });
      else els.mapPane.scrollIntoView({ behavior: behavior(), block: 'start' });
    }
  }
  function closeDetail() {
    var id = state.selected;
    state.selected = null;
    state.view = 'list';
    showView();
    markCurrentRow();
    if (map) map.refreshSelection();
    if (mq.matches && id) {
      var row = els.list.querySelector('[data-id="' + CSS.escape(id) + '"]');
      if (row) row.focus();
    }
  }
  function showIndex() {
    if (!mq.matches) { els.listWrap.scrollIntoView({ behavior: behavior(), block: 'start' }); return; }
    if (state.view === 'suggest') closeSuggest();
    if (state.view === 'detail') closeDetail();
    if (!state.panel) {
      state.panel = true;
      showView();
      if (map) map.rehome();
    }
    els.panel.scrollTop = 0;
    els.q.focus({ preventScroll: true });
  }
  function closePanel() {
    if (state.picking) stopPick();
    var hadFocus = els.panel.contains(document.activeElement);
    state.selected = null;
    state.view = 'list';
    state.pickLL = null;
    state.panel = false;
    showView();
    markCurrentRow();
    if (map) { map.refreshSelection(); map.rehome(); }
    if (hadFocus) els.btnIndex.focus({ preventScroll: true });
  }

  var map = null;
  function initMap() {
    var d3 = window.d3;
    if (!d3) { $('#map-error').hidden = false; return null; }
    var svg = d3.select(ROOT).select('#geo-map-svg');
    var gZoom = svg.append('g');
    var grat = gZoom.append('path').attr('class', 'graticule');
    var gW = gZoom.append('g').attr('class', 'wl');
    var wlPaths = ['w1', 'w2', 'w3', 'w4'].map(function (c) { return gW.append('path').attr('class', c); });
    var gN = gZoom.append('g').attr('class', 'neighbors');
    var gP = gZoom.append('g').attr('class', 'provinces');
    var bordersPath = gZoom.append('path').attr('class', 'borders');
    var coastPath = gZoom.append('path').attr('class', 'coast');
    var gL = svg.append('g').attr('class', 'labels');
    var gLead = svg.append('g').attr('class', 'leaders');
    var gSL = svg.append('g').attr('class', 'site-labels');
    var gM = svg.append('g').attr('class', 'markers');
    var selLabel = svg.append('text').attr('class', 'sel-label').attr('visibility', 'hidden');
    var gPick = svg.append('g').attr('class', 'pick-mark').attr('visibility', 'hidden');
    gPick.append('circle').attr('r', 9);
    [[-16, 0, -6, 0], [6, 0, 16, 0], [0, -16, 0, -6], [0, 6, 0, 16]].forEach(function (l) {
      gPick.append('line').attr('x1', l[0]).attr('y1', l[1]).attr('x2', l[2]).attr('y2', l[3]);
    });
    var scaleBar = $('#scale-bar'), scaleLabel = $('#scale-label');

    var projection = buildProjection(d3);
    var geo = d3.geoPath(projection);
    var canada = BASEMAP.fitObject || { type: 'FeatureCollection', features: BASEMAP.provinces.features };
    var gratCfg = CONFIG && CONFIG.graticule ? CONFIG.graticule : null;
    var graticule = gratCfg
      ? d3.geoGraticule().extent(gratCfg.extent).step(gratCfg.step)()
      : d3.geoGraticule().extent([[-180, -85], [180, 85]]).step([10, 10])();
    var width = 0, height = 0, t = d3.zoomIdentity, ms = 1;
    var cb = [[0, 0], [1, 1]];
    var userMoved = false;
    var markers = gM.selectAll('g.site');
    var pos = new Map();
    var hotId = null;
    var lastSelected = null;
    var measure = document.createElement('canvas').getContext('2d');
    var widths = new Map();
    function textWidth(name, bold) {
      var key = (bold ? 'b:' : '') + name;
      var w = widths.get(key);
      if (w == null) {
        if (bold) {
          measure.font = '600 12' + LABEL_FONT;
          w = measure.measureText(name.toUpperCase()).width + name.length * 0.1 * 12;
        } else {
          measure.font = '500 11.5' + LABEL_FONT;
          w = measure.measureText(name).width;
        }
        widths.set(key, w);
      }
      return w;
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { widths.clear(); layout(); });
    function overlaps(a, list) {
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) return true;
      }
      return false;
    }
    function mapLabelBox(d, x, y, text) {
      var key = d.type + ':' + text;
      var w = widths.get(key);
      if (w == null) {
        var size = d.type === 'prov' ? 10 : d.type === 'water' ? (d.lake ? 9 : 10) : 9.5;
        var track = d.type === 'prov' ? 0.22 : d.type === 'water' ? (d.lake ? 0.2 : 0.34) : 0.28;
        measure.font = (d.type === 'water' ? '500 ' : '600 ') + size + LABEL_FONT;
        w = measure.measureText(text.toUpperCase()).width + text.length * track * size;
        widths.set(key, w);
      }
      return [x - w / 2 - 2, y - 10, x + w / 2 + 2, y + 4];
    }
    function rightEdge() {
      return mq.matches && state.panel ? width - els.panel.offsetWidth - 12 : width - 58;
    }
    function topEdge() { return mq.matches && els.nav ? els.nav.offsetHeight + 4 : 4; }
    function bottomEdge() { return mq.matches ? height - 80 : height - 54; }
    function placeLabels(pts, sp, ss, obstacles, edge, top, bottom) {
      var chosen = [];
      if (t.k >= 2.6) {
        var boxes = obstacles.concat(pts.map(function (p) { var r = 7.2 * ms; return [p.x - r, p.y - r, p.x + r, p.y + r]; }));
        if (sp && ss) {
          var sw = textWidth(ss.name, true), so = 12 + 6 * ms;
          boxes.push(sp[0] + so + sw > edge ? [sp[0] - so - sw, sp[1] - 9, sp[0] - so, sp[1] + 7] : [sp[0] + so, sp[1] - 9, sp[0] + so + sw, sp[1] + 7]);
        }
        var cand = pts.filter(function (p) {
          return p.d.id !== state.selected && p.x > -20 && p.x < edge + 20 && p.y > top - 20 && p.y < height + 20;
        }).sort(function (a, b) { return ((b.d.id === hotId) - (a.d.id === hotId)) || (a.y - b.y); });
        cand.forEach(function (p) {
          var w = textWidth(p.d.name, false), h = 13, off = 6 + 7 * ms;
          var options = [[p.x + off, p.y - h / 2], [p.x - off - w, p.y - h / 2], [p.x - w / 2, p.y - off - h], [p.x - w / 2, p.y + off]];
          for (var i = 0; i < options.length; i++) {
            var x0 = options[i][0], y0 = options[i][1];
            var box = [x0 - 2, y0 - 1, x0 + w + 2, y0 + h + 1];
            if (box[0] < 2 || box[2] > edge || box[1] < top || box[3] > bottom) continue;
            if (overlaps(box, boxes)) continue;
            boxes.push(box);
            chosen.push({ id: p.d.id, name: p.d.name, x: x0, y: y0 + h - 3 });
            break;
          }
        });
      }
      gSL.selectAll('text').data(chosen, function (c) { return c.id; }).join('text')
        .attr('x', function (c) { return c.x.toFixed(1); }).attr('y', function (c) { return c.y.toFixed(1); })
        .text(function (c) { return c.name; });
    }

    var labelData = []; // chapter-config maps: curated place labels; site labels are placed dynamically
    if (CONFIG && CONFIG.labels) {
      (CONFIG.labels.provinces || []).forEach(function (p) { labelData.push({ type: 'prov', code: p[0], lon: p[1], lat: p[2], min: p[3] || 0 }); });
      (CONFIG.labels.water || []).forEach(function (w) { labelData.push({ type: 'water', text: w[0], lon: w[1], lat: w[2], min: w[3] || 0, lake: !!w[4] }); });
      (CONFIG.labels.nation || []).forEach(function (n) { labelData.push({ type: 'nation', text: n[0], lon: n[1], lat: n[2], min: 0 }); });
    }
    var labels = gL.selectAll('text').data(labelData).join('text')
      .attr('class', function (d) { return d.type === 'prov' ? 'lbl-prov' : d.type === 'water' ? 'lbl-water' + (d.lake ? ' is-lake' : '') : 'lbl-nation'; })
      .text(function (d) { return d.text || d.code; });

    var zoom = d3.zoom().scaleExtent([0.5, 60]).on('zoom', function (ev) {
      t = ev.transform;
      gZoom.attr('transform', t);
      if (ev.sourceEvent) { hideTip(); userMoved = true; }
      layout();
      updateHero();
    });
    svg.call(zoom);
    svg.on('click', function (ev) {
      if (!state.picking) return;
      var p = d3.pointer(ev, svg.node());
      var ll = projection.invert(t.invert(p));
      if (ll && isFinite(ll[0]) && isFinite(ll[1])) onPicked(ll);
    });
    var llFrame = 0, llPoint = null;
    svg.on('pointermove.ll', function (ev) {
      if (ev.pointerType !== 'mouse') return;
      llPoint = d3.pointer(ev, svg.node());
      if (llFrame) return;
      llFrame = requestAnimationFrame(function () {
        llFrame = 0;
        var ll = llPoint && projection.invert(t.invert(llPoint));
        els.cursorLL.textContent = ll && isFinite(ll[0]) && isFinite(ll[1]) ? 'Pointer ' + fmtCoords(ll[1], ll[0]) : '';
      });
    });
    svg.on('pointerleave.ll', function () { llPoint = null; els.cursorLL.textContent = ''; });

    function project(list) {
      list.forEach(function (s) { s.xy = projection([s.lon, s.lat]); });
    }
    function refBox() {
      if (!mq.matches) return [[10, 12], [width - 48, height - 52]];
      return [[(els.hero ? els.hero.offsetLeft + els.hero.offsetWidth + 24 : 24), (els.nav ? els.nav.offsetHeight + 12 : 12)], [width - 76, height - 84]];
    }
    function visibleBox() {
      if (!mq.matches || !state.panel) return refBox();
      return [[Math.max(24, els.hero ? els.hero.offsetLeft : 24), (els.nav ? els.nav.offsetHeight + 12 : 12)], [width - els.panel.offsetWidth - 76, height - 84]];
    }
    function homeTransform() {
      var b = visibleBox();
      var k = Math.min((b[1][0] - b[0][0]) / (cb[1][0] - cb[0][0]), (b[1][1] - b[0][1]) / (cb[1][1] - cb[0][1]));
      return d3.zoomIdentity.translate((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2).scale(k)
        .translate(-(cb[0][0] + cb[1][0]) / 2, -(cb[0][1] + cb[1][1]) / 2);
    }
    function goHome(animate) {
      userMoved = false;
      var target = homeTransform();
      svg.interrupt();
      if (animate && dur()) svg.transition().duration(dur()).call(zoom.transform, target);
      else svg.call(zoom.transform, target);
    }
    function rehome(s) {
      if (!userMoved) goHome(true);
      else if (s) reveal(s);
    }
    function reveal(s) {
      var p = pos.get(s.id);
      if (!p) return;
      var b = visibleBox();
      if (p[0] < b[0][0] || p[0] > b[1][0] || p[1] < b[0][1] || p[1] > b[1][1]) panToSite(s);
    }
    function resize() {
      var r = els.mapPane.getBoundingClientRect();
      var w = Math.round(r.width), h = Math.round(r.height);
      if (w < 10 || h < 10 || (w === width && h === height)) return;
      var keep = null;
      if (width && userMoved) {
        var c = projection.invert(t.invert([width / 2, height / 2]));
        if (c) keep = { c: c, k: t.k };
      }
      width = w; height = h;
      svg.attr('viewBox', '0 0 ' + w + ' ' + h);
      projection.fitExtent(refBox(), canada);
      cb = geo.bounds(canada);
      grat.attr('d', geo(graticule));
      var wl = geo(BASEMAP.waterline);
      wlPaths.forEach(function (p) { p.attr('d', wl); });
      gN.selectAll('path').data(BASEMAP.neighbors.features).join('path').attr('d', geo);
      gP.selectAll('path').data(BASEMAP.provinces.features).join('path').attr('d', geo);
      bordersPath.attr('d', geo(BASEMAP.borders));
      coastPath.attr('d', geo(BASEMAP.coast));
      highlightProvince(state.prov);
      project(allSites());
      zoom.extent([[0, 0], [w, h]]).translateExtent([[-w, -h], [w * 2, h * 2]]);
      if (keep) {
        var p = projection(keep.c);
        svg.interrupt();
        svg.call(zoom.transform, d3.zoomIdentity.translate(w / 2, h / 2).scale(keep.k).translate(-p[0], -p[1]));
      } else {
        goHome(false);
      }
    }
    function dodge(pts) {
      var n = pts.length;
      for (var iter = 0; iter < 10; iter++) {
        var moved = false;
        for (var i = 0; i < n; i++) {
          var a = pts[i];
          for (var j = i + 1; j < n; j++) {
            var b = pts[j];
            var min = a.r + b.r;
            var dx = b.x - a.x, dy = b.y - a.y;
            var d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            var dist = Math.sqrt(d2);
            if (dist < 0.01) {
              var ang = (i * 2.399963 + j * 0.7) % (Math.PI * 2);
              dx = Math.cos(ang); dy = Math.sin(ang); dist = 1;
            }
            var push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
            a.x -= ux * push; a.y -= uy * push;
            b.x += ux * push; b.y += uy * push;
            moved = true;
          }
        }
        if (!moved) break;
      }
    }
    function updateScale() {
      var a = projection.invert(t.invert([width / 2 - 50, height / 2]));
      var b = projection.invert(t.invert([width / 2 + 50, height / 2]));
      if (!a || !b) return;
      var kmPerPx = d3.geoDistance(a, b) * 6371 / 100;
      var nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
      var pick = nice[0];
      for (var i = 0; i < nice.length; i++) if (nice[i] / kmPerPx <= 120) pick = nice[i];
      scaleBar.style.width = Math.round(pick / kmPerPx) + 'px';
      scaleLabel.textContent = pick.toLocaleString('en-CA') + ' km';
    }
    function layout() {
      if (!width) return;
      var fullNames = (cb[1][0] - cb[0][0]) * t.k >= 1200;
      var edge = rightEdge();
      var top = topEdge(), bottom = bottomEdge();
      var left = mq.matches && !state.panel && t.k < 1.3 && els.hero ? els.hero.offsetLeft + els.hero.offsetWidth + 8 : 4;
      var right = mq.matches && state.panel ? width - els.panel.offsetWidth - 4 : width - 4;
      var obstacles = [];
      labels.each(function (d) {
        var p = t.apply(projection([d.lon, d.lat]));
        var text = d.text;
        if (d.type === 'prov') {
          text = fullNames ? (PROV_CODE_TO_NAME[d.code] || PROV_NAME[d.code] || d.code) : d.code;
          if (this.textContent !== text) this.textContent = text;
        }
        var box = mapLabelBox(d, p[0], p[1], text);
        var show = t.k >= d.min && box[0] > left && box[2] < right && box[1] > top && box[3] < bottom;
        this.setAttribute('x', p[0].toFixed(1));
        this.setAttribute('y', p[1].toFixed(1));
        this.setAttribute('visibility', show ? 'visible' : 'hidden');
        if (show && t.k >= 2.6) obstacles.push(box);
      });
      var wlOpacity = Math.max(0.4, Math.min(1, 1.25 - 0.15 * t.k));
      gW.attr('opacity', wlOpacity.toFixed(2));
      var nextMs = Math.min(1.12, 0.74 + 0.13 * Math.log2(t.k));
      if (Math.abs(nextMs - ms) > 0.004) { ms = nextMs; gM.node().style.setProperty('--ms', ms.toFixed(3)); }
      var pts = [];
      markers.each(function (d) {
        if (!d.xy) return;
        var p = t.apply(d.xy);
        pts.push({ d: d, node: this, ax: p[0], ay: p[1], x: p[0], y: p[1], r: (d.id === state.selected ? 10.5 : 7.4) * ms });
      });
      dodge(pts);
      pos.clear();
      pts.forEach(function (p) {
        p.node.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
        pos.set(p.d.id, [p.x, p.y]);
      });
      var moved = pts.filter(function (p) { var dx = p.x - p.ax, dy = p.y - p.ay; return dx * dx + dy * dy > 9; });
      var key = function (p) { return p.d.id; };
      gLead.selectAll('line').data(moved, key).join('line')
        .attr('x1', function (p) { return p.ax; }).attr('y1', function (p) { return p.ay; })
        .attr('x2', function (p) { return p.x; }).attr('y2', function (p) { return p.y; });
      gLead.selectAll('circle').data(moved, key).join('circle').attr('r', 1.6)
        .attr('cx', function (p) { return p.ax; }).attr('cy', function (p) { return p.ay; });
      var sp = state.selected ? pos.get(state.selected) : null;
      var ss = sp ? findSite(state.selected) : null;
      if (sp && ss) {
        var off = 12 + 6 * ms;
        selLabel.text(ss.name).attr('visibility', 'visible').attr('text-anchor', 'start')
          .attr('x', sp[0] + off).attr('y', sp[1] + 4.5);
        var tw = selLabel.node().getComputedTextLength();
        if (sp[0] + off + tw > edge) selLabel.attr('text-anchor', 'end').attr('x', sp[0] - off);
      } else {
        selLabel.attr('visibility', 'hidden');
      }
      placeLabels(pts, sp, ss, obstacles, edge, top, bottom);
      if (state.pickLL) {
        var pp = t.apply(projection(state.pickLL));
        gPick.attr('transform', 'translate(' + pp[0].toFixed(1) + ',' + pp[1].toFixed(1) + ')').attr('visibility', 'visible');
      } else {
        gPick.attr('visibility', 'hidden');
      }
      updateScale();
    }
    function showTip(d) {
      var p = pos.get(d.id);
      var right = mq.matches && state.panel ? width - els.panel.offsetWidth : width;
      if (!p || p[0] < 0 || p[0] > right || p[1] < 0 || p[1] > height) { hideTip(); return; }
      var tip = els.tip;
      tip.replaceChildren(
        d.photo ? el('img', { src: d.photo.src, alt: '', width: '168', height: '96' }) : '',
        el('span', { 'class': 't-kind' }, d.suggested ? 'Suggestion · ' + KINDS[d.cat].one : kindText(d)), d.name);
      tip.hidden = false;
      var w = tip.offsetWidth, h = tip.offsetHeight;
      var x = Math.min(Math.max(p[0], w / 2 + 8), right - w / 2 - 8);
      tip.classList.toggle('is-below', p[1] - h - 24 < 0);
      tip.style.left = x + 'px';
      tip.style.top = p[1] + 'px';
    }
    function hideTip() { els.tip.hidden = true; }
    function renderMarkers(vis) {
      markers = gM.selectAll('g.site').data(vis, function (d) { return d.id; }).join(function (enter) {
        var g = enter.append('g').attr('class', 'site');
        g.append('circle').attr('class', 'halo').attr('r', 15);
        g.append('circle').attr('class', 'hit').attr('r', 12);
        g.append('path').attr('class', 'mark');
        g.on('click', function (ev, d) {
          if (state.picking) return;
          ev.stopPropagation();
          hideTip();
          select(d.id, { from: 'map' });
        });
        g.on('pointerenter', function (ev, d) { if (ev.pointerType === 'mouse') showTip(d); });
        g.on('pointerleave', hideTip);
        return g;
      });
      markers.attr('data-kind', function (d) { return d.cat; })
        .classed('is-suggestion', function (d) { return !!d.suggested; });
      markers.select('path.mark').attr('d', function (d) { return SHAPES[KINDS[d.cat].shape]; });
      refreshSelection();
    }
    function raiseSelected() {
      markers.filter(function (d) { return d.id === state.selected; }).raise();
    }
    function refreshSelection() {
      markers.classed('is-selected', function (d) { return d.id === state.selected; });
      raiseSelected();
      if (state.selected && state.selected !== lastSelected && !reduceMotion.matches) {
        var node = markers.filter(function (d) { return d.id === state.selected; });
        if (!node.empty()) {
          var ring = node.append('circle').attr('class', 'ping').attr('r', 12);
          setTimeout(function () { ring.remove(); }, 950);
        }
      }
      lastSelected = state.selected;
      layout();
    }
    function hot(id) {
      if (id === hotId) return;
      hotId = id;
      markers.classed('is-hot', function (d) { return d.id === id; });
      if (id) {
        markers.filter(function (d) { return d.id === id; }).raise();
        var s = findSite(id);
        if (s) showTip(s);
      } else {
        raiseSelected();
        hideTip();
      }
    }
    function centreOn(s, k) {
      if (!s.xy) return;
      userMoved = true;
      var b = visibleBox();
      var cx = (b[0][0] + b[1][0]) / 2;
      var cy = mq.matches ? (b[0][1] + b[1][1]) / 2 : Math.max(64, height * 0.2);
      var target = d3.zoomIdentity.translate(cx, cy).scale(k).translate(-s.xy[0], -s.xy[1]);
      svg.transition().duration(dur()).call(zoom.transform, target);
    }
    function zoomToSite(s) { centreOn(s, Math.max(t.k, 5)); }
    function panToSite(s) { centreOn(s, t.k); }
    function zoomToProvince(code) {
      if (hasChapterBasemap) {
        var bc = PROV_NAME_TO_CODE[code] || '';
        var bf = bc ? BASEMAP.provinces.features.find(function (x) { return x.properties && x.properties.code === bc; }) : null;
        if (!bf) return;
        var bb = geo.bounds(bf), bv = visibleBox();
        var bk = Math.min(60, 0.9 / Math.max((bb[1][0] - bb[0][0]) / (bv[1][0] - bv[0][0]), (bb[1][1] - bb[0][1]) / (bv[1][1] - bv[0][1])));
        userMoved = true;
        var bt = d3.zoomIdentity.translate((bv[0][0] + bv[1][0]) / 2, (bv[0][1] + bv[1][1]) / 2).scale(Math.max(0.6, bk))
          .translate(-(bb[0][0] + bb[1][0]) / 2, -(bb[0][1] + bb[1][1]) / 2);
        svg.transition().duration(dur()).call(zoom.transform, bt);
        return;
      }
      var pts = { type: 'FeatureCollection', features: allSites().filter(function (s) { return s.prov === code; }).map(function (s) { return { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: {} }; }) };
      if (!pts.features.length) return;
      var b = geo.bounds(pts), v = visibleBox();
      var k = Math.min(60, 0.9 / Math.max((b[1][0] - b[0][0]) / (v[1][0] - v[0][0]), (b[1][1] - b[0][1]) / (v[1][1] - v[0][1])));
      userMoved = true;
      var target = d3.zoomIdentity.translate((v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2).scale(Math.max(0.6, k))
        .translate(-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2);
      svg.transition().duration(dur()).call(zoom.transform, target);
    }
    function fit() { goHome(true); }
    function highlightProvince(code) {
      if (hasChapterBasemap) {
        var bc = PROV_NAME_TO_CODE[code] || '';
        gP.selectAll('path').classed('is-dim', function (d) { return !!bc && d.properties.code !== bc; });
        return;
      }
      // Common map: basemap countries stay undimmed; the region filter is
      // carried by markers/list (province polygons do not exist here).
      void code;
    }
    function provinceAt(ll) {
      if (hasChapterBasemap) {
        var f = BASEMAP.provinces.features.find(function (x) { return d3.geoContains(x, ll); });
        return f ? (PROV_CODE_TO_NAME[f.properties.code] || '') : '';
      }
      return '';
    }
    $('#zoom-in').addEventListener('click', function () { userMoved = true; svg.transition().duration(dur() / 2).call(zoom.scaleBy, 1.8); });
    $('#zoom-out').addEventListener('click', function () { userMoved = true; svg.transition().duration(dur() / 2).call(zoom.scaleBy, 1 / 1.8); });
    $('#zoom-fit').addEventListener('click', fit);
    els.mapPane.addEventListener('pointerleave', function () { if (!hotId) hideTip(); });
    new ResizeObserver(function () { resize(); }).observe(els.mapPane);
    resize();
    return {
      renderMarkers: renderMarkers, refreshSelection: refreshSelection, zoomToSite: zoomToSite, panToSite: panToSite,
      zoomToProvince: zoomToProvince, fit: fit, rehome: rehome, highlightProvince: highlightProvince, hot: hot,
      project: project, provinceAt: provinceAt, layout: layout, zoomLevel: function () { return t.k; }
    };
  }

  function render() {
    var vis = allSites().filter(matches);
    state.order = orderSites(vis);
    renderList();
    if (map) map.renderMarkers(vis);
    if (state.view === 'detail') renderDetail();
  }

  function readNum(v) {
    var n = parseFloat(String(v).replace(',', '.').trim());
    return isFinite(n) ? n : null;
  }
  function startPick() {
    if (!map) return;
    state.picking = true;
    els.mapPane.classList.add('is-picking');
    els.pickBanner.hidden = false;
    if (!mq.matches) els.mapPane.scrollIntoView({ behavior: behavior(), block: 'start' });
  }
  function stopPick() {
    state.picking = false;
    els.mapPane.classList.remove('is-picking');
    els.pickBanner.hidden = true;
  }
  function onPicked(ll) {
    state.pickLL = ll;
    $('#s-lat').value = ll[1].toFixed(4);
    $('#s-lon').value = ll[0].toFixed(4);
    var code = map ? map.provinceAt(ll) : '';
    if (code) $('#s-prov').value = code;
    stopPick();
    if (map) map.layout();
    if (!mq.matches) els.form.scrollIntoView({ behavior: behavior(), block: 'start' });
  }
  function syncPickFromInputs() {
    var lat = readNum($('#s-lat').value), lon = readNum($('#s-lon').value);
    state.pickLL = lat != null && lon != null ? [lon, lat] : null;
    if (map) map.layout();
  }
  function openSuggest() {
    state.view = 'suggest';
    state.panel = true;
    els.formError.hidden = true;
    if (state.prov && !$('#s-prov').value) $('#s-prov').value = state.prov;
    showView();
    if (map) map.rehome();
    if (mq.matches) els.panel.scrollTop = 0;
    else els.form.scrollIntoView({ behavior: behavior(), block: 'start' });
    $('#s-name').focus({ preventScroll: true });
  }
  function closeSuggest() {
    stopPick();
    state.pickLL = null;
    state.view = state.selected ? 'detail' : 'list';
    showView();
    if (map) map.layout();
  }
  function validate(v) {
    if (!v.name) return "Add the site's name.";
    if (!v.prov) return 'Choose the region.';
    if (v.lat == null || v.lon == null) return 'Add a location: pick it on the map, or type the latitude and longitude.';
    if (v.lat < -85 || v.lat > 85 || v.lon < -180 || v.lon > 180) return 'That location is outside the valid latitude/longitude range.';
    if (!v.why) return 'Say in a sentence or two why the site matters.';
    if (v.link && !/^https:\/\/\S+$/i.test(v.link)) return 'The source link must start with https://';
    return '';
  }
  function submitSuggestion(ev) {
    ev.preventDefault();
    var v = {
      name: $('#s-name').value.trim(), cat: $('#s-cat').value, prov: $('#s-prov').value,
      lat: readNum($('#s-lat').value), lon: readNum($('#s-lon').value),
      why: $('#s-why').value.trim(), visit: $('#s-visit').value.trim(), link: $('#s-link').value.trim()
    };
    var err = validate(v);
    if (err) { els.formError.textContent = err; els.formError.hidden = false; return; }
    els.formError.hidden = true;
    if (v.cat === 'fossils') { v.lat = Math.round(v.lat * 10) / 10; v.lon = Math.round(v.lon * 10) / 10; }
    else { v.lat = Math.round(v.lat * 10000) / 10000; v.lon = Math.round(v.lon * 10000) / 10000; }
    v.at = Date.now();
    var btn = $('#s-submit');
    btn.disabled = true;
    addSuggestion(v).then(function () {
      $('#suggest').reset();
      closeSuggest();
      toast('Suggestion added. It shows on the map with an outlined marker.');
    }).catch(function (e) {
      var code = e && e.code;
      if (code === 'invalid_argument') {
        els.formError.textContent = "You can't add suggestions to this map. Ask its owner for Contributor access.";
        els.btnSuggest.hidden = true;
      } else if (code === 'quota_exceeded') {
        els.formError.textContent = 'The suggestion list is full. Ask the owner to clear checked suggestions.';
      } else {
        els.formError.textContent = "Couldn't save the suggestion. Check your connection and try again.";
      }
      els.formError.hidden = false;
    }).then(function () { btn.disabled = false; });
  }
  var LS_KEY = 'igym-geo-map-suggestions:' + MODE + ':' + ((ROOT && ROOT.dataset.code) || 'global');
  // Restored 2026-12-21 (was called by loadLocalSuggestions but never defined
  // in the common engine, so saved suggestions always loaded as []): adapted
  // from ca-atlas-app.js cleanSuggestion to the common stored shape — cat is
  // a KINDS key, prov is the full region name, coords use validate()'s ranges.
  function cleanSuggestion(uid, itemId, it) {
    if (!it || typeof it !== 'object') return null;
    var str = function (v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; };
    var name = str(it.name, 80), why = str(it.why, 400), lat = Number(it.lat), lon = Number(it.lon);
    if (!name || !why || !KINDS[it.cat] || !str(it.prov, 120)) return null;
    if (!isFinite(lat) || !isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) return null;
    var link = str(it.link, 300);
    return {
      id: 'sg-' + uid + '-' + itemId, uid: uid, itemId: itemId, suggested: true, name: name, cat: it.cat, prov: str(it.prov, 120),
      lat: lat, lon: lon, why: why, visit: str(it.visit, 300), link: /^https:\/\/\S+$/i.test(link) ? link : null,
      at: Number(it.at) || 0, tags: []
    };
  }
  function loadLocalSuggestions() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.map(function (it) { return cleanSuggestion('local', String(it.itemId || ''), it); }).filter(Boolean);
    } catch (e) { return []; }
  }
  function saveLocalSuggestions(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) { /* private mode: suggestions last for this visit only */ }
  }
  function refreshLocalSuggestions() {
    state.suggestions = loadLocalSuggestions();
    if (map) map.project(state.suggestions);
    updateSugRow();
    if (state.selected && !findSite(state.selected)) { state.selected = null; if (state.view === 'detail') state.view = 'list'; showView(); }
    render();
  }
  function addSuggestion(item) {
    return Promise.resolve().then(function () {
      var id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var stored = Object.assign({}, item, { uid: 'local', itemId: id });
      saveLocalSuggestions(loadLocalSuggestions().concat([stored]));
      refreshLocalSuggestions();
      return null;
    });
  }
  function removeSuggestion(s) {
    return Promise.resolve().then(function () {
      saveLocalSuggestions(loadLocalSuggestions().filter(function (x) { return x.itemId !== s.itemId; }));
      refreshLocalSuggestions();
      return null;
    });
  }
  function onSuggestions() {
    refreshLocalSuggestions();
  }

  var KIND_LABEL_TO_KEY = {
    'fossil site': 'fossils', 'fossil sites': 'fossils',
    'landform': 'landforms', 'landforms': 'landforms',
    'rocks & minerals': 'rocks', 'rocks and minerals': 'rocks',
    'museum': 'museums', 'museums': 'museums',
    'impact crater': 'landforms'
  };
  var KIND_SHAPES = ['circle', 'diamond', 'triangle', 'square'];
  function ensureKind(label) {
    var trimmed = String(label || '').trim();
    if (!trimmed) return 'landforms';
    var key = KIND_LABEL_TO_KEY[trimmed.toLowerCase()] ||
      trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sites';
    if (!KINDS[key]) {
      KINDS[key] = { label: trimmed, short: trimmed, one: trimmed, shape: KIND_SHAPES[Object.keys(KINDS).length % KIND_SHAPES.length] };
      KIND_ORDER.push(key);
    }
    return key;
  }
  function slugifyName(name) {
    return String(name || 'site').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site';
  }
  function normalizeGeoFeatures(features, fallbackChapter) {
    var out = [];
    (features || []).forEach(function (f, i) {
      if (!f || !f.geometry) return;
      var p = f.properties || {};
      var ll = null;
      if (f.geometry.type === 'Point') ll = f.geometry.coordinates;
      else if (window.d3 && d3.geoCentroid) ll = d3.geoCentroid(f);
      if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return;
      var chapterCode = String(p.chapterCode || (fallbackChapter && fallbackChapter.code) || '');
      var chapterName = String(p.chapterName || (fallbackChapter && fallbackChapter.name) || '');
      out.push({
        id: f.id || slugifyName(p.name) + '-' + (i + 1),
        name: String(p.name || 'Unnamed site'),
        cat: ensureKind(p.category),
        prov: String(p.region || chapterName || 'Other sites'),
        lat: ll[1], lon: ll[0],
        age: typeof p.ageMa === 'number' ? p.ageMa : null,
        ageText: p.ageText || '',
        period: p.period || '',
        sub: p.sub || '',
        why: p.description || '',
        visit: p.visiting || '',
        tags: String(p.designations || '').split(';').map(function (t) { return t.trim(); }).filter(Boolean),
        pin: p.pinnedAt || '',
        link: p.linkUrl || '',
        chapter: chapterCode,
        chapterName: chapterName,
        suggested: false,
        photo: p.imageUrl ? {
          src: p.imageUrl, thumb: p.thumbUrl || p.imageUrl,
          artist: p.photoArtist || '', license: p.photoLicense || '',
          licenseUrl: p.photoLicenseUrl || '', page: p.photoPage || ''
        } : null
      });
    });
    return out;
  }
  function buildChapterSelect() {
    var sel = els.chapter;
    if (!sel) return;
    sel.replaceChildren();
    sel.append(el('option', { value: '' }, 'All chapters'));
    CHAPTERS_META.forEach(function (c) {
      sel.append(el('option', { value: c.code }, c.name + (c.featureCount ? ' (' + c.featureCount + ')' : '')));
    });
    sel.addEventListener('change', function () {
      state.chapter = sel.value;
      render();
      if (map) map.fit();
    });
  }
  function fitObjectFor(countriesFc, sitesList) {
    // Fit to the matched country outlines (chapter country, or every chapter
    // country's outline in global mode) — far better than a padded bbox
    // polygon, whose extreme-north point blows up Mercator scale.
    if (countriesFc) {
      var wants = MODE === 'chapter'
        ? [ROOT && ROOT.dataset.chapterName ? norm(ROOT.dataset.chapterName) : '']
        : CHAPTERS_META.map(function (c) { return norm(c.name || ''); });
      var wantSet = {};
      wants.forEach(function (w) { if (w) wantSet[w] = true; });
      var matched = countriesFc.features.filter(function (f) {
        return wantSet[norm((f.properties && (f.properties.name || f.properties.admin)) || '')];
      });
      if (matched.length) return { type: 'FeatureCollection', features: matched };
    }
    var west = Infinity, east = -Infinity, south = Infinity, north = -Infinity, found = false;
    sitesList.forEach(function (s) {
      found = true;
      west = Math.min(west, s.lon); east = Math.max(east, s.lon);
      south = Math.min(south, s.lat); north = Math.max(north, s.lat);
    });
    if (!found) return { type: 'FeatureCollection', features: [] };
    if (east - west < 2) { west -= 1; east += 1; }
    if (north - south < 2) { south -= 1; north += 1; }
    var w = west - 2, e2 = east + 2, s2 = south - 2, n2 = north + 2;
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w, s2], [e2, s2], [e2, n2], [w, n2], [w, s2]]] } }] };
  }
  function bootstrapGeoData() {
    var dataPromise = fetch(GEO_ENDPOINT, { headers: { accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('geo-map HTTP ' + r.status);
      return r.json();
    });
    var basemapPromise = CONFIG && CONFIG.basemapUrl
      ? fetch(CONFIG.basemapUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      : (COUNTRIES_URL
        ? fetch(COUNTRIES_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        : Promise.resolve(null));
    return Promise.all([dataPromise, basemapPromise]).then(function (results) {
      var data = results[0], basemapData = results[1];
      if (MODE === 'global') {
        CHAPTERS_META = Array.isArray(data.chapters) ? data.chapters : [];
        SITES = normalizeGeoFeatures((data.geojson && data.geojson.features) || [], null);
      } else {
        var one = { code: String(data.chapterCode || ''), name: String(data.chapterName || (ROOT && ROOT.dataset.chapterName) || '') };
        CHAPTERS_META = one.code ? [one] : [];
        SITES = normalizeGeoFeatures((data.geojson && data.geojson.features) || [], one);
      }
      var counts = {};
      SITES.forEach(function (s) { if (s.prov) counts[s.prov] = (counts[s.prov] || 0) + 1; });
      if (CONFIG && Array.isArray(CONFIG.provinces) && CONFIG.provinces.length) {
        // Chapter config: bespoke geographic region order (incl. regions with
        // zero sites), then any unexpected site regions by count.
        var ordered = [];
        CONFIG.provinces.forEach(function (p) { if (p && p[1] && ordered.indexOf(p[1]) < 0) ordered.push(p[1]); });
        Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).forEach(function (r) {
          if (ordered.indexOf(r) < 0) ordered.push(r);
        });
        PROVINCES = ordered.map(function (r) { return [r, r]; });
      } else {
        PROVINCES = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).map(function (r) { return [r, r]; });
      }
      buildProvinceMeta();
      KIND_ORDER.forEach(function (k) { state.kinds.add(k); });
      if (CONFIG && CONFIG.basemapUrl && basemapData && basemapData.provinces && Array.isArray(basemapData.provinces.features)) {
        hasChapterBasemap = true;
        BASEMAP.provinces = basemapData.provinces;
        BASEMAP.neighbors = basemapData.neighbors && Array.isArray(basemapData.neighbors.features)
          ? basemapData.neighbors : { type: 'FeatureCollection', features: [] };
        BASEMAP.waterline = basemapData.waterline || null;
        BASEMAP.borders = basemapData.borders || null;
        BASEMAP.coast = basemapData.coast || null;
        BASEMAP.fitObject = basemapData.provinces;
      } else {
        var countryFeatures = basemapData && Array.isArray(basemapData.features) ? basemapData.features : [];
        BASEMAP.provinces = { type: 'FeatureCollection', features: countryFeatures };
        BASEMAP.fitObject = fitObjectFor(basemapData, SITES);
      }
      caps.downloads = {
        save: function (args) {
          return Promise.resolve().then(function () {
            var blob = new Blob([args.data], { type: 'text/csv;charset=utf-8;' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = args.filename;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          });
        }
      };
      state.suggestions = loadLocalSuggestions();
      return true;
    });
  }

  function csvText() {
    var cell = function (v) {
      var s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var head = ['Name', 'Kind', 'Region', 'Latitude', 'Longitude', 'Geologic time', 'Age', 'Why it matters', 'Visiting', 'Designations', 'Pinned at', 'Read more'];
    var rows = orderSites(SITES).map(function (s) {
      var p = periodOf(s);
      return [s.name, kindText(s), PROV_NAME[s.prov], s.lat, s.lon, p ? p[0] : '', s.ageText || '', s.why, s.visit || '', (s.tags || []).join('; '), s.pin || '', s.link || ''];
    });
    return String.fromCharCode(0xFEFF) + [head].concat(rows).map(function (r) { return r.map(cell).join(','); }).join('\r\n');
  }

  els.prov.addEventListener('change', function () {
    state.prov = els.prov.value;
    render();
    if (map) {
      map.highlightProvince(state.prov);
      if (state.prov) map.zoomToProvince(state.prov); else map.fit();
    }
  });
  els.q.addEventListener('input', function () { state.q = norm(els.q.value.trim()); render(); });
  els.clear.addEventListener('click', clearFilters);
  els.btnSuggest.addEventListener('click', openSuggest);
  els.btnCsv.addEventListener('click', function () {
    if (!caps.downloads) return;
    Promise.resolve(caps.downloads.save({ filename: MODE === 'global' ? 'igym-global-geo-map.csv' : ((ROOT && ROOT.dataset.code) || 'chapter') + '-geo-map.csv', data: csvText() })).catch(function (e) {
      var code = e && e.code;
      if (code === 'declined') return;
      toast(code === 'rate_limited' ? 'A download is already waiting for your answer.' : "Couldn't download the file here.");
    });
  });
  els.btnIndex.addEventListener('click', function () {
    if (mq.matches && state.panel && state.view === 'list') closePanel(); else showIndex();
  });
  var _heroIndex = $('#hero-index'); if (_heroIndex) _heroIndex.addEventListener('click', showIndex);
  els.panelBack.addEventListener('click', function () { if (state.view === 'suggest') closeSuggest(); else closeDetail(); });
  $('#panel-close').addEventListener('click', closePanel);
  function toHighlights() { var _hl = $('#highlights'); if (_hl) _hl.scrollIntoView({ behavior: behavior(), block: 'start' }); }
  var _heroHl = $('#hero-highlights'); if (_heroHl) _heroHl.addEventListener('click', toHighlights);
  var _navHl = $('#nav-highlights'); if (_navHl) _navHl.addEventListener('click', toHighlights);
  var _toTop = $('#to-top'); if (_toTop) _toTop.addEventListener('click', function () { els.stage.scrollIntoView({ behavior: behavior(), block: 'start' }); });
  ROOT.querySelectorAll('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () {
      (mq.matches ? els.stage : els.mapPane).scrollIntoView({ behavior: behavior(), block: 'start' });
      select(b.getAttribute('data-goto'), { zoom: true });
      els.detail.focus({ preventScroll: true });
    });
  });
  $('#suggest').addEventListener('submit', submitSuggestion);
  $('#s-close').addEventListener('click', closeSuggest);
  $('#s-cancel').addEventListener('click', closeSuggest);
  $('#s-pick').addEventListener('click', startPick);
  $('#pick-cancel').addEventListener('click', stopPick);
  $('#s-lat').addEventListener('input', syncPickFromInputs);
  $('#s-lon').addEventListener('input', syncPickFromInputs);
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (state.picking) stopPick();
    else if (state.view === 'suggest') closeSuggest();
    else if (state.view === 'detail') closeDetail();
    else if (mq.matches && state.panel) closePanel();
  });
  var wasDesktop = mq.matches;
  function onLayoutChange() {
    if (mq.matches === wasDesktop) return;
    wasDesktop = mq.matches;
    placeDetail();
    showView();
  }
  if (mq.addEventListener) mq.addEventListener('change', onLayoutChange); else mq.addListener(onLayoutChange);
  window.addEventListener('resize', onLayoutChange);

  function startApp() {
    buildChapterSelect();
    if (state.suggestions.length) updateSugRow();
    buildLegend();
    buildSelects();
    fillFigures();
    placeDetail();
    try { map = initMap(); } catch (e) { console.error(e); var _me = $('#map-error'); if (_me) _me.hidden = false; map = null; }
    render();
    showView();
    var appliedChapter = new URLSearchParams(location.search).get('chapter');
    if (appliedChapter && els.chapter && [...els.chapter.options].some(function (o) { return o.value === appliedChapter; })) {
      state.chapter = appliedChapter;
      els.chapter.value = appliedChapter;
      render();
      if (map) map.fit();
    }
    var hash = '';
    try { hash = decodeURIComponent(location.hash.slice(1)); } catch (e) { hash = ''; }
    if (hash && findSite(hash)) {
      select(hash, { zoom: true });
      if (!mq.matches) els.mapPane.scrollIntoView({ block: 'start' });
    }
  }
  bootstrapGeoData().then(startApp).catch(function (e) {
    console.error(e);
    var _me2 = $('#map-error');
    if (_me2) _me2.hidden = false;
  });
})();

})();
