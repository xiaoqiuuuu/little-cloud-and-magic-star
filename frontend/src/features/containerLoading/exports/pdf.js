import {
  PARTIAL_WATERMARK,
  PLAN_STATUS,
  PLAN_STATUS_LABELS,
} from '../constants.js';
import {
  boxVolumeM3,
  formatDateTime,
  formatDecimal,
  normalizeText,
  sanitizeFileName,
  supportRuleText,
} from '../model.js';
import { renderPackingSnapshot } from '../scene/packingScene.js';


const PAGE_WIDTH = 1120;
const PAGE_HEIGHT = 1584;
const ROWS_PER_PAGE = 26;


const PDF_CSS = `
.cl-pdf-report, .cl-pdf-report * { box-sizing: border-box; }
.cl-pdf-report {
  width: ${PAGE_WIDTH}px;
  color: #1f2d43;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  -webkit-font-smoothing: antialiased;
}
.cl-pdf-page {
  position: relative;
  display: flex;
  flex-direction: column;
  width: ${PAGE_WIDTH}px;
  height: ${PAGE_HEIGHT}px;
  padding: 54px 62px 42px;
  overflow: hidden;
  background: #ffffff;
}
.cl-pdf-page + .cl-pdf-page { margin-top: 24px; }
.cl-pdf-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 28px; padding-bottom: 22px; border-bottom: 2px solid #e5edf6; }
.cl-pdf-kicker { margin-bottom: 8px; color: #4f83ad; font-size: 17px; font-weight: 800; letter-spacing: 0.16em; }
.cl-pdf-title { margin: 0; color: #1f2d43; font-size: 42px; font-weight: 900; line-height: 1.16; word-break: break-word; }
.cl-pdf-subtitle { margin-top: 10px; color: #6f7f94; font-size: 20px; line-height: 1.45; }
.cl-pdf-header-right { flex: 0 0 auto; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
.cl-pdf-status { display: inline-flex; align-items: center; padding: 9px 18px; border-radius: 999px; font-size: 19px; font-weight: 800; }
.cl-pdf-status.is-complete { color: #2d8967; background: #e8f6ef; }
.cl-pdf-status.is-partial { color: #a9611f; background: #fff0df; }
.cl-pdf-status.is-failed { color: #b43c54; background: #fdecf0; }
.cl-pdf-status.is-blue { color: #3f759f; background: #eaf4fb; }
.cl-pdf-date { color: #8b98aa; font-size: 16px; }
.cl-pdf-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 26px; }
.cl-pdf-stat { padding: 20px 22px 18px; border: 1px solid #dfe8f2; border-radius: 18px; background: #f8fbff; }
.cl-pdf-stat span { display: block; margin-bottom: 12px; color: #76869c; font-size: 17px; }
.cl-pdf-stat strong { display: block; color: #20314a; font-size: 36px; font-weight: 900; line-height: 1; }
.cl-pdf-stat strong em { color: #6c7c92; font-size: 17px; font-style: normal; font-weight: 600; }
.cl-pdf-stat strong.is-blue { color: #3f83b5; }
.cl-pdf-stat strong.is-warm { color: #b3762f; }
.cl-pdf-info { display: flex; align-items: center; gap: 18px; margin-top: 18px; padding: 15px 20px; border: 1px solid #e0e9f3; border-radius: 14px; background: #ffffff; color: #5f7188; font-size: 17px; }
.cl-pdf-info strong { color: #2a3f5b; font-size: 19px; }
.cl-pdf-info .cl-pdf-sep { width: 1px; height: 20px; background: #dce5ef; }
.cl-pdf-section-title { display: flex; align-items: baseline; justify-content: space-between; margin: 26px 0 12px; }
.cl-pdf-section-title h2 { margin: 0; color: #21344f; font-size: 25px; font-weight: 850; }
.cl-pdf-section-title span { color: #8391a5; font-size: 15px; }
.cl-pdf-view { position: relative; display: flex; flex: 1; min-height: 420px; align-items: center; justify-content: center; overflow: hidden; border: 1px solid #dbe5f0; border-radius: 22px; background: linear-gradient(180deg, #f8fbff 0%, #edf4fb 100%); }
.cl-pdf-view img { display: block; width: 100%; height: 100%; object-fit: contain; }
.cl-pdf-view-empty { color: #8998ad; font-size: 21px; }
.cl-pdf-note { margin-top: 14px; color: #8290a4; font-size: 15px; line-height: 1.55; }
.cl-pdf-note strong { color: #5b6d84; font-weight: 700; }
.cl-pdf-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 18px; padding-top: 14px; border-top: 1px solid #e7edf5; color: #9aa6b6; font-size: 14px; }
.cl-pdf-table-page .cl-pdf-table-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding: 26px 0 18px; }
.cl-pdf-table-page h2 { margin: 0; color: #1f2d43; font-size: 29px; font-weight: 850; }
.cl-pdf-table-page .cl-pdf-table-sub { margin-top: 7px; color: #7c8a9e; font-size: 17px; }
.cl-pdf-table { width: 100%; border-collapse: separate; border-spacing: 0; overflow: hidden; border: 1px solid #dfe8f2; border-radius: 14px; font-size: 17px; }
.cl-pdf-table thead th { padding: 14px 12px; color: #40546f; background: #eef5fb; font-size: 15px; font-weight: 800; text-align: left; white-space: nowrap; }
.cl-pdf-table thead th:first-child { padding-left: 20px; border-radius: 14px 0 0 0; }
.cl-pdf-table thead th:last-child { padding-right: 20px; border-radius: 0 14px 0 0; }
.cl-pdf-table tbody td { height: 42px; padding: 7px 12px; border-top: 1px solid #edf2f8; color: #31445d; vertical-align: middle; }
.cl-pdf-table tbody tr:nth-child(even) td { background: #fbfdff; }
.cl-pdf-table tbody td:first-child { padding-left: 20px; color: #76869b; }
.cl-pdf-table tbody td:last-child { padding-right: 20px; }
.cl-pdf-table .cl-pdf-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.cl-pdf-table .cl-pdf-cargo-name { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; }
.cl-pdf-swatch { display: inline-block; width: 14px; height: 14px; border-radius: 4px; flex: 0 0 auto; }
.cl-pdf-table tfoot td { height: 44px; padding: 9px 12px; border-top: 2px solid #d6e2ef; color: #243a57; background: #f4f9fd; font-weight: 800; }
.cl-pdf-table tfoot td:first-child { padding-left: 20px; border-radius: 0 0 0 14px; }
.cl-pdf-table tfoot td:last-child { padding-right: 20px; border-radius: 0 0 14px 0; }
.cl-pdf-table-page .cl-pdf-note { margin-top: auto; padding-top: 18px; }
.cl-pdf-watermark { display: inline-flex; align-items: center; margin-top: 10px; padding: 7px 13px; border: 1px solid #efc69f; border-radius: 8px; color: #a65d1d; background: #fff8ef; font-size: 15px; font-weight: 800; }
.cl-pdf-table-page .cl-pdf-watermark { margin-top: 0; }
`;


const makeElement = (tag, className, textContent) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (textContent !== undefined) element.textContent = textContent;
  return element;
};


const statusLabel = (status) => PLAN_STATUS_LABELS[status] || '未知状态';


const addFooter = (page, pageNumber, totalPages) => {
  const footer = makeElement('div', 'cl-pdf-footer');
  footer.appendChild(makeElement('span', '', '装柜规划 · 单柜装载方案'));
  footer.appendChild(makeElement('span', '', `第 ${pageNumber} / ${totalPages} 页`));
  page.appendChild(footer);
};


const addHeader = (page, { planName, container, exportedAt, status, tableTitle }) => {
  const header = makeElement('div', 'cl-pdf-header');
  const left = makeElement('div', '');
  left.appendChild(makeElement('div', 'cl-pdf-kicker', tableTitle ? 'CONTAINER LOADING REPORT' : 'CONTAINER LOADING PLAN'));
  left.appendChild(makeElement('h1', 'cl-pdf-title', planName));
  left.appendChild(makeElement(
    'div',
    'cl-pdf-subtitle',
    `${container.name} · 内尺寸 ${formatDecimal(container.length, 2)} × ${formatDecimal(container.width, 2)} × ${formatDecimal(container.height, 2)} cm`,
  ));
  const right = makeElement('div', 'cl-pdf-header-right');
  const badge = makeElement(
    'div',
    `cl-pdf-status is-${status === PLAN_STATUS.COMPLETE ? 'complete' : status === PLAN_STATUS.PARTIAL ? 'partial' : 'failed'}`,
    statusLabel(status),
  );
  right.appendChild(badge);
  right.appendChild(makeElement('div', 'cl-pdf-date', `导出时间 ${formatDateTime(exportedAt)}`));
  header.appendChild(left);
  header.appendChild(right);
  page.appendChild(header);
  if (!tableTitle && status === PLAN_STATUS.PARTIAL) {
    page.appendChild(makeElement('div', 'cl-pdf-watermark', PARTIAL_WATERMARK));
  }
};


const buildFirstPage = ({
  planName,
  container,
  stats,
  snapshot,
  exportedAt,
}) => {
  const page = makeElement('section', 'cl-pdf-page');
  addHeader(page, { planName, container, exportedAt, status: stats.status });

  const statsGrid = makeElement('div', 'cl-pdf-stats');
  const items = [
    ['已装件数', `${stats.loadedCount} / ${stats.totalCount}`, '件', ''],
    ['占位体积', formatDecimal(stats.loadedVolume, 2), 'm³', ''],
    ['空间利用率', formatDecimal(stats.utilization, 2), '%', 'is-blue'],
    ['剩余件数', `${stats.remainingCount}`, '件', stats.remainingCount > 0 ? 'is-warm' : ''],
  ];
  items.forEach(([label, value, unit, className]) => {
    const card = makeElement('div', 'cl-pdf-stat');
    card.appendChild(makeElement('span', '', label));
    const strong = makeElement('strong', className);
    strong.appendChild(document.createTextNode(value));
    const em = makeElement('em', '', ` ${unit}`);
    strong.appendChild(em);
    card.appendChild(strong);
    statsGrid.appendChild(card);
  });
  page.appendChild(statsGrid);

  const info = makeElement('div', 'cl-pdf-info');
  info.appendChild(makeElement('strong', '', container.name));
  info.appendChild(makeElement('span', 'cl-pdf-sep'));
  info.appendChild(makeElement('span', '', `柜内容积 ${formatDecimal(stats.containerVolume, 2)} m³`));
  info.appendChild(makeElement('span', 'cl-pdf-sep'));
  info.appendChild(makeElement(
    'span',
    '',
    `长方体纸箱 · 先正放，余货可侧放补位 · ${supportRuleText}`,
  ));
  page.appendChild(info);

  const title = makeElement('div', 'cl-pdf-section-title');
  title.appendChild(makeElement('h2', '', '装柜透视图'));
  title.appendChild(makeElement('span', '', '虚线轮廓与半透明箱体'));
  page.appendChild(title);

  const view = makeElement('div', 'cl-pdf-view');
  if (snapshot) {
    const image = document.createElement('img');
    image.src = snapshot;
    image.alt = '装柜三维透视图';
    view.appendChild(image);
  } else {
    view.appendChild(makeElement('div', 'cl-pdf-view-empty', '三维透视图生成失败'));
  }
  page.appendChild(view);

  const note = makeElement('div', 'cl-pdf-note');
  const strong = makeElement('strong', '', '说明：');
  note.appendChild(strong);
  note.appendChild(document.createTextNode(
    '装入顺序为实际放置顺序：从柜内到柜门逐面装载，同一位置先高优先级、由下到上，放不下时由下一优先级补位。柜门末端最多 5 列会忽略优先级，尝试把高/大件放在下方、小件放在上方；全平放时只有深度或占地更紧凑才采用，有侧放时优先恢复全平放。最后整柜再沿柜深向柜内压紧，所有完整空列都会消除，空位只留在柜门末端。承托箱必先于其上方箱显示。空间利用率按已装货物外廓体积 ÷ 柜内容积计算。结果由确定性启发式算法生成，不保证数学意义上的全局最优。',
  ));
  page.appendChild(note);
  return page;
};


const buildTableRows = (lines, stats) => {
  const loadedByLine = stats.loadedByLine || {};
  return lines.map((line, index) => {
    const loaded = loadedByLine[line.id] || 0;
    return {
      index: index + 1,
      name: line.name,
      color: line.color,
      dims: `${formatDecimal(line.length, 2)} × ${formatDecimal(line.width, 2)} × ${formatDecimal(line.height, 2)}`,
      priority: line.priority,
      planned: line.quantity,
      loaded,
      remaining: line.quantity - loaded,
      volume: loaded * boxVolumeM3(line.length, line.width, line.height),
    };
  });
};


const buildTablePage = ({
  rows,
  pageIndex,
  pageCount,
  totalRows,
  planName,
  container,
  stats,
  exportedAt,
}) => {
  const page = makeElement('section', 'cl-pdf-page cl-pdf-table-page');
  addHeader(page, { planName, container, exportedAt, status: stats.status, tableTitle: true });
  if (stats.status === PLAN_STATUS.PARTIAL) {
    const wash = makeElement('div', 'cl-pdf-watermark', PARTIAL_WATERMARK);
    page.appendChild(wash);
  }
  const titleWrap = makeElement('div', 'cl-pdf-table-head');
  const titleLeft = makeElement('div', '');
  titleLeft.appendChild(makeElement('h2', '', '货物清单与剩余明细'));
  titleLeft.appendChild(makeElement(
    'div',
    'cl-pdf-table-sub',
    `第 ${pageIndex + 1} / ${pageCount} 页 · 共 ${totalRows} 类货物`,
  ));
  titleWrap.appendChild(titleLeft);
  titleWrap.appendChild(makeElement('strong', '', `已装 ${stats.loadedCount} 件 · 剩余 ${stats.remainingCount} 件`));
  page.appendChild(titleWrap);

  const table = makeElement('table', 'cl-pdf-table');
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  ['序号', '货物名称', '长 × 宽 × 高（cm）', '优先级', '计划', '已装', '剩余', '已装体积（m³）'].forEach((label) => {
    headerRow.appendChild(makeElement('th', '', label));
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.index));
    const nameCell = document.createElement('td');
    const nameWrap = makeElement('span', 'cl-pdf-cargo-name');
    const swatch = makeElement('span', 'cl-pdf-swatch');
    swatch.style.background = row.color;
    nameWrap.appendChild(swatch);
    nameWrap.appendChild(document.createTextNode(row.name));
    nameCell.appendChild(nameWrap);
    tr.appendChild(nameCell);
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.dims));
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.priority));
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.planned));
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.loaded));
    tr.appendChild(makeElement('td', 'cl-pdf-num', row.remaining));
    tr.appendChild(makeElement('td', 'cl-pdf-num', formatDecimal(row.volume, 2)));
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  if (pageIndex === pageCount - 1) {
    const tfoot = document.createElement('tfoot');
    const totalRow = document.createElement('tr');
    totalRow.appendChild(makeElement('td', '', '合计'));
    totalRow.appendChild(makeElement('td', '', ''));
    totalRow.appendChild(makeElement('td', '', ''));
    totalRow.appendChild(makeElement('td', '', ''));
    totalRow.appendChild(makeElement('td', 'cl-pdf-num', stats.totalCount));
    totalRow.appendChild(makeElement('td', 'cl-pdf-num', stats.loadedCount));
    totalRow.appendChild(makeElement('td', 'cl-pdf-num', stats.remainingCount));
    totalRow.appendChild(makeElement('td', 'cl-pdf-num', formatDecimal(stats.loadedVolume, 2)));
    tfoot.appendChild(totalRow);
    table.appendChild(tfoot);
  }
  page.appendChild(table);
  const note = makeElement('div', 'cl-pdf-note');
  const strong = makeElement('strong', '', '提示：');
  note.appendChild(strong);
  note.appendChild(document.createTextNode(
    stats.status === PLAN_STATUS.PARTIAL
      ? '该方案为部分装柜，存在剩余货物；PDF 已作标记，方案不可保存。逐件位置与朝向详见 Excel 的「逐件明细」。'
      : '逐件装入顺序、位置与朝向详见 Excel 的「逐件明细」。',
  ));
  page.appendChild(note);
  return page;
};


const waitForImages = async (root) => {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(images.map((image) => (
    image.complete
      ? Promise.resolve()
      : new Promise((resolve) => {
        image.onload = resolve;
        image.onerror = resolve;
      })
  )));
};


export const buildPdfFileName = (planName, status, exportedAt = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${exportedAt.getFullYear()}${pad(exportedAt.getMonth() + 1)}${pad(exportedAt.getDate())}_${pad(exportedAt.getHours())}${pad(exportedAt.getMinutes())}`;
  const partialMark = status === PLAN_STATUS.PARTIAL ? '部分装柜_' : '';
  return `装柜方案_${sanitizeFileName(planName)}_${partialMark}${stamp}.pdf`;
};


export const exportPackingPdf = async ({
  planName,
  container,
  lines,
  result,
  stats,
  exportedAt = new Date(),
}) => {
  if (!result?.placements?.length) throw new Error('没有可导出的装柜结果');
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);

  let snapshot = null;
  try {
    snapshot = renderPackingSnapshot({ container, placements: result.placements });
  } catch {
    snapshot = null;
  }

  const safeName = normalizeText(planName) || '未命名方案';
  const mount = makeElement('div', 'cl-pdf-report');
  mount.style.position = 'fixed';
  mount.style.left = '-12000px';
  mount.style.top = '0';
  mount.style.zIndex = '-1';
  const style = document.createElement('style');
  style.textContent = PDF_CSS;
  mount.appendChild(style);

  const pages = [buildFirstPage({
    planName: safeName,
    container,
    stats,
    snapshot,
    exportedAt,
  })];
  const rows = buildTableRows(lines, stats);
  const rowPages = [];
  for (let index = 0; index < rows.length; index += ROWS_PER_PAGE) {
    rowPages.push(rows.slice(index, index + ROWS_PER_PAGE));
  }
  rowPages.forEach((pageRows, pageIndex) => {
    pages.push(buildTablePage({
      rows: pageRows,
      pageIndex,
      pageCount: rowPages.length,
      totalRows: rows.length,
      planName: safeName,
      container,
      stats,
      exportedAt,
    }));
  });
  pages.forEach((page, index) => addFooter(page, index + 1, pages.length));
  pages.forEach((page) => mount.appendChild(page));
  document.body.appendChild(mount);

  try {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await waitForImages(mount);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    for (let index = 0; index < pages.length; index += 1) {
      // eslint-disable-next-line no-await-in-loop
      const canvas = await html2canvas(pages[index], {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false,
        useCORS: false,
      });
      const imageData = canvas.toDataURL('image/jpeg', 0.94);
      if (index > 0) pdf.addPage();
      pdf.addImage(imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }
    const fileName = buildPdfFileName(safeName, stats.status, exportedAt);
    pdf.save(fileName);
    return fileName;
  } finally {
    mount.remove();
  }
};
