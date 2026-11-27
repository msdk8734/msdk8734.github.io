(() => {
  'use strict';

  const data = window.usDoctoratesData;
  const get = (id) => document.getElementById(id);
  const rows = get('chart-rows');
  const axis = get('chart-axis');
  const detailName = get('detail-name');
  const detailDescription = get('detail-description');
  if (!data?.rows?.length || !rows || !axis || !detailName || !detailDescription) return;

  const countryById = new Map(data.rows.map((country) => [country.id, country]));
  const japan = countryById.get('japan');
  const stats = { ...data, japanCount: japan.count, japanRank: japan.rank };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const languageButtons = document.querySelectorAll('button[data-language]');
  const translatedText = document.querySelectorAll('[data-ja][data-en]');
  const translatedLabels = document.querySelectorAll('[data-label-ja][data-label-en]');
  const maximum = Math.max(1, ...data.rows.map((country) => country.count));
  const stepMagnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const tickInterval = Math.max(1, [1, 2, 5, 10].map((step) => step * stepMagnitude).find((step) => step >= maximum / 4));
  const tickCount = Math.ceil(maximum / tickInterval);
  const axisMaximum = tickCount * tickInterval;
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * tickInterval);
  const axisPosition = (count) => count / axisMaximum;
  const copy = {
    ja: {
      china: '中国（香港を含む）',
      ranking: '上位40カ国・地域',
      rank: '順位',
      country: '国・地域',
      count: '人数',
      exportContext: (year) => `${year}学年度 · 一時滞在ビザ保有者`,
      source: '出典　NCSES「Survey of Earned Doctorates」表7-8',
      rankLabel: (rank) => `${rank}位`,
      countLabel: (count) => `${count}人`,
      shareLabel: (share, total) => `国・地域が判明した${total}人のうち${share}`,
    },
    en: {
      china: 'China (including Hong Kong)',
      ranking: 'Top 40 countries and economies',
      rank: 'Rank',
      country: 'Country or economy',
      count: 'Recipients',
      exportContext: (year) => `Academic year ${year} · Temporary visa holders`,
      source: 'Source · NCSES Survey of Earned Doctorates, Table 7-8',
      rankLabel: (rank) => `Rank ${rank}`,
      countLabel: (count) => `${count} recipients`,
      shareLabel: (share, total) => `${share} of ${total} recipients with known citizenship`,
    },
  };

  let language = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
  let selectedId = 'japan';
  let hoveredId;
  let focusedId;
  let rowElements = new Map();
  let previewedRow;

  const formatCount = new Intl.NumberFormat('en-US');
  const formatShare = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 2 });
  const countryName = (country) => country.id === 'china' ? copy[language].china : country[language];

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function detailText(country) {
    const labels = copy[language];
    return [
      labels.rankLabel(country.rank),
      labels.countLabel(formatCount.format(country.count)),
      labels.shareLabel(formatShare.format(country.count / data.totalKnown), formatCount.format(data.totalKnown)),
    ].join(' · ');
  }

  function updateDetail() {
    const preview = countryById.get(hoveredId || focusedId || selectedId);
    previewedRow?.classList.remove('is-previewed');
    previewedRow = rowElements.get(hoveredId || focusedId);
    previewedRow?.classList.add('is-previewed');
    detailName.textContent = countryName(preview);
    detailDescription.textContent = detailText(preview);
  }

  function updateSelection() {
    for (const [id, row] of rowElements) {
      const isSelected = id === selectedId;
      row.classList.toggle('is-selected', isSelected);
      row.firstElementChild.setAttribute('aria-pressed', String(isSelected));
    }
    updateDetail();
  }

  function renderRow(country) {
    const row = element('li', 'chart-row');
    row.id = `country-${country.id}`;
    row.classList.toggle('is-japan', country.id === 'japan');
    const button = element('button', 'row-button');
    button.type = 'button';
    button.setAttribute('aria-label', `${countryName(country)} · ${detailText(country)}`);
    const rank = element('span', 'row-rank', country.rank);
    const name = element('span', 'row-name', country[language]);
    if (country.id === 'china') name.append(element('sup', 'country-note', '*'));
    const plot = element('span', 'row-plot');
    plot.setAttribute('aria-hidden', 'true');
    plot.style.setProperty('--position', `${100 * axisPosition(country.count)}%`);
    const guides = element('span', 'row-guides');
    for (const tick of ticks) {
      const guide = element('span', 'row-guide');
      guide.style.setProperty('--position', `${100 * axisPosition(tick)}%`);
      guides.append(guide);
    }
    plot.append(guides, element('span', 'row-mark'));
    const value = element('span', 'row-value');
    value.append(element('span', 'row-count', formatCount.format(country.count)));
    button.append(rank, name, plot, value);
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      hoveredId = country.id;
      updateDetail();
    });
    button.addEventListener('pointerleave', () => {
      if (hoveredId === country.id) hoveredId = undefined;
      updateDetail();
    });
    button.addEventListener('focus', () => {
      hoveredId = undefined;
      focusedId = country.id;
      updateDetail();
    });
    button.addEventListener('blur', () => {
      focusedId = undefined;
      updateDetail();
    });
    button.addEventListener('click', () => {
      selectedId = country.id;
      updateSelection();
    });
    row.append(button);
    return row;
  }

  function renderChart() {
    hoveredId = undefined;
    focusedId = undefined;
    rows.setAttribute('aria-label', copy[language].ranking);
    const track = element('div', 'axis-track');
    for (const tick of ticks) {
      const tickElement = element('span', 'axis-tick', formatCount.format(tick));
      tickElement.style.setProperty('--position', `${100 * axisPosition(tick)}%`);
      track.append(tickElement);
    }
    axis.replaceChildren(track);
    rowElements = new Map(data.rows.map((country) => [country.id, renderRow(country)]));
    rows.replaceChildren(...rowElements.values());
    updateSelection();
  }

  function renderLanguage() {
    document.documentElement.lang = language;
    document.title = language === 'ja' ? document.documentElement.dataset.titleJa : document.documentElement.dataset.titleEn;
    for (const item of translatedText) item.textContent = item.dataset[language];
    for (const item of translatedLabels) {
      item.setAttribute('aria-label', language === 'ja' ? item.dataset.labelJa : item.dataset.labelEn);
    }
    for (const button of languageButtons) button.setAttribute('aria-pressed', String(button.dataset.language === language));
    for (const stat of document.querySelectorAll('[data-stat]')) {
      const key = stat.dataset.stat;
      if (stats[key] === undefined) continue;
      stat.textContent = key === 'academicYear' ? String(stats[key]) : formatCount.format(stats[key]);
    }
    renderChart();
  }

  function downloadSvg() {
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const labels = copy[language];
    const countries = data.rows;
    const width = 1000;
    const plotStart = 300;
    const plotEnd = 840;
    const rowHeight = 34;
    const rowsStart = 148;
    const rowsEnd = rowsStart + countries.length * rowHeight;
    const height = rowsEnd + 58;
    const accent = '#a23436';
    const muted = '#667078';
    const rule = '#dcd8d2';
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('lang', language);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-labelledby', 'title description');
    svg.setAttribute('font-family', 'Arial, Noto Sans CJK JP, Hiragino Sans, sans-serif');
    svg.setAttribute('fill', '#201e1b');

    function draw(tag, attributes = {}, value) {
      const node = document.createElementNS(svgNamespace, tag);
      for (const [name, attribute] of Object.entries(attributes)) node.setAttribute(name, attribute);
      if (value !== undefined) node.textContent = value;
      svg.append(node);
      return node;
    }

    const heading = get('chart-title').textContent;
    const subtitle = `${labels.exportContext(data.academicYear)} · ${labels.ranking}`;
    draw('title', { id: 'title' }, heading);
    draw('desc', { id: 'description' }, `${subtitle}. ${countries.map((country) => `${countryName(country)} ${detailText(country)}`).join('. ')}`);
    draw('rect', { width, height, fill: '#fbfaf7' });
    draw('text', { x: 30, y: 47, 'font-size': 29, 'font-weight': 700 }, heading);
    draw('text', { x: 30, y: 76, 'font-size': 15, fill: muted }, subtitle);
    draw('text', { x: 30, y: 116, 'font-size': 13 }, labels.rank);
    draw('text', { x: 83, y: 116, 'font-size': 13 }, labels.country);
    draw('text', { x: 970, y: 116, 'font-size': 13, 'text-anchor': 'end' }, labels.count);
    const plotX = (count) => plotStart + (plotEnd - plotStart) * axisPosition(count);
    for (const tick of ticks) {
      const x = plotX(tick);
      draw('line', { x1: x, x2: x, y1: rowsStart - 8, y2: rowsEnd, stroke: rule });
      draw('text', { x, y: 130, fill: muted, 'font-size': 12, 'text-anchor': 'middle' }, formatCount.format(tick));
    }

    for (const [index, country] of countries.entries()) {
      const y = rowsStart + index * rowHeight + 16;
      const isJapan = country.id === 'japan';
      const color = isJapan ? accent : muted;
      const weight = isJapan ? 700 : 400;
      const x = plotX(country.count);
      draw('text', { x: 30, y: y + 5, 'font-size': 14, fill: color, 'font-weight': weight }, country.rank);
      draw('text', { x: 83, y: y + 5, 'font-size': 14, 'font-weight': weight }, countryName(country));
      draw('rect', { x: plotStart, y: y - 5, width: x - plotStart, height: 10, fill: color });
      draw('text', { x: 970, y: y + 5, 'font-size': 14, 'text-anchor': 'end', 'font-weight': weight }, formatCount.format(country.count));
    }

    draw('line', { x1: 30, x2: 970, y1: rowsEnd + 8, y2: rowsEnd + 8, stroke: rule });
    draw('text', { x: 30, y: rowsEnd + 34, 'font-size': 13, fill: muted }, labels.source);
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url;
    link.download = `sed-${data.academicYear}-table-7-8-${language}.svg`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  for (const button of languageButtons) button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    renderLanguage();
  });
  get('jump-to-japan').addEventListener('click', () => {
    const row = rowElements.get('japan');
    selectedId = 'japan';
    hoveredId = undefined;
    row.firstElementChild.focus({ preventScroll: true });
    row.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' });
    updateSelection();
  });
  get('download-svg')?.addEventListener('click', downloadSvg);
  renderLanguage();
})();
