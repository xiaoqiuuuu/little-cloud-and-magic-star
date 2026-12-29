import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { expandBoxes, calculatePackingStats } from '../model.js';
import { packContainer } from '../packing/engine.js';
import { buildPackingWorkbook } from './excel.js';


test('excel workbook includes summary, remaining counts and per-piece placement details', () => {
  const container = { length: 100, width: 100, height: 100, name: '测试柜' };
  const lines = [
    {
      id: 'a', name: '纸箱甲', quantity: 2, length: 50, width: 50, height: 50,
      color: '#4e8fcc', priority: 3,
    },
    {
      id: 'b', name: '纸箱乙', quantity: 8, length: 50, width: 50, height: 50,
      color: '#e28743', priority: 7,
    },
  ];
  const boxes = expandBoxes(lines);
  const result = packContainer({ container, boxes });
  const stats = calculatePackingStats({ container, boxes, placements: result.placements });
  const workbook = buildPackingWorkbook({
    planName: '测试方案',
    container,
    lines,
    result,
    stats,
    exportedAt: new Date(2026, 11, 29, 12, 30),
  });
  assert.deepEqual(workbook.SheetNames, ['装柜单', '逐件明细']);
  const summary = XLSX.utils.sheet_to_json(workbook.Sheets['装柜单'], { header: 1 });
  assert.equal(summary[0][0], '装柜单');
  assert.equal(summary[5][1], '部分装柜（未全部装入）');
  assert.equal(summary[11][1], '货物名称');
  assert.equal(summary.at(-1)[0], '合计');
  assert.equal(summary.at(-1)[8], stats.loadedCount);
  assert.equal(summary.at(-1)[9], stats.remainingCount);
  const details = XLSX.utils.sheet_to_json(workbook.Sheets['逐件明细'], { header: 1 });
  assert.equal(details[5][0], '装入顺序');
  assert.equal(details[6][1], '纸箱甲');
  assert.equal(details[6][10], '正放');
});
