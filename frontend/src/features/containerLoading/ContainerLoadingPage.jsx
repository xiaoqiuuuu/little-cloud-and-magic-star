import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  App,
  Button,
  Input,
  Select,
} from 'antd';
import {
  CloseCircleOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  InboxOutlined,
  LoadingOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import {
  CONTAINER_PRESETS,
  CUSTOM_CONTAINER_ID,
  DEFAULT_PLAN_NAME,
  PLAN_STATUS,
} from './constants.js';
import {
  calculatePackingStats,
  cargoLineToForm,
  createCustomContainerForm,
  createDefaultPlanForm,
  expandBoxes,
  findContainerPreset,
  formatDecimal,
  makePlanId,
  normalizeText,
  validatePlanForPacking,
  validatePlanName,
} from './model.js';
import {
  deletePlan,
  listPlans,
  savePlan,
} from './storage.js';
import {
  createPackingTask,
  isPackingCancelled,
} from './packingClient.js';
import PlanSidebar from './components/PlanSidebar.jsx';
import CargoEditor from './components/CargoEditor.jsx';
import ResultPanel from './components/ResultPanel.jsx';
import PackingStage from './components/PackingStage.jsx';
import PackingListModal from './components/PackingListModal.jsx';
import { exportPackingExcel } from './exports/excel.js';
import { exportPackingPdf } from './exports/pdf.js';
import './ContainerLoadingPage.css';
import './ContainerLoadingResults.css';


const cloneValue = (value) => (
  typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value))
);


const copyName = (name) => {
  const base = Array.from(String(name || DEFAULT_PLAN_NAME)).slice(0, 76).join('');
  return `${base}（副本）`;
};


function ContainerLoadingPage() {
  const { currentUser } = useOutletContext() || {};
  const { message } = App.useApp();
  const showSuccess = useCallback((content) => message.success(content), [message]);
  const showError = useCallback((content) => message.error(content), [message]);
  const showWarning = useCallback((content) => message.warning(content), [message]);
  const showInfo = useCallback((content) => message.info(content), [message]);
  const ownerKey = useMemo(() => {
    if (currentUser?.id != null) return `user:${currentUser.id}`;
    if (currentUser?.username) return `user:${currentUser.username}`;
    return 'user:unknown';
  }, [currentUser]);

  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const [form, setForm] = useState(createDefaultPlanForm);
  const [planId, setPlanId] = useState(null);
  const [createdAt, setCreatedAt] = useState(null);
  const [result, setResult] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [packing, setPacking] = useState({ running: false, progress: null });
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [scrollRequest, setScrollRequest] = useState(0);
  const taskRef = useRef(null);
  const resultsRef = useRef(null);

  const validation = useMemo(() => validatePlanForPacking(form), [form]);
  const containerErrors = validation.container.ok ? {} : validation.container.errors;
  const selectedPreset = findContainerPreset(form.containerSelection);
  const isCustomContainer = form.containerSelection === CUSTOM_CONTAINER_ID;

  useEffect(() => {
    let active = true;
    setPlansLoading(true);
    setPlansError('');
    listPlans(ownerKey)
      .then((storedPlans) => {
        if (active) setPlans(Array.isArray(storedPlans) ? storedPlans : []);
      })
      .catch((error) => {
        if (!active) return;
        setPlansError(error?.message || '读取本地方案失败');
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ownerKey]);

  useEffect(() => () => {
    taskRef.current?.cancel();
  }, []);

  useEffect(() => {
    if (scrollRequest === 0) return;
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [scrollRequest]);

  const invalidateResult = () => {
    setResult(null);
    setListModalOpen(false);
  };

  const setCargoLines = (cargoLines) => {
    if (packing.running) return;
    setForm((previous) => ({ ...previous, cargoLines }));
    invalidateResult();
    setDirty(true);
  };

  const handleNameChange = (event) => {
    if (packing.running) return;
    setForm((previous) => ({ ...previous, name: event.target.value }));
    setDirty(true);
  };

  const handleContainerChange = (value) => {
    if (packing.running) return;
    setForm((previous) => ({ ...previous, containerSelection: value }));
    invalidateResult();
    setDirty(true);
  };

  const handleCustomContainerChange = (field, value) => {
    if (packing.running) return;
    setForm((previous) => ({
      ...previous,
      customContainer: { ...previous.customContainer, [field]: value },
    }));
    invalidateResult();
    setDirty(true);
  };

  const cancelCurrentTask = useCallback((notify = false) => {
    const task = taskRef.current;
    if (!task) return;
    taskRef.current = null;
    task.cancel();
    setPacking({ running: false, progress: null });
    if (notify) showInfo('已取消计算');
  }, []);

  const handleStartNew = () => {
    if (packing.running) return;
    if (dirty && !window.confirm('当前方案有未保存修改，确定放弃并新建方案吗？')) return;
    setForm(createDefaultPlanForm());
    setPlanId(null);
    setCreatedAt(null);
    invalidateResult();
    setDirty(false);
  };

  const handleOpenPlan = (plan) => {
    if (packing.running) return;
    if (dirty && plan.id !== planId && !window.confirm('当前方案有未保存修改，确定放弃并打开其他方案吗？')) {
      return;
    }
    if (dirty && plan.id === planId && !window.confirm('重新打开会丢弃当前未保存修改，确定继续吗？')) {
      return;
    }
    const planContainer = plan.container || {};
    setForm({
      name: plan.name || DEFAULT_PLAN_NAME,
      containerSelection: planContainer.isCustom ? CUSTOM_CONTAINER_ID : planContainer.presetId,
      customContainer: planContainer.isCustom
        ? createCustomContainerForm({
          name: planContainer.name,
          length: planContainer.length,
          width: planContainer.width,
          height: planContainer.height,
        })
        : createCustomContainerForm(),
      cargoLines: (plan.cargoLines || []).map((line, index) => cargoLineToForm(line, index)),
    });
    setPlanId(plan.id);
    setCreatedAt(plan.createdAt);
    setResult(plan.result || null);
    setDirty(false);
    setListModalOpen(false);
    setPacking({ running: false, progress: null });
  };

  const handleCopyPlan = async (plan) => {
    if (packing.running) return;
    try {
      const now = new Date().toISOString();
      const copied = {
        ...cloneValue(plan),
        id: makePlanId(),
        ownerKey,
        name: copyName(plan.name),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      await savePlan(copied);
      setPlans((previous) => [copied, ...previous]);
      showSuccess('方案已复制');
    } catch (error) {
      showError(error?.message || '复制方案失败');
    }
  };

  const handleRenamePlan = async (plan, nextName) => {
    if (packing.running) return;
    const nameError = validatePlanName(nextName);
    if (nameError) {
      showWarning(nameError);
      return;
    }
    try {
      const updated = {
        ...plan,
        name: normalizeText(nextName),
        updatedAt: new Date().toISOString(),
      };
      await savePlan(updated);
      setPlans((previous) => previous.map((item) => (item.id === plan.id ? updated : item)));
      if (plan.id === planId) {
        setForm((previous) => ({ ...previous, name: updated.name }));
      }
      showSuccess('方案已重命名');
    } catch (error) {
      showError(error?.message || '重命名方案失败');
    }
  };

  const handleToggleArchive = async (plan) => {
    if (packing.running) return;
    try {
      const updated = {
        ...plan,
        archived: !plan.archived,
        updatedAt: new Date().toISOString(),
      };
      await savePlan(updated);
      setPlans((previous) => previous.map((item) => (item.id === plan.id ? updated : item)));
      showSuccess(updated.archived ? '方案已归档' : '方案已取消归档');
    } catch (error) {
      showError(error?.message || '更新归档状态失败');
    }
  };

  const handleDeletePlan = async (plan) => {
    if (packing.running) return;
    try {
      await deletePlan(plan.id);
      setPlans((previous) => previous.filter((item) => item.id !== plan.id));
      if (plan.id === planId) {
        setForm(createDefaultPlanForm());
        setPlanId(null);
        setCreatedAt(null);
        invalidateResult();
        setDirty(false);
      }
      showSuccess('方案已删除');
    } catch (error) {
      showError(error?.message || '删除方案失败');
      throw error;
    }
  };

  const handlePack = async () => {
    if (packing.running) return;
    if (!validation.ok) {
      showWarning(validation.errors[0] || '请先修正柜型或货物信息');
      return;
    }
    if (validation.cargo.invalidRows.length > 0) {
      showWarning(`有 ${validation.cargo.invalidRows.length} 行货物无效，已忽略这些行`);
    }
    cancelCurrentTask(false);
    const boxes = expandBoxes(validation.cargo.validLines);
    setResult(null);
    setListModalOpen(false);
    setPacking({ running: true, progress: null });
    const task = createPackingTask({
      container: validation.container.value,
      boxes,
      onProgress: (progress) => {
        if (taskRef.current === task) {
          setPacking({ running: true, progress });
        }
      },
    });
    taskRef.current = task;
    try {
      const packed = await task.promise;
      if (taskRef.current !== task) return;
      const stats = calculatePackingStats({
        container: validation.container.value,
        boxes,
        placements: packed.placements,
      });
      const finalResult = {
        ...packed,
        container: validation.container.value,
        lines: validation.cargo.validLines,
        stats,
        calculatedAt: new Date().toISOString(),
      };
      setResult(finalResult);
      setDirty(true);
      setPacking({ running: false, progress: null });
      setScrollRequest((value) => value + 1);
      if (stats.status === PLAN_STATUS.COMPLETE) {
        showSuccess(`已全部装入，共 ${stats.loadedCount} 件`);
      } else if (stats.status === PLAN_STATUS.PARTIAL) {
        showWarning(`部分装入：已装 ${stats.loadedCount} 件，还剩 ${stats.remainingCount} 件`);
      } else {
        showError('装不下：未找到符合尺寸和支撑规则的摆放位置');
      }
    } catch (error) {
      if (isPackingCancelled(error)) return;
      if (taskRef.current !== task) return;
      setPacking({ running: false, progress: null });
      showError(error?.message || '自动装柜失败');
    } finally {
      if (taskRef.current === task) taskRef.current = null;
    }
  };

  const handleCancelPacking = () => {
    cancelCurrentTask(true);
  };

  const handleSave = async () => {
    if (packing.running || saving) return;
    const nameError = validatePlanName(form.name);
    if (nameError) {
      showWarning(nameError);
      return;
    }
    const freshValidation = validatePlanForPacking(form);
    if (!freshValidation.ok) {
      showWarning(freshValidation.errors[0] || '请先修正柜型或货物信息');
      return;
    }
    if (!result || result.stats?.status !== PLAN_STATUS.COMPLETE) {
      showWarning('只有全部装入成功后才能保存方案');
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const existing = plans.find((plan) => plan.id === planId);
      const nextPlan = {
        id: existing?.id || planId || makePlanId(),
        ownerKey,
        name: normalizeText(form.name),
        container: freshValidation.container.value,
        cargoLines: freshValidation.cargo.validLines,
        result,
        archived: Boolean(existing?.archived),
        createdAt: existing?.createdAt || createdAt || now,
        updatedAt: now,
      };
      await savePlan(nextPlan);
      setPlans((previous) => {
        const exists = previous.some((plan) => plan.id === nextPlan.id);
        return exists
          ? previous.map((plan) => (plan.id === nextPlan.id ? nextPlan : plan))
          : [nextPlan, ...previous];
      });
      setPlanId(nextPlan.id);
      setCreatedAt(nextPlan.createdAt);
      setDirty(false);
      showSuccess('方案已保存到本机');
    } catch (error) {
      showError(error?.message || '保存方案失败');
    } finally {
      setSaving(false);
    }
  };

  const exportPayload = () => ({
    planName: normalizeText(form.name) || DEFAULT_PLAN_NAME,
    container: result?.container || validation.container.value,
    lines: result?.lines || validation.cargo.validLines,
    result,
    stats: result?.stats,
  });

  const handleExportExcel = async () => {
    if (!result?.placements?.length || exportingExcel) return;
    setExportingExcel(true);
    try {
      const payload = exportPayload();
      const fileName = exportPackingExcel({
        ...payload,
        exportedAt: new Date(),
      });
      showSuccess(`Excel 已导出：${fileName}`);
    } catch (error) {
      showError(error?.message || '导出 Excel 失败');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (!result?.placements?.length || exportingPdf) return;
    setExportingPdf(true);
    try {
      const fileName = await exportPackingPdf({
        ...exportPayload(),
        exportedAt: new Date(),
      });
      showSuccess(`PDF 已导出：${fileName}`);
    } catch (error) {
      showError(error?.message || '导出 PDF 失败');
    } finally {
      setExportingPdf(false);
    }
  };

  const hasPdfResult = Boolean(result?.placements?.length);
  const canSave = result?.stats?.status === PLAN_STATUS.COMPLETE && !packing.running && !saving;
  const progressText = packing.progress
    ? `正在计算方案 ${packing.progress.strategy}/${packing.progress.strategies} · ${packing.progress.processed}/${packing.progress.total} 件`
    : '正在准备排柜计算...';
  const disabledReason = !validation.ok
    ? validation.errors[0] || '请先完善柜体和货物信息'
    : '';

  return (
    <div className="cl-page">
      <div className="cl-toolbar">
        <div className="cl-toolbar__title">
          <div className="cl-toolbar__heading">
            <h1>装柜规划</h1>
            {dirty && <span className="cl-unsaved-pill">有未保存修改</span>}
          </div>
          <p>单柜 · 长方体纸箱 · 从柜内到柜门逐面堆叠 · 高优先级优先 · 余货可侧放 · 本地保存</p>
          {packing.running && (
            <div className="cl-toolbar__progress">
              <LoadingOutlined spin />
              {progressText}
            </div>
          )}
        </div>
        <div className="cl-toolbar__actions">
          <Button
            type="primary"
            icon={<InboxOutlined />}
            loading={packing.running}
            disabled={packing.running || !validation.ok}
            title={disabledReason}
            onClick={handlePack}
          >
            自动装柜
          </Button>
          {packing.running && (
            <Button
              danger
              icon={<CloseCircleOutlined />}
              onClick={handleCancelPacking}
            >
              取消计算
            </Button>
          )}
          <Button
            icon={<FileTextOutlined />}
            disabled={!hasPdfResult}
            title={!hasPdfResult ? '完成装柜计算后可查看装柜单' : undefined}
            onClick={() => setListModalOpen(true)}
          >
            装柜单
          </Button>
          <Button
            icon={<FilePdfOutlined />}
            loading={exportingPdf}
            disabled={!hasPdfResult || packing.running}
            title={!hasPdfResult ? '完成装柜计算后可导出 PDF' : undefined}
            onClick={handleExportPdf}
          >
            导出 PDF
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            disabled={!canSave}
            title={canSave ? undefined : '只有全部装入成功后才能保存方案'}
            onClick={handleSave}
          >
            保存方案
          </Button>
        </div>
      </div>

      <div className="cl-workspace">
        <PlanSidebar
          plans={plans}
          loading={plansLoading}
          currentPlanId={planId}
          onNew={handleStartNew}
          onOpen={handleOpenPlan}
          onCopy={handleCopyPlan}
          onRename={handleRenamePlan}
          onToggleArchive={handleToggleArchive}
          onDelete={handleDeletePlan}
          disabled={packing.running || saving}
          loadError={plansError}
        />

        <div className="cl-editor">
          <section className="cl-card cl-plan-card">
            <div className="cl-plan-fields">
              <div className="cl-field cl-field-name">
                <label htmlFor="cl-plan-name">方案名称</label>
                <Input
                  id="cl-plan-name"
                  value={form.name}
                  maxLength={80}
                  disabled={packing.running}
                  placeholder="请输入方案名称"
                  onChange={handleNameChange}
                />
              </div>
              <div className="cl-field">
                <label htmlFor="cl-container-select">柜型</label>
                <Select
                  id="cl-container-select"
                  value={form.containerSelection}
                  disabled={packing.running}
                  options={[
                    ...CONTAINER_PRESETS.map((preset) => ({
                      value: preset.id,
                      label: preset.name,
                    })),
                    { value: CUSTOM_CONTAINER_ID, label: '自定义柜型' },
                  ]}
                  onChange={handleContainerChange}
                />
              </div>
              {!isCustomContainer && selectedPreset && (
                <div className="cl-field cl-container-readout">
                  <span>内尺寸（cm）</span>
                  <strong>
                    {formatDecimal(selectedPreset.length, 2)} × {formatDecimal(selectedPreset.width, 2)} × {formatDecimal(selectedPreset.height, 2)}
                  </strong>
                  <small>
                    内容积 {formatDecimal((selectedPreset.length * selectedPreset.width * selectedPreset.height) / 1_000_000, 2)} m³
                  </small>
                </div>
              )}
              {isCustomContainer && (
                <div className="cl-custom-fields">
                  <CustomField
                    label="柜型名称"
                    value={form.customContainer.name}
                    error={containerErrors.name}
                    disabled={packing.running}
                    onChange={(value) => handleCustomContainerChange('name', value)}
                    wide
                  />
                  <CustomField
                    label="长（cm）"
                    value={form.customContainer.length}
                    error={containerErrors.length}
                    disabled={packing.running}
                    onChange={(value) => handleCustomContainerChange('length', value)}
                    inputMode="decimal"
                  />
                  <CustomField
                    label="宽（cm）"
                    value={form.customContainer.width}
                    error={containerErrors.width}
                    disabled={packing.running}
                    onChange={(value) => handleCustomContainerChange('width', value)}
                    inputMode="decimal"
                  />
                  <CustomField
                    label="高（cm）"
                    value={form.customContainer.height}
                    error={containerErrors.height}
                    disabled={packing.running}
                    onChange={(value) => handleCustomContainerChange('height', value)}
                    inputMode="decimal"
                  />
                </div>
              )}
            </div>
            {containerErrors.container && <div className="cl-field-error">{containerErrors.container}</div>}
            {isCustomContainer && (
              <div className="cl-plan-hint">自定义柜型只保存长宽高，不包含重量、柜门尺寸等其他参数。</div>
            )}
          </section>

          <CargoEditor
            lines={form.cargoLines}
            onChange={setCargoLines}
            disabled={packing.running}
            validation={validation.cargo}
          />

          <div className="cl-results-grid" ref={resultsRef}>
            <section className="cl-card cl-viewer-card">
              <PackingStage
                key={result?.calculatedAt || result?.engineVersion || 'empty'}
                container={result?.container || validation.container.value || null}
                placements={result?.placements || []}
              />
            </section>
            <ResultPanel result={result} />
          </div>
        </div>
      </div>

      <PackingListModal
        open={listModalOpen}
        onClose={() => setListModalOpen(false)}
        planName={normalizeText(form.name) || DEFAULT_PLAN_NAME}
        container={result?.container || validation.container.value}
        lines={result?.lines || validation.cargo.validLines}
        result={result}
        stats={result?.stats}
        onExportExcel={handleExportExcel}
        exporting={exportingExcel}
      />
    </div>
  );
}


function CustomField({
  label,
  value,
  error,
  disabled,
  onChange,
  inputMode,
  wide,
}) {
  return (
    <div className={`cl-field ${wide ? 'cl-field-custom-name' : ''}`}>
      <span className="cl-field-label">{label}</span>
      <Input
        value={value}
        aria-label={label}
        disabled={disabled}
        maxLength={wide ? 80 : 16}
        inputMode={inputMode}
        status={error ? 'error' : undefined}
        placeholder={wide ? '自定义柜型' : '0.00'}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <span className="cl-field-error">{error}</span>}
    </div>
  );
}


export default ContainerLoadingPage;
