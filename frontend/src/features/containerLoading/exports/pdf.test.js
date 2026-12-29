import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfFileName } from './pdf.js';


test('pdf file names include the plan and a partial-load marker', () => {
  const exportedAt = new Date(2026, 11, 29, 12, 34);
  assert.equal(
    buildPdfFileName('测试方案', 'complete', exportedAt),
    '装柜方案_测试方案_20261229_1234.pdf',
  );
  assert.equal(
    buildPdfFileName('测试/方案', 'partial', exportedAt),
    '装柜方案_测试_方案_部分装柜_20261229_1234.pdf',
  );
});
