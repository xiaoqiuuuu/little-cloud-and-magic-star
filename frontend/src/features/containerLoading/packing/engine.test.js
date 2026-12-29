import test from 'node:test';
import assert from 'node:assert/strict';
import { expandBoxes, calculatePackingStats } from '../model.js';
import { CONTAINER_PRESETS, SUPPORT_MIN_RATIO } from '../constants.js';
import { packContainer, packingInternals } from './engine.js';


const preset = (id) => CONTAINER_PRESETS.find((item) => item.id === id);


const line = (overrides) => ({
  id: 'line-1',
  name: '纸箱',
  quantity: 1,
  length: 50,
  width: 40,
  height: 30,
  color: '#4e8fcc',
  priority: 5,
  ...overrides,
});


const assertValidPacking = (container, boxes, result) => {
  const placedIds = new Set();
  for (const placement of result.placements) {
    assert.equal(placedIds.has(placement.boxId), false, '每件货只能放一次');
    placedIds.add(placement.boxId);
    assert.ok(placement.x >= -1e-7);
    assert.ok(placement.y >= -1e-7);
    assert.ok(placement.z >= -1e-7);
    assert.ok(placement.x + placement.width <= container.width + 1e-6);
    assert.ok(placement.y + placement.depth <= container.length + 1e-6);
    assert.ok(placement.z + placement.height <= container.height + 1e-6);
    assert.ok(placement.supportRatio >= SUPPORT_MIN_RATIO - 1e-9);
    const box = boxes.find((item) => item.id === placement.boxId);
    const placedSides = [placement.width, placement.depth, placement.height]
      .sort((left, right) => left - right);
    const sourceSides = [box.length, box.width, box.height]
      .sort((left, right) => left - right);
    placedSides.forEach((value, index) => {
      assert.ok(Math.abs(value - sourceSides[index]) < 1e-6);
    });
  }
  assert.equal(
    packingInternals.depthSpanIsContinuous(result.placements),
    true,
    '货物列之间不能留下完全空白的深度列',
  );

  for (let i = 0; i < result.placements.length; i += 1) {
    for (let j = i + 1; j < result.placements.length; j += 1) {
      const a = result.placements[i];
      const b = result.placements[j];
      const overlap = (
        a.x < b.x + b.width - 1e-7
        && a.x + a.width > b.x + 1e-7
        && a.y < b.y + b.depth - 1e-7
        && a.y + a.depth > b.y + 1e-7
        && a.z < b.z + b.height - 1e-7
        && a.z + a.height > b.z + 1e-7
      );
      assert.equal(overlap, false, '货物不能重叠');
    }
  }
};


test('packs the screenshot-style example and keeps all 120 boxes inside one 40HQ', () => {
  const container = preset('40HQ');
  const boxes = expandBoxes([
    line({ id: 'hardware', name: '五金配件', quantity: 8, length: 112, width: 108, height: 94, priority: 1 }),
    line({ id: 'kitchen', name: '厨房用品', quantity: 48, length: 74, width: 56.5, height: 53, priority: 2 }),
    line({ id: 'textile', name: '家纺套装', quantity: 48, length: 80, width: 56.5, height: 45.5, priority: 3 }),
    line({ id: 'appliance', name: '小家电', quantity: 8, length: 114, width: 104, height: 124, priority: 4 }),
    line({ id: 'paint', name: '涂料桶', quantity: 8, length: 55, width: 55, height: 86.5, priority: 5 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  const stats = calculatePackingStats({ container, boxes, placements: result.placements });
  assert.equal(stats.totalCount, 120);
  assert.equal(stats.loadedCount, 120);
  assert.equal(stats.status, 'complete');
  assert.ok(Math.abs(stats.loadedVolume - 43.458788) < 1e-6);
  assert.equal(result.placements.length, 120);
  assert.ok(result.placements.every((placement) => (
    placement.orientation === 'normal' || placement.orientation === 'rotated'
  )));
});


test('is deterministic for the same input', () => {
  const container = preset('20GP');
  const boxes = expandBoxes([
    line({ id: 'a', quantity: 9, length: 90, width: 60, height: 40 }),
    line({ id: 'b', quantity: 7, length: 55, width: 45, height: 35 }),
    line({ id: 'c', quantity: 5, length: 40, width: 40, height: 75 }),
  ]);
  const first = packContainer({ container, boxes });
  const second = packContainer({ container, boxes });
  assert.deepEqual(first.placements, second.placements);
  assert.deepEqual(first.unplaced, second.unplaced);
});


test('allows exactly 90 percent bottom support', () => {
  const container = { length: 100, width: 60, height: 120 };
  const boxes = expandBoxes([
    line({ id: 'base', quantity: 1, length: 90, width: 60, height: 80 }),
    line({ id: 'top', quantity: 1, length: 100, width: 60, height: 30 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 2);
  const top = result.placements.find((placement) => placement.boxId.startsWith('top:'));
  assert.equal(top.z, 80);
  assert.ok(Math.abs(top.supportRatio - 0.9) < 1e-9);
});


test('combines multiple supporting top faces to reach 90 percent', () => {
  const container = { length: 60, width: 65, height: 110 };
  const boxes = expandBoxes([
    line({ id: 'base-wide', quantity: 1, length: 60, width: 25, height: 80 }),
    line({ id: 'base-narrow', quantity: 1, length: 60, width: 20, height: 80 }),
    line({ id: 'bridging-top', quantity: 1, length: 60, width: 50, height: 30 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 3);
  const top = result.placements.find((placement) => placement.lineId === 'bridging-top');
  assert.equal(top.z, 80);
  assert.ok(Math.abs(top.supportRatio - 0.9) < 1e-9);
});


test('rejects a stacking arrangement whose support is below 90 percent', () => {
  const container = { length: 100, width: 60, height: 120 };
  const boxes = expandBoxes([
    line({ id: 'base', quantity: 1, length: 80, width: 60, height: 80 }),
    line({ id: 'top', quantity: 1, length: 100, width: 60, height: 50 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 1);
  const unplaced = result.unplaced[0];
  assert.equal(unplaced.reason, 'no-position');
});


test('tries horizontal rotation when needed', () => {
  const container = { length: 50, width: 80, height: 40 };
  const boxes = expandBoxes([
    line({ id: 'long', quantity: 2, length: 80, width: 30, height: 20 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.ok(result.placements.every((placement) => placement.rotated === true));
  assert.equal(result.placements.length, 2);
});


test('uses a side orientation only for remainder boxes that cannot fit upright', () => {
  const container = { length: 100, width: 40, height: 100 };
  const boxes = expandBoxes([
    line({
      id: 'upright-fill',
      quantity: 3,
      length: 100,
      width: 10,
      height: 100,
      priority: 1,
    }),
    line({
      id: 'side-remainder',
      quantity: 1,
      length: 40,
      width: 40,
      height: 10,
      priority: 2,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);
  const upright = result.placements.filter((placement) => placement.priority === 1);
  assert.ok(upright.every((placement) => (
    placement.orientation === 'normal' || placement.orientation === 'rotated'
  )));
  const side = result.placements.find((placement) => placement.lineId === 'side-remainder');
  assert.equal(side.orientation, 'side');
  assert.equal(side.orientationLabel, '侧放');
  assert.equal(side.width, 10);
  assert.equal(side.depth, 40);
  assert.equal(side.height, 40);
  assert.equal(side.z, 0);
});


test('reports oversized and partially placed boxes', () => {
  const container = { length: 100, width: 100, height: 100 };
  const boxes = expandBoxes([
    line({ id: 'too-long', quantity: 1, length: 120, width: 20, height: 20 }),
    line({ id: 'normal', quantity: 10, length: 50, width: 50, height: 50 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.ok(result.placements.length >= 1);
  const oversized = result.unplaced.find((item) => item.boxId.startsWith('too-long:'));
  assert.equal(oversized.reason, 'oversized');
  const stats = calculatePackingStats({ container, boxes, placements: result.placements });
  assert.ok(stats.remainingCount > 0);
  assert.equal(stats.status, 'partial');
});


test('higher priority goods stack inside first and lower priority follows outward', () => {
  const container = { length: 200, width: 50, height: 100 };
  const boxes = expandBoxes([
    line({ id: 'later', quantity: 1, length: 50, width: 50, height: 50, priority: 2 }),
    line({ id: 'first', quantity: 2, length: 50, width: 50, height: 50, priority: 1 }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.deepEqual(result.placements.map((placement) => placement.priority), [1, 1, 2]);
  const highPriority = result.placements.filter((placement) => placement.priority === 1);
  assert.deepEqual(highPriority.map((placement) => placement.y), [0, 0]);
  assert.deepEqual(highPriority.map((placement) => placement.z), [0, 50]);
  assert.equal(result.placements[2].y, 50);
});


test('a priority-one box is loaded before a larger priority-two box', () => {
  const container = { length: 100, width: 100, height: 100 };
  const boxes = expandBoxes([
    line({
      id: 'low-priority-large',
      name: '低优先级大箱',
      quantity: 1,
      length: 80,
      width: 100,
      height: 100,
      priority: 2,
    }),
    line({
      id: 'high-priority-small',
      name: '高优先级小箱',
      quantity: 1,
      length: 60,
      width: 100,
      height: 100,
      priority: 1,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 1);
  assert.equal(result.placements[0].name, '高优先级小箱');
  assert.equal(result.unplaced[0].name, '低优先级大箱');
});


test('loads each deep working face before moving toward the door', () => {
  const container = { length: 300, width: 100, height: 100 };
  const boxes = expandBoxes([
    line({
      id: 'base',
      name: '优先级1底箱',
      quantity: 2,
      length: 100,
      width: 50,
      height: 60,
      priority: 1,
    }),
    line({
      id: 'outer',
      name: '优先级1外箱',
      quantity: 2,
      length: 100,
      width: 50,
      height: 50,
      priority: 1,
    }),
    line({
      id: 'top',
      name: '优先级2顶箱',
      quantity: 1,
      length: 100,
      width: 100,
      height: 40,
      priority: 2,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 5);
  assert.deepEqual(
    result.placements.map((placement) => [placement.name, placement.y, placement.z]),
    [
      ['优先级1底箱', 0, 0],
      ['优先级1底箱', 0, 0],
      ['优先级2顶箱', 0, 60],
      ['优先级1外箱', 100, 0],
      ['优先级1外箱', 100, 0],
    ],
  );
});


test('lower priority goods fill a top gap left by a higher priority stack', () => {
  const container = { length: 300, width: 100, height: 100 };
  const boxes = expandBoxes([
    line({
      id: 'base',
      name: '优先级1底箱',
      quantity: 2,
      length: 100,
      width: 50,
      height: 40,
      priority: 1,
    }),
    line({
      id: 'main',
      name: '优先级2主箱',
      quantity: 6,
      length: 100,
      width: 50,
      height: 25,
      priority: 2,
    }),
    line({
      id: 'top-off',
      name: '优先级3补位箱',
      quantity: 1,
      length: 100,
      width: 60,
      height: 10,
      priority: 3,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);

  const topOff = result.placements.find((placement) => placement.lineId === 'top-off');
  assert.equal(topOff.z, 90);
  assert.equal(topOff.y, 0);
  assert.ok(topOff.supportRatio >= 0.9);

  // 优先级 2 的余箱继续向柜门方向放，而不是挡住顶部补位。
  const outwardMain = result.placements.filter(
    (placement) => placement.lineId === 'main' && placement.y > 0,
  );
  assert.equal(outwardMain.length, 2);
  assert.ok(outwardMain.every((placement) => Math.abs(placement.z) < 1e-7));
});


test('lower priority goods also fill a remaining side gap', () => {
  const container = { length: 200, width: 100, height: 100 };
  const boxes = expandBoxes([
    line({
      id: 'main',
      name: '优先级2大箱',
      quantity: 2,
      length: 100,
      width: 40,
      height: 100,
      priority: 2,
    }),
    line({
      id: 'side',
      name: '优先级3侧补箱',
      quantity: 1,
      length: 100,
      width: 20,
      height: 100,
      priority: 3,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);
  const side = result.placements.find((placement) => placement.lineId === 'side');
  assert.equal(side.x, 80);
  assert.equal(side.y, 0);
  assert.equal(side.z, 0);
});


test('playback shows every supporting box before the box above it', () => {
  const container = { length: 120, width: 20, height: 120 };
  const boxes = expandBoxes([
    line({
      id: 'support',
      name: '下层承托箱',
      quantity: 3,
      length: 20,
      width: 40,
      height: 100,
      priority: 2,
    }),
    line({
      id: 'top',
      name: '上层箱',
      quantity: 1,
      length: 100,
      width: 20,
      height: 20,
      priority: 2,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 4);
  const top = result.placements.find((placement) => placement.lineId === 'top');
  assert.equal(top.z, 100);
  const supports = result.placements.filter((placement) => (
    Math.abs(placement.z + placement.height - top.z) < 1e-6
  ));
  assert.equal(supports.length, 3);
  assert.ok(supports.every((placement) => placement.loadOrder < top.loadOrder));
  assert.equal(top.loadOrder, 4);
});


test('playback shows a lower-priority support before the higher-priority box it carries', () => {
  const container = { length: 20, width: 20, height: 60 };
  const boxes = expandBoxes([
    line({
      id: 'high',
      name: '高优先级侧放箱',
      quantity: 1,
      length: 20,
      width: 40,
      height: 20,
      priority: 2,
    }),
    line({
      id: 'low',
      name: '低优先级承托箱',
      quantity: 1,
      length: 20,
      width: 20,
      height: 20,
      priority: 3,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, 2);
  const high = result.placements.find((placement) => placement.lineId === 'high');
  const low = result.placements.find((placement) => placement.lineId === 'low');
  assert.equal(high.orientation, 'side');
  assert.equal(high.z, 20);
  assert.equal(low.z, 0);
  assert.equal(low.loadOrder, 1);
  assert.equal(high.loadOrder, 2);
});


test('tail adjustment turns final side rotations into flat placements', () => {
  const container = { length: 100, width: 120, height: 110 };
  const boxes = expandBoxes([
    line({
      id: 'a',
      name: '产品1',
      quantity: 1,
      length: 60,
      width: 40,
      height: 20,
      priority: 4,
    }),
    line({
      id: 'b',
      name: '产品1',
      quantity: 8,
      length: 60,
      width: 20,
      height: 20,
      priority: 2,
    }),
    line({
      id: 'c',
      name: '产品4',
      quantity: 4,
      length: 50,
      width: 60,
      height: 40,
      priority: 3,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);
  assert.equal(result.unplaced.length, 0);
  assert.ok(result.placements.every((placement) => (
    placement.orientation === 'normal' || placement.orientation === 'rotated'
  )));
  assert.match(result.strategyId, /\+flat-tail-/);
});


test('widened five-column tail adjustment removes a side placement beyond three columns', () => {
  const container = { length: 220, width: 100, height: 110 };
  const boxes = expandBoxes([
    line({
      id: 'a',
      name: '产品4',
      quantity: 6,
      length: 20,
      width: 60,
      height: 50,
      priority: 2,
    }),
    line({
      id: 'b',
      name: '产品2',
      quantity: 6,
      length: 50,
      width: 40,
      height: 30,
      priority: 1,
    }),
    line({
      id: 'c',
      name: '产品2',
      quantity: 7,
      length: 60,
      width: 40,
      height: 40,
      priority: 4,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);
  assert.equal(result.unplaced.length, 0);
  assert.ok(result.placements.every((placement) => (
    placement.orientation === 'normal' || placement.orientation === 'rotated'
  )));
  assert.match(result.strategyId, /\+flat-tail-/);
});


test('upright tail is restacked to use vertical space even without any side placement', () => {
  const container = { length: 160, width: 80, height: 110 };
  const boxes = expandBoxes([
    line({
      id: 'a',
      name: '产品3',
      quantity: 1,
      length: 40,
      width: 20,
      height: 40,
      priority: 4,
    }),
    line({
      id: 'b',
      name: '产品1',
      quantity: 9,
      length: 20,
      width: 20,
      height: 50,
      priority: 4,
    }),
    line({
      id: 'c',
      name: '产品1',
      quantity: 6,
      length: 20,
      width: 20,
      height: 20,
      priority: 1,
    }),
    line({
      id: 'd',
      name: '产品3',
      quantity: 9,
      length: 20,
      width: 20,
      height: 20,
      priority: 2,
    }),
  ]);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.equal(result.placements.length, boxes.length);
  assert.equal(result.unplaced.length, 0);
  assert.ok(result.placements.every((placement) => (
    placement.orientation === 'normal' || placement.orientation === 'rotated'
  )));
  assert.match(result.strategyId, /\+flat-tail-height-desc/);
  const floorArea = result.placements
    .filter((placement) => placement.z === 0)
    .reduce((sum, placement) => sum + placement.width * placement.depth, 0);
  assert.equal(floorArea, 3600);
});


test('same product pieces cannot leave two or more empty depth columns between them', () => {
  const item = (name) => ({ name, dimsKey: `${name}-dims` });
  const placement = (y, name) => ({ y, box: item(name) });
  assert.equal(
    packingInternals.productsWithinTwoColumns([
      placement(0, 'A'),
      placement(20, 'A'),
      placement(10, 'B'),
      placement(30, 'B'),
    ]),
    true,
  );
  assert.equal(
    packingInternals.productsWithinTwoColumns([
      placement(0, 'A'),
      placement(10, 'A'),
      placement(20, 'A'),
      placement(30, 'A'),
    ]),
    true,
  );
  assert.equal(
    packingInternals.productsWithinTwoColumns([
      placement(0, 'A'),
      placement(30, 'A'),
      placement(20, 'B'),
      placement(10, 'C'),
    ]),
    false,
  );
});


test('packed depth span must stay continuous without a fully empty column', () => {
  const placement = (y, dy) => ({ y, dy });
  assert.equal(
    packingInternals.depthSpanIsContinuous([
      placement(0, 20),
      placement(20, 20),
      placement(10, 20),
    ]),
    true,
  );
  assert.equal(
    packingInternals.depthSpanIsContinuous([
      placement(0, 20),
      placement(30, 20),
    ]),
    false,
  );
});


test('global compaction removes leading and interior depth gaps', () => {
  const placement = (y, dy, order) => ({
    y,
    dy,
    x: 0,
    z: 0,
    box: { order },
  });
  const compacted = packingInternals.compactDepthGaps([
    placement(55, 15, 3),
    placement(10, 20, 1),
    placement(40, 10, 2),
  ]);
  assert.deepEqual(
    compacted
      .map((item) => [item.y, item.y + item.dy])
      .sort((left, right) => left[0] - right[0]),
    [[0, 20], [20, 30], [30, 45]],
  );
});


test('handles a 1000 box mixed workload without crossing the limit', () => {
  const container = preset('40HQ');
  const lines = [
    line({ id: 'mix-a', quantity: 320, length: 48, width: 36, height: 30 }),
    line({ id: 'mix-b', quantity: 280, length: 60, width: 40, height: 35 }),
    line({ id: 'mix-c', quantity: 200, length: 75, width: 52.5, height: 44 }),
    line({ id: 'mix-d', quantity: 140, length: 90, width: 62, height: 55 }),
    line({ id: 'mix-e', quantity: 60, length: 110, width: 88, height: 70 }),
  ];
  const boxes = expandBoxes(lines);
  assert.equal(boxes.length, 1000);
  const result = packContainer({ container, boxes });
  assertValidPacking(container, boxes, result);
  assert.ok(result.placements.length > 0);
  assert.equal(result.placements.length + result.unplaced.length, 1000);
});
