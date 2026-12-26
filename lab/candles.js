/* Event study daily bars. Use integer fen for prices and shares for volume. */
(() => {
  'use strict';
  const watchers = new WeakMap();
  const price = fen => Number.isFinite(fen) ? (fen / 100).toFixed(2) : '—';
  const amount = shares => shares >= 1e8 ? (shares / 1e8).toFixed(2) + ' 亿'
    : shares >= 1e4 ? (shares / 1e4).toFixed(2) + ' 万' : String(shares);
  const tone = delta => delta > 0 ? 'ek-up' : delta < 0 ? 'ek-down' : 'ek-flat';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const node = (tag, cls, txt = '') => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = txt;
    return e;
  };
  const button = (word, title, run) => {
    const b = node('button', '', word);
    b.type = 'button';
    b.setAttribute('aria-label', title);
    b.title = title;
    b.onclick = run;
    return b;
  };
  function valid(row, prior) {
    if (!Array.isArray(row) || row.length < 6) return false;
    const [date, o, h, l, c, v] = row;
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      && (!prior || date > prior[0]) && [o, h, l, c, v].every(Number.isSafeInteger)
      && l > 0 && v >= 0 && h >= Math.max(o, c) && l <= Math.min(o, c);
  }
  window.drawEventK = (host, rows, baseIndex, horizon, blind = false, onMode = null) => {
    if (!host?.replaceChildren) return;
    watchers.get(host)?.disconnect();
    watchers.delete(host);
    const root = node('div', 'event-k');
    host.replaceChildren(root);
    function message(s) { root.append(node('div', 'ek-note', s)); }
    if (!Array.isArray(rows) || !Number.isInteger(baseIndex) || !rows[baseIndex]
        || ![1, 5, 20].includes(horizon)) {
      message('没有可用的基准日，请检查日线区间和观察期限。');
      return;
    }
    const start = Math.max(0, baseIndex - 23);
    const last = Math.min(rows.length - 1, baseIndex + 20);
    const target = baseIndex + horizon;
    const first = Math.max(0, start - 19);
    for (let k = first; k <= last; k++) {
      if (!valid(rows[k], k > first && rows[k - 1])) {
        message('本段日线有缺失或顺序异常，暂不绘图。');
        return;
      }
    }
    // Compute each average strictly through the selected bar, including its close.
    function average(i, n) {
      if (i + 1 < n) return null;
      let total = 0;
      for (let j = i - n + 1; j <= i; j++) total += rows[j][4];
      return total / n;
    }
    const chart = node('div', 'ek-plot');
    chart.tabIndex = 0;
    chart.setAttribute('role', 'slider');
    chart.setAttribute('aria-label', '日 K 和成交量，拖动或用方向键逐日查价');
    chart.setAttribute('aria-valuemin', '0');
    const date = node('time', ''), relative = node('span', ''), delta = node('b', '');
    const header = node('div', 'ek-read');
    header.append(date, relative, delta);
    const row = node('div', 'ek-quote');
    const fields = ['开盘', '最高', '最低', '收盘'].map(title => {
      const el = node('span', '', title), value = node('b', '');
      el.append(value);
      row.append(el);
      return value;
    });
    const averages = node('div', 'ek-lines');
    const fast = node('span', 'ek-fast'), slow = node('span', 'ek-slow'), vol = node('span', '');
    averages.append(fast, slow, vol);
    const foot = node('div', 'ek-controls');
    const earlier = button('‹', '前一交易日', () => seek(index - 1));
    const later = button('›', '后一交易日', () => seek(index + 1));
    const base = button('基准日', '定位到基准日', () => seek(baseIndex));
    const end = button('第 ' + horizon + ' 日', '定位到第 ' + horizon + ' 个交易日', () => seek(target));
    const reveal = button('揭晓一天', '揭晓下一个交易日', () => {
      if (shown < last) { index = ++shown; paint(); }
    });
    const hide = button('隐藏后续', '隐藏基准日之后的 K 线', () => {
      practice = !practice;
      onMode?.(practice);
      index = baseIndex;
      shown = practice ? baseIndex : last;
      paint();
    });
    const hint = node('div', 'ek-note');
    const flags = node('div', 'ek-note ek-flags');
    foot.append(earlier, base, end, reveal, later, hide);
    root.append(header, row, averages, chart, foot, flags, hint);
    let index = baseIndex, shown = blind ? baseIndex : last, practice = blind, geo, drag = null;
    function mark() {
      const [d, o, h, l, c, v, ex] = rows[index], prev = rows[index - 1]?.[4];
      const t = index - baseIndex;
      date.textContent = d;
      date.dateTime = d;
      relative.textContent = t === 0 ? '基准日' : t > 0 ? '第 ' + t + ' 日' : '前 ' + (-t) + ' 日';
      relative.className = index === baseIndex ? 'ek-base' : index === target ? 'ek-target' : '';
      const pct = prev ? (c - prev) * 100 / prev : null;
      delta.className = tone(pct);
      delta.textContent = prev ? '较前收 ' + (pct > 0 ? '+' : '') + pct.toFixed(2) + '%' : '无前收';
      [o, h, l, c].forEach((v, i) => { fields[i].textContent = price(v); });
      fast.textContent = 'MA5 ' + price(average(index, 5));
      slow.textContent = 'MA20 ' + price(average(index, 20));
      vol.textContent = '量 ' + amount(v) + '股';
      vol.title = v.toLocaleString('zh-CN') + ' 股';
      chart.setAttribute('aria-valuemax', String(shown - start));
      chart.setAttribute('aria-valuenow', String(index - start));
      chart.setAttribute('aria-valuetext', d + '，' + relative.textContent + '，开盘 ' + price(o) +
        '，最高 ' + price(h) + '，最低 ' + price(l) + '，收盘 ' + price(c) + '，成交 ' + v + ' 股');
      earlier.disabled = index <= start;
      later.disabled = index >= shown;
      end.disabled = target > shown;
      end.hidden = practice && shown < last;
      hide.hidden = last === baseIndex;
      hide.textContent = practice ? '全部显示' : '隐藏后续';
      hide.title = practice ? '显示全部 K 线并回到基准日' : '隐藏基准日之后的 K 线';
      hide.setAttribute('aria-label', hide.title);
      hide.setAttribute('aria-pressed', String(practice));
      host.classList.toggle('await-result', practice && shown < target);
      reveal.hidden = !practice || shown >= last;
      flags.hidden = !ex;
      flags.textContent = ex ? '此日有除权除息或权益变动标记，请核对公司公告。' : '';
      const incomplete = target > last && (!practice || shown === last);
      hint.textContent = incomplete ? '基准日后只有 ' + (last - baseIndex) + ' 根日线，尚无第 ' + horizon + ' 日收盘。'
        : practice && shown < last ? '图中已揭晓 ' + (shown - baseIndex) + ' 日，仅使用已显示的行情。'
        : '拖动查价，红绿按收盘与开盘比较。价格单位为元。';
      if (!geo) return;
      const {cursor, x, y, top, bottom, edge, ticks} = geo;
      const u = x(index), q = y(c);
      cursor.setAttribute('d', 'M' + u + ' ' + top + 'V' + bottom + 'M2 ' + q + 'H' + edge);
      const pin = cursor.nextElementSibling;
      pin.setAttribute('cx', u);
      pin.setAttribute('cy', q);
      const tag = pin.nextElementSibling;
      tag.setAttribute('transform', 'translate(' + (edge + 1) + ' ' + q + ')');
      tag.lastElementChild.textContent = price(c);
      for (const tick of ticks) tick.style.visibility = Math.abs(+tick.getAttribute('y') - 4 - q) < 15 ? 'hidden' : '';
    }
    let previousWidth;
    function paint() {
      const w = previousWidth = Math.floor(chart.clientWidth) || 345;
      const visible = [];
      for (let i = start; i <= shown; i++) {
        const [, o, h, l, c, v] = rows[i];
        visible.push({i, o, h, l, c, v, fast: average(i, 5), slow: average(i, 20)});
      }
      const domain = visible.flatMap(b => [b.h, b.l, b.fast, b.slow].filter(Number.isFinite));
      const low = Math.min(...domain), high = Math.max(...domain), pad = Math.max(2, (high - low) * .08);
      const volume = Math.max(1, ...visible.map(b => b.v));
      const margin = 10 + 6.6 * price(high + pad).length;
      const top = 25, foot = clamp(Math.round(w * .42), 172, 224), sub = foot + 11;
      const bottom = sub + clamp(Math.round(w * .104), 42, 62), height = bottom + 22;
      const edge = w - margin, stride = (edge - 2) / (last - start + 1);
      const size = clamp(stride * .68, 1, 13);
      const x = i => 2 + stride * (i - start + .5);
      const y = p => top + (foot - top) * (high + pad - p) / (high - low + pad * 2);
      const fmt = n => n.toFixed(2);
      const day = i => rows[i][0].slice(5).replace('-', '/');
      const label = (x, y, s, anchor = 'middle', cls = '') =>
        '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" class="' + cls + '">' + s + '</text>';
      let content = '<svg viewBox="0 0 ' + w + ' ' + height + '" aria-hidden="true" focusable="false">';
      for (let j = 0; j <= 4; j++) {
        const pos = top + (foot - top) * j / 4;
        const p = high + pad - (high - low + 2 * pad) * j / 4;
        content += '<path d="M2 ' + pos + 'H' + edge + '" class="ek-grid"/>' +
          label(w - 2, pos + 4, price(p), 'end', 'ek-tick');
      }
      const endVisible = target <= shown;
      const bx = x(baseIndex), tx = x(Math.min(target, shown));
      if (tx > bx) content += '<rect class="ek-period" x="' + bx + '" y="' + top +
        '" width="' + (tx - bx) + '" height="' + (bottom - top) + '"/>';
      for (const [i, cls, title] of [[baseIndex, 'ek-base', '基准'], [target, 'ek-target', '+' + horizon + ' 日']]) {
        if (i > shown) continue;
        const px = x(i);
        const tx = i === target ? clamp(px + 21, 58, edge - 18)
          : clamp(px - (endVisible ? 19 : 0), 15, edge - (endVisible ? 60 : 18));
        content += '<g class="' + cls + '"><path class="ek-guide" d="M' + px + ' ' + bottom +
          'V20L' + tx + ' 16"/>' + label(tx, 12, title) + '</g>';
      }
      content += '<path d="M2 ' + sub + 'H' + edge + 'M2 ' + bottom + 'H' + edge + '" class="ek-grid"/>';
      for (const {i, o, h, l, c, v} of visible) {
        const u = x(i), left = fmt(u - size / 2), wide = fmt(size);
        const body = Math.max(1.35, Math.abs(y(o) - y(c)));
        const vol = v === 0 ? 0 : Math.max(.7, (bottom - sub - 3) * v / volume);
        content += '<g class="' + tone(c - o) + '"><path d="M' + u + ' ' + y(l) + 'V' + y(h) +
          '" stroke="currentColor"/><rect x="' + left + '" y="' + fmt((y(o) + y(c) - body) / 2) +
          '" width="' + wide + '" height="' + fmt(body) + '" fill="currentColor"/><rect x="' + left +
          '" width="' + wide + '" y="' + fmt(bottom - vol) + '" height="' + fmt(vol) +
          '" fill="currentColor" opacity=".72"/></g>';
      }
      for (const field of ['fast', 'slow']) {
        const nodes = visible.filter(b => b[field] != null).map(b => fmt(x(b.i)) + ',' + fmt(y(b[field])));
        if (nodes.length > 1) content += '<polyline class="ek-' + field +
          '" stroke="currentColor" stroke-width="1.35" points="' + nodes.join(' ') + '"/>';
      }
      content += label(w - 2, sub + 13, '成交量', 'end');
      const axes = [start];
      if (bx - x(start) > 75 && bx + 57 < x(shown)) axes.push(baseIndex);
      if (x(shown) - x(start) > 75) axes.push(shown);
      for (const i of axes) content += label(i === start ? 2 : i === shown ? x(i) + size / 2 : x(i),
        height - 5, day(i), i === start ? 'start' : i === shown ? 'end' : 'middle');
      content += '<path class="ek-cross"/><circle class="ek-dot" r="3.2"/><g class="ek-badge">' +
        '<rect y="-9" rx="3" width="' + (margin - 1) + '" height="18"/>' +
        label((margin - 1) / 2, 4, '') + '</g></svg>';
      chart.innerHTML = content;
      geo = {cursor: chart.querySelector('.ek-cross'), x, y, stride, top, bottom, edge, ticks: chart.querySelectorAll('.ek-tick')};
      mark();
    }
    function seek(i) {
      const next = clamp(i, start, shown);
      if (next !== index) { index = next; mark(); }
    }
    function pick(e) {
      const left = chart.getBoundingClientRect().left;
      seek(start + Math.floor((e.clientX - left - 2) / geo.stride));
    }
    chart.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = e.pointerId;
      chart.setPointerCapture(drag);
      pick(e);
    };
    chart.onpointermove = e => { if (drag === e.pointerId) pick(e); };
    chart.onlostpointercapture = () => { drag = null; };
    chart.onkeydown = e => {
      const key = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: start, End: shown}[e.key];
      if (Number.isInteger(key)) { e.preventDefault(); seek(key); }
    };
    paint();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        if (!host.contains(root)) { observer.disconnect(); return; }
        if (!chart.clientWidth || chart.clientWidth === previousWidth) return;
        requestAnimationFrame(() => {
          if (host.contains(root) && chart.clientWidth && chart.clientWidth !== previousWidth) paint();
        });
      });
      watchers.set(host, observer);
      observer.observe(chart);
    }
  };
})();
