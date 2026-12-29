import {
  CARGO_COLORS,
  CONTAINER_PRESETS,
  CUSTOM_CONTAINER_ID,
  DEFAULT_CONTAINER_ID,
  DEFAULT_PLAN_NAME,
  DEFAULT_PRIORITY,
  MAX_BOXES,
  MAX_CARGO_DIMENSION_CM,
  MAX_CONTAINER_DIMENSION_CM,
  MAX_DECIMALS,
  MAX_PRIORITY,
  MIN_DIMENSION_CM,
  MIN_PRIORITY,
  ORIENTATION_LABELS,
  PLAN_STATUS,
  SUPPORT_MIN_RATIO,
} from './constants.js';


const DECIMAL_TWO_PLACES = /^\d+(?:\.\d{1,2})?$/;
const POSITIVE_INTEGER = /^\d+$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

let rowSequence = 0;


export const normalizeText = (value) => (
  value == null ? '' : String(value).trim()
);


export const formatDecimal = (value, digits = 2) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  const fixed = numeric.toFixed(digits);
  return /^-0(?:\.0+)?$/.test(fixed) ? fixed.slice(1) : fixed;
};


export const formatPercent = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  return `${formatDecimal(numeric, 2)}%`;
};


export const formatCm = (value) => `${formatDecimal(value, 2)} cm`;


export const formatM3 = (value) => `${formatDecimal(value, 2)} m³`;


export const formatDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};


export const sanitizeFileName = (value) => (
  normalizeText(value)
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60)
    || '未命名方案'
);


export const createCargoRow = (overrides = {}, index = 0) => ({
  id: overrides.id || `line-${Date.now().toString(36)}-${rowSequence += 1}`,
  name: overrides.name == null ? '' : String(overrides.name),
  quantity: overrides.quantity == null ? '' : String(overrides.quantity),
  length: overrides.length == null ? '' : String(overrides.length),
  width: overrides.width == null ? '' : String(overrides.width),
  height: overrides.height == null ? '' : String(overrides.height),
  color: overrides.color || CARGO_COLORS[index % CARGO_COLORS.length],
  priority: overrides.priority == null ? '' : String(overrides.priority),
});


export const cargoLineToForm = (line, index = 0) => createCargoRow({
  id: line.id || `line-saved-${index + 1}`,
  name: line.name,
  quantity: line.quantity,
  length: line.length,
  width: line.width,
  height: line.height,
  color: line.color,
  priority: line.priority,
}, index);


export const isBlankCargoRow = (row) => {
  if (!row) return true;
  const keys = ['name', 'quantity', 'length', 'width', 'height', 'priority'];
  return keys.every((key) => normalizeText(row[key]) === '');
};


const parseTwoDecimalNumber = (value, label, min, max) => {
  const raw = normalizeText(value);
  if (!raw) return { error: `请输入${label}` };
  if (!DECIMAL_TWO_PLACES.test(raw)) {
    return { error: `${label}只能是数字，最多保留两位小数` };
  }
  if (raw.split('.')[1]?.length > MAX_DECIMALS) {
    return { error: `${label}最多保留两位小数` };
  }
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric < min || numeric > max) {
    return { error: `${label}需在 ${min}–${max} cm 之间` };
  }
  return { value: numeric };
};


export const parseCargoRow = (row, index = 0) => {
  const errors = {};
  const id = normalizeText(row?.id) || `line-${index + 1}`;
  const name = normalizeText(row?.name);
  const quantityRaw = normalizeText(row?.quantity);
  const priorityRaw = normalizeText(row?.priority);
  const color = normalizeText(row?.color);

  if (!name) {
    errors.name = '请输入货物名称';
  } else if (name.length > 80) {
    errors.name = '货物名称不能超过 80 个字符';
  }

  let quantity;
  if (!POSITIVE_INTEGER.test(quantityRaw)) {
    errors.quantity = `件数必须是 1–${MAX_BOXES} 的正整数`;
  } else {
    quantity = Number(quantityRaw);
    if (quantity < 1 || quantity > MAX_BOXES) {
      errors.quantity = `件数必须是 1–${MAX_BOXES} 的正整数`;
    }
  }

  const length = parseTwoDecimalNumber(
    row?.length,
    '长',
    MIN_DIMENSION_CM,
    MAX_CARGO_DIMENSION_CM,
  );
  const width = parseTwoDecimalNumber(
    row?.width,
    '宽',
    MIN_DIMENSION_CM,
    MAX_CARGO_DIMENSION_CM,
  );
  const height = parseTwoDecimalNumber(
    row?.height,
    '高',
    MIN_DIMENSION_CM,
    MAX_CARGO_DIMENSION_CM,
  );
  if (length.error) errors.length = length.error;
  if (width.error) errors.width = width.error;
  if (height.error) errors.height = height.error;

  let priority = DEFAULT_PRIORITY;
  if (priorityRaw) {
    if (!POSITIVE_INTEGER.test(priorityRaw)) {
      errors.priority = '优先级必须是 1–10 的整数';
    } else {
      priority = Number(priorityRaw);
      if (priority < MIN_PRIORITY || priority > MAX_PRIORITY) {
        errors.priority = '优先级必须是 1–10 的整数';
      }
    }
  }

  if (!color) {
    errors.color = '请选择颜色';
  } else if (!HEX_COLOR.test(color)) {
    errors.color = '颜色格式不正确';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, id, errors };
  }

  return {
    ok: true,
    id,
    value: {
      id,
      name,
      quantity,
      length: length.value,
      width: width.value,
      height: height.value,
      color: color.toUpperCase(),
      priority,
    },
  };
};


export const validateCargoRows = (rows) => {
  const list = Array.isArray(rows) ? rows : [];
  const validLines = [];
  const invalidRows = [];
  let totalBoxes = 0;

  list.forEach((row, index) => {
    if (isBlankCargoRow(row)) return;
    const parsed = parseCargoRow(row, index);
    if (!parsed.ok) {
      invalidRows.push({ index, id: parsed.id, errors: parsed.errors });
      return;
    }
    validLines.push(parsed.value);
    totalBoxes += parsed.value.quantity;
  });

  const errors = [];
  if (invalidRows.length > 0) {
    errors.push(`有 ${invalidRows.length} 行货物填写不完整或超出范围，这些行不会参与计算`);
  }
  if (totalBoxes > MAX_BOXES) {
    errors.push(`总件数为 ${totalBoxes}，超过上限 ${MAX_BOXES} 件`);
  }
  if (validLines.length === 0) {
    errors.push('请至少填写一行有效货物');
  }

  return {
    validLines,
    invalidRows,
    totalBoxes,
    errors,
    tooManyBoxes: totalBoxes > MAX_BOXES,
  };
};


export const findContainerPreset = (containerId) => (
  CONTAINER_PRESETS.find((preset) => preset.id === containerId) || null
);


export const createCustomContainerForm = (overrides = {}) => ({
  name: overrides.name || '自定义柜型',
  length: overrides.length == null ? '' : String(overrides.length),
  width: overrides.width == null ? '' : String(overrides.width),
  height: overrides.height == null ? '' : String(overrides.height),
});


export const validateContainerInput = (containerSelection, customContainer = {}) => {
  if (containerSelection !== CUSTOM_CONTAINER_ID) {
    const preset = findContainerPreset(containerSelection);
    if (!preset) {
      return { ok: false, errors: { container: '请选择柜型' } };
    }
    return {
      ok: true,
      value: {
        presetId: preset.id,
        name: preset.name,
        shortName: preset.shortName,
        length: preset.length,
        width: preset.width,
        height: preset.height,
        isCustom: false,
      },
    };
  }

  const errors = {};
  const name = normalizeText(customContainer.name);
  if (!name) {
    errors.name = '请输入自定义柜型名称';
  } else if (name.length > 80) {
    errors.name = '柜型名称不能超过 80 个字符';
  }
  const fields = {};
  [
    ['length', '长'],
    ['width', '宽'],
    ['height', '高'],
  ].forEach(([key, label]) => {
    const parsed = parseTwoDecimalNumber(
      customContainer[key],
      label,
      MIN_DIMENSION_CM,
      MAX_CONTAINER_DIMENSION_CM,
    );
    if (parsed.error) {
      errors[key] = parsed.error.replace(' cm', '');
    } else {
      fields[key] = parsed.value;
    }
  });

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      presetId: CUSTOM_CONTAINER_ID,
      name,
      shortName: '自定义',
      length: fields.length,
      width: fields.width,
      height: fields.height,
      isCustom: true,
    },
  };
};


export const validatePlanName = (name) => {
  const normalized = normalizeText(name);
  if (!normalized) return '请输入方案名称';
  if (normalized.length > 80) return '方案名称不能超过 80 个字符';
  return '';
};


export const validatePlanForPacking = ({
  cargoLines,
  containerSelection,
  customContainer,
}) => {
  const cargo = validateCargoRows(cargoLines);
  const container = validateContainerInput(containerSelection, customContainer);
  const ok = cargo.validLines.length > 0 && !cargo.tooManyBoxes && container.ok;
  return {
    ok,
    cargo,
    container,
    errors: cargo.errors,
  };
};


export const createDefaultPlanForm = () => ({
  name: DEFAULT_PLAN_NAME,
  containerSelection: DEFAULT_CONTAINER_ID,
  customContainer: createCustomContainerForm(),
  cargoLines: [createCargoRow({}, 0)],
});


export const containerFromPreset = (preset, overrides = {}) => ({
  presetId: preset.id,
  name: preset.name,
  shortName: preset.shortName,
  length: preset.length,
  width: preset.width,
  height: preset.height,
  isCustom: false,
  ...overrides,
});


export const boxVolumeM3 = (length, width, height) => (
  (Number(length) * Number(width) * Number(height)) / 1_000_000
);


export const containerVolumeM3 = (container) => (
  boxVolumeM3(container.length, container.width, container.height)
);


export const expandBoxes = (lines) => {
  const boxes = [];
  let order = 0;
  (Array.isArray(lines) ? lines : []).forEach((line, lineIndex) => {
    for (let index = 0; index < line.quantity; index += 1) {
      boxes.push({
        id: `${line.id}:${index + 1}`,
        lineId: line.id,
        lineIndex,
        pieceIndex: index + 1,
        order: order += 1,
        name: line.name,
        color: line.color,
        priority: line.priority,
        length: line.length,
        width: line.width,
        height: line.height,
        volume: boxVolumeM3(line.length, line.width, line.height),
      });
    }
  });
  return boxes;
};


export const calculatePackingStats = ({ container, boxes, placements }) => {
  const placedIds = new Set((placements || []).map((placement) => placement.boxId));
  const loadedBoxes = boxes.filter((box) => placedIds.has(box.id));
  const remainingBoxes = boxes.filter((box) => !placedIds.has(box.id));
  const loadedVolume = loadedBoxes.reduce((sum, box) => sum + box.volume, 0);
  const totalVolume = boxes.reduce((sum, box) => sum + box.volume, 0);
  const containerVolume = containerVolumeM3(container);
  const utilization = containerVolume > 0
    ? (loadedVolume / containerVolume) * 100
    : 0;
  const loadedCount = loadedBoxes.length;
  const totalCount = boxes.length;

  let status = PLAN_STATUS.FAILED;
  if (loadedCount > 0 && loadedCount === totalCount) status = PLAN_STATUS.COMPLETE;
  else if (loadedCount > 0) status = PLAN_STATUS.PARTIAL;

  const remainingMap = new Map();
  remainingBoxes.forEach((box) => {
    if (!remainingMap.has(box.lineId)) {
      remainingMap.set(box.lineId, {
        lineId: box.lineId,
        name: box.name,
        color: box.color,
        priority: box.priority,
        length: box.length,
        width: box.width,
        height: box.height,
        count: 0,
      });
    }
    remainingMap.get(box.lineId).count += 1;
  });

  const loadedByLine = new Map();
  loadedBoxes.forEach((box) => {
    loadedByLine.set(box.lineId, (loadedByLine.get(box.lineId) || 0) + 1);
  });

  return {
    status,
    loadedCount,
    totalCount,
    remainingCount: totalCount - loadedCount,
    containerVolume,
    loadedVolume,
    totalVolume,
    remainingVolume: Math.max(0, totalVolume - loadedVolume),
    utilization,
    remaining: Array.from(remainingMap.values()),
    loadedByLine: Object.fromEntries(loadedByLine.entries()),
  };
};


export const makePlanId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};


export const summarizePlanForList = (plan) => ({
  id: plan.id,
  name: plan.name,
  containerName: plan.container?.name || '未知柜型',
  status: plan.result?.stats?.status || PLAN_STATUS.FAILED,
  loadedCount: plan.result?.stats?.loadedCount || 0,
  totalCount: plan.result?.stats?.totalCount || 0,
  utilization: plan.result?.stats?.utilization || 0,
  archived: Boolean(plan.archived),
  updatedAt: plan.updatedAt,
  createdAt: plan.createdAt,
});


export const supportRuleText = `每个箱子底面至少 ${Math.round(SUPPORT_MIN_RATIO * 100)}% 有支撑`;


export const placementOrientationLabel = (placement) => (
  placement?.orientationLabel
  || ORIENTATION_LABELS[placement?.orientation]
  || (placement?.rotated ? ORIENTATION_LABELS.rotated : ORIENTATION_LABELS.normal)
);
