import * as XLSX from 'xlsx';
import {
  PLAN_STATUS_LABELS,
} from '../constants.js';
import {
  boxVolumeM3,
  formatDateTime,
  formatDecimal,
  placementOrientationLabel,
  sanitizeFileName,
} from '../model.js';


const setFormat = (worksheet, rowIndex, columnIndex, format) => {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
  if (worksheet[address]) worksheet[address].z = format;
};


const formatStatus = (status) => PLAN_STATUS_LABELS[status] || '未知状态';


export const buildPackingWorkbook = ({
  planName,
  container,
  lines,
  result,
  stats,
  exportedAt = new Date(),
}) => {
  const workbook = XLSX.utils.book_new();
  const loadedByLine = stats.loadedByLine || {};
  const summaryRows = [
    ['装柜单'],
    ['方案名称', planName],
    ['柜型', container.name],
    [
      '柜内尺寸（长 × 宽 × 高，cm）',
      `${formatDecimal(container.length, 2)} × ${formatDecimal(container.width, 2)} × ${formatDecimal(container.height, 2)}`,
    ],
    ['柜内容积（m³）', stats.containerVolume],
    ['装柜状态', formatStatus(stats.status)],
    ['装入件数', `${stats.loadedCount} / ${stats.totalCount}`],
    ['占位体积（m³）', stats.loadedVolume],
    ['空间利用率（%）', stats.utilization],
    ['导出时间', formatDateTime(exportedAt)],
    [],
    [
      '序号',
      '货物名称',
      '颜色',
      '优先级',
      '长（cm）',
      '宽（cm）',
      '高（cm）',
      '计划件数',
      '已装件数',
      '剩余件数',
      '已装体积（m³）',
    ],
  ];
  const summaryHeaderRow = summaryRows.length - 1;
  lines.forEach((line, index) => {
    const loaded = loadedByLine[line.id] || 0;
    summaryRows.push([
      index + 1,
      line.name,
      line.color,
      line.priority,
      line.length,
      line.width,
      line.height,
      line.quantity,
      loaded,
      line.quantity - loaded,
      loaded * boxVolumeM3(line.length, line.width, line.height),
    ]);
  });
  summaryRows.push([
    '合计',
    '',
    '',
    '',
    '',
    '',
    '',
    stats.totalCount,
    stats.loadedCount,
    stats.remainingCount,
    stats.loadedVolume,
  ]);

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }];
  summarySheet['!cols'] = [
    { wch: 8 }, { wch: 22 }, { wch: 10 }, { wch: 8 }, { wch: 11 },
    { wch: 11 }, { wch: 11 }, { wch: 11 }, { wch: 11 }, { wch: 11 }, { wch: 16 },
  ];
  [4, 7, 8].forEach((row) => setFormat(summarySheet, row, 1, '0.00'));
  for (let row = summaryHeaderRow + 1; row < summaryRows.length; row += 1) {
    [4, 5, 6, 10].forEach((column) => setFormat(summarySheet, row, column, '0.00'));
  }
  XLSX.utils.book_append_sheet(workbook, summarySheet, '装柜单');

  const detailRows = [
    ['逐件明细'],
    ['方案名称', planName],
    ['装柜状态', formatStatus(stats.status)],
    ['装入件数', `${stats.loadedCount} / ${stats.totalCount}`],
    [],
    [
      '装入顺序',
      '货物名称',
      '颜色',
      '优先级',
      '原始长（cm）',
      '原始宽（cm）',
      '原始高（cm）',
      '摆放宽（沿柜宽，cm）',
      '摆放深（沿柜深，cm）',
      '摆放高（cm）',
      '朝向',
      '左侧起点 X（cm）',
      '距柜内端 Y（cm）',
      '底面高度 Z（cm）',
      '支撑率（%）',
    ],
  ];
  const detailHeaderRow = detailRows.length - 1;
  result.placements.forEach((placement) => {
    detailRows.push([
      placement.loadOrder,
      placement.name,
      placement.color,
      placement.priority,
      placement.sourceLength,
      placement.sourceWidth,
      placement.sourceHeight,
      placement.width,
      placement.depth,
      placement.height,
      placementOrientationLabel(placement),
      placement.x,
      placement.y,
      placement.z,
      placement.supportRatio * 100,
    ]);
  });

  const detailSheet = XLSX.utils.aoa_to_sheet(detailRows);
  detailSheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 14 } }];
  detailSheet['!cols'] = [
    { wch: 10 }, { wch: 22 }, { wch: 10 }, { wch: 8 }, { wch: 13 },
    { wch: 13 }, { wch: 13 }, { wch: 18 }, { wch: 18 }, { wch: 13 },
    { wch: 8 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 12 },
  ];
  for (let row = detailHeaderRow + 1; row < detailRows.length; row += 1) {
    [4, 5, 6, 7, 8, 9, 11, 12, 13, 14].forEach((column) => {
      setFormat(detailSheet, row, column, '0.00');
    });
  }
  XLSX.utils.book_append_sheet(workbook, detailSheet, '逐件明细');
  return workbook;
};


export const exportPackingExcel = ({
  planName,
  container,
  lines,
  result,
  stats,
  exportedAt = new Date(),
}) => {
  const workbook = buildPackingWorkbook({
    planName,
    container,
    lines,
    result,
    stats,
    exportedAt,
  });
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${exportedAt.getFullYear()}${pad(exportedAt.getMonth() + 1)}${pad(exportedAt.getDate())}_${pad(exportedAt.getHours())}${pad(exportedAt.getMinutes())}`;
  const partialMark = stats.status === 'partial' ? '部分装柜_' : '';
  const fileName = `装柜单_${sanitizeFileName(planName)}_${partialMark}${stamp}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
};
