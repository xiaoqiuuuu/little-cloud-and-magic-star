import {
  DEFAULT_PRIORITY,
  FEATURE_VERSION,
  MAX_BOXES,
  MAX_PRIORITY,
  ORIENTATION_LABELS,
  SUPPORT_MIN_RATIO,
} from '../constants.js';


const COORD_SCALE = 100;
const RETRY_PASSES = 2;
const SIDE_RETRY_PASSES = 2;
const SUPPORT_DENOMINATOR = 10;
const SUPPORT_NUMERATOR = Math.round(SUPPORT_MIN_RATIO * SUPPORT_DENOMINATOR);


const toCoord = (value) => Math.round(Number(value) * COORD_SCALE);


const compareText = (left, right) => (
  left < right ? -1 : left > right ? 1 : 0
);


const dimsKey = (box) => (
  [box.length, box.width, box.height]
    .map((value) => Number(value).toFixed(2))
    .sort()
    .join('x')
);


const prepareBoxes = (boxes) => (Array.isArray(boxes) ? boxes : []).map((box) => {
  const width = toCoord(box.width);
  const length = toCoord(box.length);
  const height = toCoord(box.height);
  const allOrientations = [];
  const seenOrientations = new Set();
  const addOrientation = (dx, dy, dz, rotated, side, orientation) => {
    const key = `${dx},${dy},${dz}`;
    if (seenOrientations.has(key)) return;
    seenOrientations.add(key);
    allOrientations.push({
      dx,
      dy,
      dz,
      rotated,
      side,
      orientation,
      order: allOrientations.length,
    });
  };
  addOrientation(width, length, height, false, false, 'normal');
  addOrientation(length, width, height, true, false, 'rotated');
  addOrientation(height, length, width, false, true, 'side');
  addOrientation(length, height, width, true, true, 'side-rotated');
  addOrientation(width, height, length, false, true, 'side');
  addOrientation(height, width, length, true, true, 'side-rotated');
  const orientations = allOrientations.filter((item) => !item.side);
  const priority = Number.isInteger(Number(box.priority))
    ? Number(box.priority)
    : DEFAULT_PRIORITY;
  const boxDimsKey = dimsKey(box);
  return {
    ...box,
    widthInt: width,
    lengthInt: length,
    heightInt: height,
    orientations,
    sideOrientations: allOrientations.filter((item) => item.side),
    allOrientations,
    volume: Number(box.volume),
    maxSide: Math.max(box.length, box.width, box.height),
    baseArea: Number(box.length) * Number(box.width),
    dimsKey: boxDimsKey,
    productKey: `${priority}\u0000${String(box.name ?? '')}\u0000${boxDimsKey}`,
    priority,
  };
});


// 保持输入顺序，把同一优先级下的同一产品聚成一组。
const groupBoxesByProduct = (boxes) => {
  const groups = new Map();
  boxes.forEach((box) => {
    if (!groups.has(box.productKey)) groups.set(box.productKey, []);
    groups.get(box.productKey).push(box);
  });
  return Array.from(groups.values());
};


const pointComparators = {
  deepLow: (a, b) => (a.y - b.y) || (a.z - b.z) || (a.x - b.x),
};


const strategies = [
  {
    id: 'priority-volume-inside',
    sortBoxes: (a, b) => (
      (a.priority - b.priority)
      || (b.volume - a.volume)
      || (b.maxSide - a.maxSide)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'priority-base-area-inside',
    sortBoxes: (a, b) => (
      (a.priority - b.priority)
      || (b.baseArea - a.baseArea)
      || (b.height - a.height)
      || (b.volume - a.volume)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'priority-height-inside',
    sortBoxes: (a, b) => (
      (a.priority - b.priority)
      || (b.height - a.height)
      || (b.volume - a.volume)
      || (b.baseArea - a.baseArea)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'priority-longest-side-inside',
    sortBoxes: (a, b) => (
      (a.priority - b.priority)
      || (b.maxSide - a.maxSide)
      || (b.volume - a.volume)
      || (b.baseArea - a.baseArea)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'priority-grouped-inside',
    sortBoxes: (a, b) => (
      (a.priority - b.priority)
      || (b.volume - a.volume)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
];


// 末端重整不使用优先级；用不同尺寸顺序再试一次全正放。
const flatTailStrategies = [
  {
    id: 'flat-tail-height-desc',
    sortBoxes: (a, b) => (
      (b.height - a.height)
      || (b.baseArea - a.baseArea)
      || (b.volume - a.volume)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'flat-tail-height-asc',
    sortBoxes: (a, b) => (
      (a.height - b.height)
      || (b.baseArea - a.baseArea)
      || (b.volume - a.volume)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'flat-tail-volume-desc',
    sortBoxes: (a, b) => (
      (b.volume - a.volume)
      || (b.baseArea - a.baseArea)
      || (b.height - a.height)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
  {
    id: 'flat-tail-base-area-desc',
    sortBoxes: (a, b) => (
      (b.baseArea - a.baseArea)
      || (b.volume - a.volume)
      || (b.height - a.height)
      || compareText(a.dimsKey, b.dimsKey)
      || (a.order - b.order)
    ),
    pointComparator: pointComparators.deepLow,
  },
];


const productIdentity = (box) => (
  `${String(box.name ?? '')}\u0000${box.dimsKey}`
);


// 同一产品可以连续占用多列，但相邻两段之间最多只能夹一列。
const productsWithinTwoColumns = (placements) => {
  const depthColumns = Array.from(new Set(placements.map((item) => item.y)))
    .sort((left, right) => left - right);
  const columnIndex = new Map(
    depthColumns.map((depth, index) => [depth, index]),
  );
  const productColumns = new Map();
  placements.forEach((item) => {
    const key = productIdentity(item.box);
    if (!productColumns.has(key)) productColumns.set(key, new Set());
    productColumns.get(key).add(columnIndex.get(item.y));
  });
  return Array.from(productColumns.values()).every((columns) => {
    const ordered = Array.from(columns).sort((left, right) => left - right);
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index] - ordered[index - 1] > 2) return false;
    }
    return true;
  });
};


// 已堆放范围内不能出现完全没货的深度空档。
const depthSpanIsContinuous = (placements) => {
  if (placements.length === 0) return true;
  const intervals = placements
    .map((item) => {
      const depth = item.dy ?? item.depth;
      return [item.y, item.y + depth];
    })
    .sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  let reached = intervals[0][1];
  for (let index = 1; index < intervals.length; index += 1) {
    const [start, end] = intervals[index];
    if (start > reached + 1e-6) return false;
    reached = Math.max(reached, end);
  }
  return true;
};


// 把整柜货物沿柜深向柜内端压紧：只删除完全没货的深度空档。
// 每个连续货段作为一个整体移动，因此段内支撑和相对位置都不变。
const compactDepthGaps = (placements) => {
  if (placements.length === 0) return placements;
  const ordered = placements.slice().sort((left, right) => (
    (left.y - right.y)
    || (left.z - right.z)
    || (left.x - right.x)
    || (left.box.order - right.box.order)
  ));
  const groups = [];
  ordered.forEach((placement) => {
    const last = groups[groups.length - 1];
    if (!last || placement.y > last.end + 1e-6) {
      groups.push({
        start: placement.y,
        end: placement.y + placement.dy,
        items: [placement],
      });
    } else {
      last.end = Math.max(last.end, placement.y + placement.dy);
      last.items.push(placement);
    }
  });
  let shift = groups[0].start;
  let previousEnd = null;
  const newY = new Map();
  groups.forEach((group, index) => {
    if (index > 0) shift += group.start - previousEnd;
    group.items.forEach((placement) => {
      newY.set(placement, placement.y - shift);
    });
    previousEnd = group.end;
  });
  return placements.map((placement) => {
    const y = newY.get(placement);
    return y === placement.y ? placement : { ...placement, y };
  });
};


const depthMetrics = (placements) => ({
  maxDepth: placements.length > 0
    ? Math.max(...placements.map((placement) => placement.y + placement.dy))
    : 0,
  floorArea: placements
    .filter((placement) => placement.z === 0)
    .reduce((sum, placement) => sum + placement.dx * placement.dy, 0),
  columns: new Set(placements.map((placement) => placement.y)).size,
});


const isMoreCompact = (candidate, baseline) => {
  if (candidate.maxDepth > baseline.maxDepth + 1e-6) return false;
  if (Math.abs(candidate.maxDepth - baseline.maxDepth) > 1e-6) return true;
  if (candidate.floorArea < baseline.floorArea - 1e-6) return true;
  return (
    Math.abs(candidate.floorArea - baseline.floorArea) <= 1e-6
    && candidate.columns < baseline.columns
  );
};


const resultValue = (placements) => {
  const priorityVolumes = Array.from({ length: MAX_PRIORITY }, () => 0);
  placements.forEach((placement) => {
    const priorityIndex = Math.min(MAX_PRIORITY - 1, Math.max(0, placement.box.priority - 1));
    priorityVolumes[priorityIndex] += placement.box.volume;
  });
  return {
    volume: placements.reduce((sum, placement) => sum + placement.box.volume, 0),
    count: placements.length,
    priorityVolumes,
    priorityScore: placements.reduce(
      (sum, placement) => sum + (MAX_PRIORITY + 1 - placement.box.priority),
      0,
    ),
  };
};


const compareResults = (left, right) => {
  if (!left) return -1;
  if (!right) return 1;
  for (let priorityIndex = 0; priorityIndex < MAX_PRIORITY; priorityIndex += 1) {
    const difference = (
      left.value.priorityVolumes[priorityIndex]
      - right.value.priorityVolumes[priorityIndex]
    );
    if (Math.abs(difference) > 1e-9) return difference;
  }
  if (left.value.volume !== right.value.volume) {
    return left.value.volume - right.value.volume;
  }
  if (left.value.count !== right.value.count) {
    return left.value.count - right.value.count;
  }
  if (left.value.priorityScore !== right.value.priorityScore) {
    return left.value.priorityScore - right.value.priorityScore;
  }
  return 0;
};


const runStrategy = ({
  container,
  boxes,
  strategy,
  onProgress,
  strategyIndex,
  strategyCount,
  fixedPlacements = [],
  minY = 0,
  minYByBox = null,
}) => {
  const { width: W, length: L, height: H } = container;
  const placed = fixedPlacements.slice();
  const topGroups = new Map();
  const points = [];
  const seenPoints = new Set();
  const pointHeap = [];
  const pointLess = (left, right) => strategy.pointComparator(left, right) < 0;
  const pushPoint = (point) => {
    let index = pointHeap.length;
    pointHeap.push(point);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!pointLess(pointHeap[index], pointHeap[parent])) break;
      [pointHeap[index], pointHeap[parent]] = [pointHeap[parent], pointHeap[index]];
      index = parent;
    }
  };
  const popPoint = () => {
    const first = pointHeap[0];
    const last = pointHeap.pop();
    if (pointHeap.length > 0) {
      pointHeap[0] = last;
      let index = 0;
      while (index < pointHeap.length) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= pointHeap.length) break;
        let child = left;
        if (right < pointHeap.length && pointLess(pointHeap[right], pointHeap[left])) {
          child = right;
        }
        if (!pointLess(pointHeap[child], pointHeap[index])) break;
        [pointHeap[index], pointHeap[child]] = [pointHeap[child], pointHeap[index]];
        index = child;
      }
    }
    return first;
  };

  const addPoint = (x, y, z) => {
    if (x < 0 || y < minY || z < 0 || x >= W || y >= L || z >= H) return;
    const key = `${x},${y},${z}`;
    if (seenPoints.has(key)) return;
    seenPoints.add(key);
    const point = { x, y, z };
    points.push(point);
    pushPoint(point);
  };

  const minimumYFor = (box) => {
    const specificMinimum = minYByBox?.get(box.id);
    return specificMinimum == null ? minY : Math.max(minY, specificMinimum);
  };

  addPoint(0, minY, 0);

  const addPointsFor = (placement) => {
    const { x, y, z, dx, dy, dz } = placement;
    [
      [x + dx, y, z],
      [x, y + dy, z],
      [x, y, z + dz],
      [x + dx, y + dy, z],
      [x + dx, y, z + dz],
      [x, y + dy, z + dz],
      [x + dx, y + dy, z + dz],
      [0, y, z],
      [0, y + dy, z],
      [x, 0, z],
      [x + dx, 0, z],
      [x, y, 0],
      [x + dx, y, 0],
      [x, y + dy, 0],
    ].forEach(([px, py, pz]) => addPoint(px, py, pz));
  };

  fixedPlacements.forEach((placement) => {
    const top = placement.z + placement.dz;
    if (!topGroups.has(top)) topGroups.set(top, []);
    topGroups.get(top).push(placement);
    addPointsFor(placement);
  });

  const collides = (x, y, z, dx, dy, dz) => {
    for (let index = 0; index < placed.length; index += 1) {
      const other = placed[index];
      if (x >= other.x + other.dx || x + dx <= other.x) continue;
      if (y >= other.y + other.dy || y + dy <= other.y) continue;
      if (z >= other.z + other.dz || z + dz <= other.z) continue;
      return true;
    }
    return false;
  };

  const supportArea = (x, y, z, dx, dy) => {
    if (z === 0) return dx * dy;
    const group = topGroups.get(z);
    if (!group) return 0;
    let area = 0;
    for (let index = 0; index < group.length; index += 1) {
      const other = group[index];
      const overlapX = Math.max(0, Math.min(x + dx, other.x + other.dx) - Math.max(x, other.x));
      if (overlapX === 0) continue;
      const overlapY = Math.max(0, Math.min(y + dy, other.y + other.dy) - Math.max(y, other.y));
      if (overlapY === 0) continue;
      area += overlapX * overlapY;
    }
    return area;
  };

  const commit = (box, orientation, point, support) => {
    const placement = {
      box,
      x: point.x,
      y: point.y,
      z: point.z,
      dx: orientation.dx,
      dy: orientation.dy,
      dz: orientation.dz,
      rotated: orientation.rotated,
      side: orientation.side,
      orientation: orientation.orientation,
      support,
    };
    placed.push(placement);
    const top = placement.z + placement.dz;
    if (!topGroups.has(top)) topGroups.set(top, []);
    topGroups.get(top).push(placement);
    addPointsFor(placement);
  };

  const bestPlacementAtPoint = (
    box,
    point,
    candidateOrientations = box.orientations,
  ) => {
    let best = null;
    for (
      let orientationIndex = 0;
      orientationIndex < candidateOrientations.length;
      orientationIndex += 1
    ) {
      const orientation = candidateOrientations[orientationIndex];
      if (
        point.x + orientation.dx > W
        || point.y + orientation.dy > L
        || point.z + orientation.dz > H
      ) continue;
      const baseArea = orientation.dx * orientation.dy;
      const supportedArea = supportArea(
        point.x,
        point.y,
        point.z,
        orientation.dx,
        orientation.dy,
      );
      if (supportedArea * SUPPORT_DENOMINATOR < baseArea * SUPPORT_NUMERATOR) continue;
      if (collides(
        point.x,
        point.y,
        point.z,
        orientation.dx,
        orientation.dy,
        orientation.dz,
      )) continue;
      const supportRatio = baseArea > 0 ? supportedArea / baseArea : 0;
      if (
        !best
        || supportRatio > best.supportRatio
        || (
          supportRatio === best.supportRatio
          && orientation.order < best.orientation.order
        )
      ) {
        best = { orientation, point, support: supportRatio };
      }
    }
    return best;
  };

  const tryPlaceBox = (box, orientations = box.orientations) => {
    const orderedPoints = points.slice().sort(strategy.pointComparator);
    for (let pointIndex = 0; pointIndex < orderedPoints.length; pointIndex += 1) {
      const point = orderedPoints[pointIndex];
      if (point.y < minimumYFor(box)) continue;
      if (point.z > 0 && !topGroups.has(point.z)) continue;
      const best = bestPlacementAtPoint(box, point, orientations);
      if (best) {
        commit(box, best.orientation, best.point, best.support);
        return true;
      }
    }
    return false;
  };

  const buildTopAlignmentPoints = (box, orientation) => {
    const anchors = new Map();
    const addAnchor = (x, y, z) => {
      if (x < 0 || y < minimumYFor(box) || z < 0) return;
      if (x + orientation.dx > W || y + orientation.dy > L) return;
      if (z + orientation.dz > H) return;
      const key = `${x},${y},${z}`;
      if (!anchors.has(key)) anchors.set(key, { x, y, z });
    };
    topGroups.forEach((group, z) => {
      if (z + orientation.dz > H) return;
      group.forEach((supportBox) => {
        const xOptions = [supportBox.x, supportBox.x + supportBox.dx - orientation.dx];
        const yOptions = [supportBox.y, supportBox.y + supportBox.dy - orientation.dy];
        xOptions.forEach((x) => {
          yOptions.forEach((y) => addAnchor(x, y, z));
        });
      });
    });
    return Array.from(anchors.values()).sort(strategy.pointComparator);
  };

  const tryPlaceBoxExhaustive = (box, candidates = box.orientations) => {
    if (tryPlaceBox(box, candidates)) return true;
    const orientations = candidates.slice().sort(
      (left, right) => left.order - right.order,
    );
    for (let orientationIndex = 0; orientationIndex < orientations.length; orientationIndex += 1) {
      const orientation = orientations[orientationIndex];
      const anchors = buildTopAlignmentPoints(box, orientation);
      for (let anchorIndex = 0; anchorIndex < anchors.length; anchorIndex += 1) {
        const point = anchors[anchorIndex];
        const best = bestPlacementAtPoint(box, point, [orientation]);
        if (best) {
          commit(box, best.orientation, best.point, best.support);
          return true;
        }
      }
    }
    return false;
  };

  const sortedBoxes = groupBoxesByProduct(
    boxes.slice().sort(strategy.sortBoxes),
  ).flat();
  const canFitUpright = (box) => box.orientations.some((orientation) => (
    orientation.dx <= W && orientation.dy <= L && orientation.dz <= H
  ));
  let unplaced = sortedBoxes.filter((box) => !canFitUpright(box));
  const remainingBoxes = sortedBoxes.filter(canFitUpright);
  const progressEvery = Math.max(1, Math.floor(sortedBoxes.length / 40));

  // 从柜内到柜门的实际作业顺序：逐个候选位置作业，在每个位置先尝试
  // 优先级更高的货物；只有这个位置放不下当前货物时，才由下一优先级补位。
  while (remainingBoxes.length > 0 && pointHeap.length > 0) {
    const point = popPoint();
    if (point.z > 0 && !topGroups.has(point.z)) continue;
    let selectedIndex = -1;
    let selectedPlacement = null;
    for (let index = 0; index < remainingBoxes.length; index += 1) {
      const box = remainingBoxes[index];
      if (point.y < minimumYFor(box)) continue;
      const candidate = bestPlacementAtPoint(box, point, box.orientations);
      if (candidate) {
        selectedIndex = index;
        selectedPlacement = candidate;
        break;
      }
    }
    if (selectedIndex < 0) continue;
    const [box] = remainingBoxes.splice(selectedIndex, 1);
    commit(box, selectedPlacement.orientation, selectedPlacement.point, selectedPlacement.support);
    if (
      onProgress
      && (
        placed.length % progressEvery === 0
        || remainingBoxes.length === 0
      )
    ) {
      onProgress({
        strategy: strategyIndex + 1,
        strategies: strategyCount,
        processed: placed.length,
        total: sortedBoxes.length,
      });
    }
  }
  unplaced = unplaced.concat(remainingBoxes);
  if (onProgress) {
    onProgress({
      strategy: strategyIndex + 1,
      strategies: strategyCount,
      processed: sortedBoxes.length,
      total: sortedBoxes.length,
    });
  }

  // 主装入结束后，同一产品的余箱先集中尝试顶部、侧边和夹缝等既有空位；
  // 当前优先级放不下时，再由下一优先级的整组货物补位。
  for (let pass = 0; pass < RETRY_PASSES && unplaced.length > 0; pass += 1) {
    const stillUnplaced = [];
    let moved = false;
    groupBoxesByProduct(unplaced).forEach((group) => {
      group.forEach((box) => {
        if (tryPlaceBoxExhaustive(box)) moved = true;
        else stillUnplaced.push(box);
      });
    });
    unplaced = stillUnplaced;
    if (!moved) break;
  }

  // 只为最终选中的正放方案补做侧放，避免在多个候选方案中重复计算。
  const finishWithSideOrientations = () => {
    // 正放（含水平横转）全部尝试完后，仍放不下的余货才允许侧放或竖放：
    // 原长或原宽朝上，并继续校验占地、碰撞和 90% 底面支撑。
    for (let pass = 0; pass < SIDE_RETRY_PASSES && unplaced.length > 0; pass += 1) {
      const stillUnplaced = [];
      let moved = false;
      groupBoxesByProduct(unplaced).forEach((group) => {
        group.forEach((box) => {
          if (
            box.sideOrientations.length > 0
            && tryPlaceBoxExhaustive(box, box.sideOrientations)
          ) moved = true;
          else stillUnplaced.push(box);
        });
      });
      unplaced = stillUnplaced;
      if (!moved) break;
    }
    return {
      strategyId: strategy.id,
      placements: placed,
      unplaced,
      value: resultValue(placed),
    };
  };

  return {
    strategyId: strategy.id,
    placements: placed,
    unplaced,
    value: resultValue(placed),
    finishWithSideOrientations,
  };
};


/**
 * 确定性三维装箱启发式。
 * 坐标约定：x 为柜宽（左→右），y 为柜深（柜内→柜门），z 为高度（下→上）。
 * 从柜内端到柜门逐个位置作业：同一位置先尝试更高优先级，放不下时才由
 * 下一优先级补位；装满当前深度后再向柜门推进。
 * 不追求数学证明的最优解；相同输入始终执行相同的排序、候选点和选择规则。
 */
export const packContainer = ({
  container,
  boxes,
  onProgress,
  includeStrategySummary = false,
}) => {
  if (!container) throw new Error('缺少柜体参数');
  const preparedContainer = {
    width: toCoord(container.width),
    length: toCoord(container.length),
    height: toCoord(container.height),
  };
  if (preparedContainer.width <= 0 || preparedContainer.length <= 0 || preparedContainer.height <= 0) {
    throw new Error('柜体尺寸必须大于 0');
  }
  const sourceBoxes = prepareBoxes(boxes);
  if (sourceBoxes.length > MAX_BOXES) {
    throw new Error(`最多支持 ${MAX_BOXES} 个实物纸箱`);
  }
  if (sourceBoxes.length === 0) {
    return {
      engineVersion: FEATURE_VERSION,
      strategyId: null,
      placements: [],
      unplaced: [],
    };
  }

  let best = null;
  const strategySummary = [];
  for (let index = 0; index < strategies.length; index += 1) {
    const candidate = runStrategy({
      container: preparedContainer,
      boxes: sourceBoxes,
      strategy: strategies[index],
      onProgress,
      strategyIndex: index,
      strategyCount: strategies.length,
    });
    strategySummary.push({
      id: candidate.strategyId,
      loadedCount: candidate.value.count,
      loadedVolume: candidate.value.volume,
      priorityScore: candidate.value.priorityScore,
    });
    if (!best || compareResults(candidate, best) > 0) {
      best = candidate;
    }
    if (best.placements.length === sourceBoxes.length) break;
  }

  if (best && best.unplaced.length > 0) {
    best = best.finishWithSideOrientations();
  }

  // 柜门末端局部重整：最多回退 5 个深度列、每件货物向柜内最多 3 列。
  // 有侧放时优先恢复全平放；全平放时尝试把高/大件放到下方、小件放到上方，
  // 只有深度或占地更紧凑时才采用。两者都不参考优先级。
  const adjustFlatTail = (currentBest) => {
    if (currentBest.placements.length === 0) return null;
    const hasSide = currentBest.placements.some((placement) => placement.side);
    const baselineMetrics = hasSide
      ? null
      : depthMetrics(compactDepthGaps(currentBest.placements));
    const depthColumns = Array.from(
      new Set(currentBest.placements.map((placement) => placement.y)),
    ).sort((left, right) => left - right);
    const maxWindow = Math.min(5, depthColumns.length);
    for (let windowSize = Math.min(2, maxWindow); windowSize <= maxWindow; windowSize += 1) {
      const tailMinY = depthColumns[depthColumns.length - windowSize];
      const tailPlacements = currentBest.placements.filter(
        (placement) => placement.y >= tailMinY,
      );
      if (hasSide && !tailPlacements.some((placement) => placement.side)) continue;
      if (
        !hasSide
        && new Set(tailPlacements.map((placement) => placement.box.dimsKey)).size < 2
      ) continue;
      const fixedPlacements = currentBest.placements.filter(
        (placement) => placement.y < tailMinY,
      );
      const tailBoxes = tailPlacements.map((placement) => placement.box);
      const columnIndex = new Map(
        depthColumns.map((depth, index) => [depth, index]),
      );
      const minYByBox = new Map(
        tailPlacements.map((placement) => {
          const originalColumn = columnIndex.get(placement.y);
          const inwardLimit = depthColumns[Math.max(0, originalColumn - 3)];
          return [placement.box.id, Math.max(tailMinY, inwardLimit)];
        }),
      );
      for (
        let strategyIndex = 0;
        strategyIndex < (hasSide ? flatTailStrategies.length : 1);
        strategyIndex += 1
      ) {
        const candidate = runStrategy({
          container: preparedContainer,
          boxes: tailBoxes,
          strategy: flatTailStrategies[strategyIndex],
          strategyIndex,
          strategyCount: flatTailStrategies.length,
          fixedPlacements,
          minY: tailMinY,
          minYByBox,
        });
        if (candidate.unplaced.length > 0) continue;
        if (candidate.placements.length !== currentBest.placements.length) continue;
        if (candidate.placements.some((placement) => placement.side)) continue;
        const compactedPlacements = compactDepthGaps(candidate.placements);
        if (!productsWithinTwoColumns(compactedPlacements)) continue;
        if (
          !hasSide
          && !isMoreCompact(depthMetrics(compactedPlacements), baselineMetrics)
        ) continue;
        return {
          ...currentBest,
          strategyId: `${currentBest.strategyId}+${candidate.strategyId}`,
          placements: compactedPlacements,
          value: candidate.value,
        };
      }
    }
    return null;
  };

  const flatTailBest = adjustFlatTail(best);
  if (flatTailBest) best = flatTailBest;
  best = {
    ...best,
    placements: compactDepthGaps(best.placements),
  };

  const preferredOrder = best.placements.slice();
  const dependencies = new Map(
    best.placements.map((placement) => [placement, []]),
  );
  best.placements.forEach((placement) => {
    if (placement.z <= 0) return;
    dependencies.get(placement).push(...best.placements.filter((support) => (
      support !== placement
      && Math.abs(support.z + support.dz - placement.z) < 1e-6
      && Math.max(0, Math.min(placement.x + placement.dx, support.x + support.dx)
        - Math.max(placement.x, support.x)) > 1e-7
      && Math.max(0, Math.min(placement.y + placement.dy, support.y + support.dy)
        - Math.max(placement.y, support.y)) > 1e-7
    )));
  });

  // 回放和导出直接使用真实放置顺序；承托关系检查作为最后一道保护，
  // 确保每个箱子一定等它的全部承托箱先显示。
  const orderedPlacements = [];
  const visitedPlacements = new Set();
  const visitPlacement = (placement) => {
    if (visitedPlacements.has(placement)) return;
    visitedPlacements.add(placement);
    dependencies.get(placement).sort((a, b) => (
      (a.box.priority - b.box.priority)
      || (a.z - b.z)
      || (a.y - b.y)
      || (a.x - b.x)
      || (a.box.order - b.box.order)
    )).forEach(visitPlacement);
    orderedPlacements.push(placement);
  };
  preferredOrder.forEach(visitPlacement);

  const placements = orderedPlacements.map((placement, index) => ({
    boxId: placement.box.id,
    lineId: placement.box.lineId,
    name: placement.box.name,
    color: placement.box.color,
    priority: placement.box.priority,
    loadOrder: index + 1,
    x: placement.x / COORD_SCALE,
    y: placement.y / COORD_SCALE,
    z: placement.z / COORD_SCALE,
    width: placement.dx / COORD_SCALE,
    depth: placement.dy / COORD_SCALE,
    height: placement.dz / COORD_SCALE,
    sourceLength: placement.box.length,
    sourceWidth: placement.box.width,
    sourceHeight: placement.box.height,
    rotated: placement.rotated,
    orientation: placement.orientation,
    orientationLabel: ORIENTATION_LABELS[placement.orientation]
      || ORIENTATION_LABELS.normal,
    supportRatio: placement.support,
  }));

  const unplaced = best.unplaced
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((box) => {
      const fitsOrientation = box.orientations.some((orientation) => (
        orientation.dx <= preparedContainer.width
        && orientation.dy <= preparedContainer.length
        && orientation.dz <= preparedContainer.height
      ));
      const fitsSideOrientation = box.sideOrientations.some((orientation) => (
        orientation.dx <= preparedContainer.width
        && orientation.dy <= preparedContainer.length
        && orientation.dz <= preparedContainer.height
      ));
      return {
        boxId: box.id,
        lineId: box.lineId,
        name: box.name,
        reason: (fitsOrientation || fitsSideOrientation) ? 'no-position' : 'oversized',
      };
    });

  return {
    engineVersion: FEATURE_VERSION,
    strategyId: best.strategyId,
    placements,
    unplaced,
    ...(includeStrategySummary ? { strategySummary } : {}),
  };
};


export const packingInternals = {
  COORD_SCALE,
  compactDepthGaps,
  depthSpanIsContinuous,
  productsWithinTwoColumns,
  toCoord,
};
