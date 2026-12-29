export const FEATURE_VERSION = '1.0.0';

export const MAX_BOXES = 1000;
export const MIN_DIMENSION_CM = 1;
export const MAX_CARGO_DIMENSION_CM = 1000;
export const MAX_CONTAINER_DIMENSION_CM = 5000;
export const MAX_DECIMALS = 2;
export const DEFAULT_PRIORITY = 10;
export const MIN_PRIORITY = 1;
export const MAX_PRIORITY = 10;
export const SUPPORT_MIN_RATIO = 0.9;

export const ORIENTATION_LABELS = Object.freeze({
  normal: '正放',
  rotated: '横转',
  side: '侧放',
  'side-rotated': '侧转',
});

export const CUSTOM_CONTAINER_ID = 'custom';
export const DEFAULT_CONTAINER_ID = '40HQ';
export const DEFAULT_PLAN_NAME = '未命名方案';

export const CONTAINER_PRESETS = Object.freeze([
  Object.freeze({
    id: '20GP',
    name: '20GP 标准柜',
    shortName: '20GP',
    length: 589.8,
    width: 235,
    height: 239.3,
  }),
  Object.freeze({
    id: '40GP',
    name: '40GP 标准柜',
    shortName: '40GP',
    length: 1203.2,
    width: 235,
    height: 239.3,
  }),
  Object.freeze({
    id: '40HQ',
    name: '40HQ 高柜',
    shortName: '40HQ',
    length: 1203.2,
    width: 235,
    height: 270,
  }),
  Object.freeze({
    id: '45HQ',
    name: '45HQ 高柜',
    shortName: '45HQ',
    length: 1355.6,
    width: 235,
    height: 270,
  }),
  Object.freeze({
    id: '20HQ',
    name: '20HQ 高柜',
    shortName: '20HQ',
    length: 589.8,
    width: 235,
    height: 269.8,
  }),
]);

export const CARGO_COLORS = Object.freeze([
  '#4e8fcc',
  '#e28743',
  '#5ba66d',
  '#d4636d',
  '#9b7ede',
  '#d9a441',
  '#4db4b0',
  '#c66a9a',
  '#7a8fe8',
  '#a8a34e',
  '#b76e4a',
  '#6e9bb5',
]);

export const VIEW_PRESETS = Object.freeze([
  Object.freeze({ id: 'iso', label: '立体' }),
  Object.freeze({ id: 'top', label: '俯视' }),
  Object.freeze({ id: 'side', label: '侧视' }),
  Object.freeze({ id: 'door', label: '柜门' }),
]);

export const PLAYBACK_SPEEDS = Object.freeze([
  Object.freeze({ value: 1, label: '1×' }),
  Object.freeze({ value: 2, label: '2×' }),
  Object.freeze({ value: 4, label: '4×' }),
]);

export const PLAN_STATUS = Object.freeze({
  COMPLETE: 'complete',
  PARTIAL: 'partial',
  FAILED: 'failed',
});

export const PLAN_STATUS_LABELS = Object.freeze({
  complete: '已全部装入',
  partial: '部分装柜（未全部装入）',
  failed: '装不下',
});

export const PARTIAL_WATERMARK = '部分装柜 · 未全部装入';

export const VIEWER_VIEW = Object.freeze({
  ISO: 'iso',
  TOP: 'top',
  SIDE: 'side',
  DOOR: 'door',
});

export const STORAGE_DB_NAME = 'feiyin_container_loading';
export const STORAGE_DB_VERSION = 1;
export const STORAGE_PLAN_STORE = 'plans';
