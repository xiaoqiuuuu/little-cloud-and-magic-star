import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePackingStats,
  createCargoRow,
  createDefaultPlanForm,
  expandBoxes,
  formatDecimal,
  isBlankCargoRow,
  parseCargoRow,
  placementOrientationLabel,
  validateCargoRows,
  validateContainerInput,
} from './model.js';
import { CONTAINER_PRESETS, PLAN_STATUS } from './constants.js';


test('orientation labels cover upright, side, and older saved placements', () => {
  assert.equal(placementOrientationLabel({ orientation: 'normal' }), '正放');
  assert.equal(placementOrientationLabel({ orientation: 'rotated' }), '横转');
  assert.equal(placementOrientationLabel({ orientation: 'side' }), '侧放');
  assert.equal(placementOrientationLabel({ orientation: 'side-rotated' }), '侧转');
  assert.equal(placementOrientationLabel({ rotated: true }), '横转');
  assert.equal(placementOrientationLabel({ rotated: false }), '正放');
});


test('blank rows are ignored while filled rows are parsed', () => {
  const blank = createCargoRow({}, 0);
  assert.equal(isBlankCargoRow(blank), true);
  const parsed = parseCargoRow({
    ...blank,
    name: '五金配件',
    quantity: '2',
    length: '60',
    width: '40.25',
    height: '35',
    priority: '',
  });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.value.quantity, 2);
  assert.equal(parsed.value.width, 40.25);
  assert.equal(parsed.value.priority, 10);
});


test('invalid dimensions, quantities and priorities are rejected', () => {
  const parsed = parseCargoRow({
    name: '测试',
    quantity: '0',
    length: '0',
    width: '1000.001',
    height: '10',
    color: '#4e8fcc',
    priority: '11',
  });
  assert.equal(parsed.ok, false);
  assert.match(parsed.errors.quantity, /正整数/);
  assert.match(parsed.errors.length, /1–1000/);
  assert.match(parsed.errors.width, /两位小数/);
  assert.match(parsed.errors.priority, /1–10/);
});


test('cargo validation excludes invalid lines and enforces the 1000 box cap', () => {
  const valid = {
    name: '纸箱',
    quantity: '3',
    length: '30',
    width: '20',
    height: '10',
    color: '#4e8fcc',
    priority: '1',
  };
  const invalid = { ...valid, quantity: '0' };
  const result = validateCargoRows([valid, invalid]);
  assert.equal(result.validLines.length, 1);
  assert.equal(result.invalidRows.length, 1);
  assert.equal(result.totalBoxes, 3);

  const tooMany = validateCargoRows([
    { ...valid, quantity: '1000' },
    { ...valid, quantity: '1' },
  ]);
  assert.equal(tooMany.tooManyBoxes, true);
  assert.match(tooMany.errors.at(-1), /超过上限 1000 件/);
});


test('container presets and custom dimensions are validated', () => {
  assert.equal(CONTAINER_PRESETS.length, 5);
  const preset = validateContainerInput('40HQ', {});
  assert.equal(preset.ok, true);
  assert.equal(preset.value.length, 1203.2);
  const custom = validateContainerInput('custom', {
    name: '我的柜子',
    length: '300',
    width: '200',
    height: '180',
  });
  assert.equal(custom.ok, true);
  assert.equal(custom.value.isCustom, true);
  const invalid = validateContainerInput('custom', {
    name: '',
    length: '0',
    width: '',
    height: '10',
  });
  assert.equal(invalid.ok, false);
  assert.match(invalid.errors.length, /1–5000/);
});


test('expanding lines creates the requested number of individual boxes', () => {
  const boxes = expandBoxes([
    {
      id: 'a',
      name: 'A',
      quantity: 2,
      length: 60,
      width: 40,
      height: 30,
      color: '#4e8fcc',
      priority: 1,
    },
    {
      id: 'b',
      name: 'B',
      quantity: 1,
      length: 20,
      width: 20,
      height: 20,
      color: '#e28743',
      priority: 5,
    },
  ]);
  assert.equal(boxes.length, 3);
  assert.deepEqual(boxes.map((box) => box.id), ['a:1', 'a:2', 'b:1']);
  assert.equal(boxes[0].volume, 0.072);
});


test('partial results report remaining counts and utilization without rounding first', () => {
  const container = { length: 100, width: 100, height: 100 };
  const boxes = expandBoxes([
    {
      id: 'a',
      name: 'A',
      quantity: 2,
      length: 50,
      width: 50,
      height: 50,
      color: '#4e8fcc',
      priority: 2,
    },
  ]);
  const placements = [{ boxId: 'a:1' }];
  const stats = calculatePackingStats({ container, boxes, placements });
  assert.equal(stats.status, PLAN_STATUS.PARTIAL);
  assert.equal(stats.loadedCount, 1);
  assert.equal(stats.remainingCount, 1);
  assert.equal(stats.loadedVolume, 0.125);
  assert.equal(stats.utilization, 12.5);
  assert.equal(stats.remaining[0].count, 1);
  assert.equal(formatDecimal(43.458788, 2), '43.46');
});


test('default plan starts with one empty row and 40HQ', () => {
  const form = createDefaultPlanForm();
  assert.equal(form.name, '未命名方案');
  assert.equal(form.containerSelection, '40HQ');
  assert.equal(form.cargoLines.length, 1);
  assert.equal(isBlankCargoRow(form.cargoLines[0]), true);
});
