// ── Shared render helpers — loaded once, before js/acto_N.js ───────────────
// Consolidates the 13 inline renderAnchor() copies from the test_render_*.html
// prototypes into a single source, per the Phase 3 chart-mounting pass.

const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Parses a "#rrggbb" token value into a [r,g,b] array for ramp interpolation. */
function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Builds an anchor/copy element (PROVISIONAL prefix → amber box, else prose
 * paragraph). Returns null for empty/falsy text — callers must check before
 * inserting, so no leftover empty node is ever added to the DOM.
 */
function buildAnchorEl(text) {
  if (!text) return null;
  const PROV = 'PROVISIONAL: ';
  const isProv = text.startsWith(PROV);
  const el = document.createElement(isProv ? 'div' : 'p');
  el.className = isProv ? 'provisional-box' : 'prose';
  el.textContent = isProv ? text.slice(PROV.length) : text;
  return el;
}

/**
 * Renders anchor/intro copy into an explicit container (unlike the prototypes,
 * which hardcoded #anchor-wrapper — index.html mounts vary per chart).
 * Empty/falsy text renders nothing (no leftover empty node).
 */
function renderAnchor(container, text) {
  if (!container) return;
  const el = buildAnchorEl(text);
  if (el) container.appendChild(el);
}

/** Removes the pre-mount placeholder styling once a chart/card has rendered. */
function clearPlaceholder(el) {
  if (!el) return;
  el.classList.remove('viz-placeholder', 'viz-placeholder--map', 'viz-placeholder--full', 'viz-placeholder--aside', 'viz-placeholder--stats');
}

// ── Stat-card renderer (shared by acto_1.js, acto_2.js, acto_3.js, acto_4.js) ──
// Ported from test_render_phase_3a_stat_cards.html's renderStatCard(). Only the
// card grid is mounted into index.html — title/anchor/caveat already exist as
// static, approved copy in the page and are not duplicated here.

function formatStatValue(value, format) {
  if (value === null || value === undefined) return '—';
  if (format === 'text') return String(value);

  if (format === 'pct_split' && typeof value === 'object') {
    const nna = Number(value.nna_pct).toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const adu = Number(value.adultas_pct).toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `NNA ${nna} % · Adultas ${adu} %`;
  }

  const num = Number(value);
  const ES = 'es';

  switch (format) {
    case 'integer':
      return num.toLocaleString(ES, { useGrouping: false, maximumFractionDigits: 0 });
    case 'integer_thousands':
      return num.toLocaleString(ES, { useGrouping: true, maximumFractionDigits: 0 });
    case 'percent_1d':
      return num.toLocaleString(ES, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
    case 'decimal_2':
    case 'rate_100k':
    case 'decimal_2d':
      return num.toLocaleString(ES, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case 'ratio_x_to_1':
      return num.toLocaleString(ES, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
    default:
      return String(value);
  }
}

// Dataset codes in the JSON → names a reader understands
const BADGE_TEXT = { DS3: 'Sexual', DS4: 'Intrafamiliar', BOTH: 'Ambas violencias' };

function renderStatCard(card) {
  const el = document.createElement('div');
  el.className = 'stat-card';

  if (card.badge) {
    const badge = document.createElement('span');
    badge.className = 'card-badge';
    badge.textContent = BADGE_TEXT[card.badge] ?? card.badge;
    el.appendChild(badge);
  }

  const isTextSized = card.display_format === 'text' || card.display_format === 'pct_split';
  const valEl = document.createElement('div');
  valEl.className = 'card-value' + (isTextSized ? ' card-value--text' : '');
  valEl.textContent = formatStatValue(card.value, card.display_format);
  el.appendChild(valEl);

  const labelEl = document.createElement('div');
  labelEl.className = 'card-label';
  labelEl.textContent = card.label_es;
  el.appendChild(labelEl);

  if (card.sub_value !== null && card.sub_value !== undefined) {
    const sv = card.sub_value;
    const svEl = document.createElement('div');
    svEl.className = 'card-subvalue';
    svEl.textContent = sv.value !== null
      ? formatStatValue(sv.value, 'percent_1d') + ' — ' + sv.label_es
      : sv.label_es;
    el.appendChild(svEl);
  }

  return el;
}

/**
 * Fetches `file`, reads `data[key]`, mounts anchor copy above the row (if
 * present), the stat_cards grid itself, and caveat copy below (if present).
 * Missing anchor_text_es/caveat_es simply render nothing (buildAnchorEl guard).
 */
async function mountStatRow(container, file, key) {
  if (!container) return;
  try {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const sub = data[key];
    if (!sub || !Array.isArray(sub.stat_cards)) throw new Error(`${key}: stat_cards missing`);

    const anchorEl = buildAnchorEl(sub.anchor_text_es);
    if (anchorEl) container.before(anchorEl);

    sub.stat_cards.forEach(card => container.appendChild(renderStatCard(card)));
    clearPlaceholder(container);

    // A 4th card wraps alone onto a new row under the auto-fit grid (3-up
    // fits, 4-up doesn't) — force a clean 2×2 instead of a 3+1 orphan.
    container.classList.toggle('stat-row--2col', sub.stat_cards.length === 4);

    const caveatEl = buildAnchorEl(sub.caveat_es);
    if (caveatEl) {
      caveatEl.classList.add('prose--muted-small');
      container.after(caveatEl);
    }
  } catch (err) {
    console.error(`mountStatRow(${key}) failed:`, err);
  }
}

// ── Responsive charts ───────────────────────────────────────────────────────
// ECharts options are absolute pixels, so CSS alone can't adapt them. Below
// 720px (same breakpoint as the stylesheets) each chart gets a "compact"
// variant of its option; above it the original option is used unchanged.

const COMPACT_MQ = window.matchMedia('(max-width: 720px)');
const isCompact = () => COMPACT_MQ.matches;

const COMPACT_MIN_FONT = 12;

function raiseSmallFonts(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(raiseSmallFonts); return; }
  for (const key of Object.keys(node)) {
    if (key.startsWith('_')) continue;
    if (key === 'fontSize' && node[key] < COMPACT_MIN_FONT) node[key] = COMPACT_MIN_FONT;
    else raiseSmallFonts(node[key]);
  }
}

/**
 * Renders `build()` into `chart`, passing it through `compact(option)` on small
 * screens, and re-renders when the viewport crosses the breakpoint (rotation).
 * `build` must return a fresh option each call. Returns the render function so
 * tabs/selectors can call it after changing their state.
 */
function renderResponsive(chart, build, { compact, height } = {}) {
  const el = chart.getDom();
  const original = { height: el.style.height, minHeight: el.style.minHeight };
  const render = () => {
    const small = isCompact();
    el.style.height = small && height ? `${height}px` : original.height;
    el.style.minHeight = small && height ? '0' : original.minHeight;
    const option = build();
    if (small) {
      raiseSmallFonts(option);
      option.tooltip = {
        ...option.tooltip, confine: true,
        extraCssText: 'max-width:270px;white-space:normal;',
      };
      // Value labels fade with a translucent or pale bar: keep them readable
      [].concat(option.series ?? []).forEach(s => {
        if (s.type === 'bar' && s.label?.show && s.label.position !== 'inside') s.label = { ...s.label, color: getCssVar('--color-body'), opacity: 1 };
      });
      if (compact) compact(option);
    }
    chart.resize();
    chart.setOption(option, true);
  };
  render();
  COMPACT_MQ.addEventListener('change', render);
  return render;
}

/** Horizontal bars: category names sit above each bar, so bars use the full width. */
function compactBars(option, { barWidth = 12, lift = 10, grid = {} } = {}) {
  option.grid = { left: 2, right: 56, top: 4, bottom: 44, ...grid };
  option.yAxis = {
    ...option.yAxis, z: 10,
    axisTick: { show: false },
    axisLine: { show: false, onZero: false },
    axisLabel: {
      ...option.yAxis.axisLabel,
      inside: true, margin: 0, width: null, overflow: 'none', interval: 0,
      fontSize: 12, align: 'left', verticalAlign: 'bottom', padding: [0, 0, lift, 0],
    },
  };
  // Every bar carries its value, and gridlines would strike through the names
  option.xAxis = { ...option.xAxis, splitNumber: 3, splitLine: { show: false } };
  option.series.forEach(s => { if (s.type === 'bar') s.barWidth = barWidth; });
}

/** Vertical-axis title moves from a rotated side label to a line above the plot. */
function compactYName(option, { top = 34, bottom = 44, right = 14, nameGap = 12 } = {}) {
  option.grid = { left: 4, right, top, bottom, containLabel: true };
  option.yAxis = {
    ...option.yAxis, nameLocation: 'end', nameGap, nameRotate: 0,
    nameTextStyle: { ...option.yAxis.nameTextStyle, align: 'left', fontSize: 11 },
  };
}

// ── Responsive maps ─────────────────────────────────────────────────────────
// One-finger drag on a full-width map traps page scrolling, so on touch
// screens the map only moves with two fingers (Leaflet's pinch also pans).

const TOUCH_MQ = window.matchMedia('(hover: none) and (pointer: coarse)');

function touchMapOptions() {
  return TOUCH_MQ.matches ? { dragging: false, zoomSnap: 0.25 } : {};
}

/** Small screens: frame the whole region and move the legend out from over it. */
function makeMapResponsive(map, mapDiv, legendDiv, bounds, desktopView) {
  const corner = legendDiv.parentNode;
  const originalHeight = mapDiv.style.height;

  if (TOUCH_MQ.matches) {
    const hint = document.createElement('p');
    hint.className = 'map-hint';
    hint.textContent = 'Toca una zona para ver sus datos. Usa dos dedos para mover o ampliar el mapa.';
    mapDiv.before(hint);
  }

  const place = () => {
    const small = isCompact();
    mapDiv.style.height = small ? '440px' : originalHeight;
    legendDiv.classList.toggle('map-legend--below', small);
    if (small) mapDiv.after(legendDiv); else corner.prepend(legendDiv); // above the attribution, as Leaflet does
    map.invalidateSize({ animate: false });
    if (small) map.fitBounds(bounds, { padding: [8, 8], animate: false });
    else map.setView(desktopView.center, desktopView.zoom, { animate: false });
  };
  if (isCompact()) place();
  COMPACT_MQ.addEventListener('change', place);
}
