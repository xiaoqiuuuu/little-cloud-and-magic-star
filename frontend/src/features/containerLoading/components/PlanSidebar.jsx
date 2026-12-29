import { useMemo, useState } from 'react';
import {
  App,
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Spin,
} from 'antd';
import {
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  formatDateTime,
  formatDecimal,
} from '../model.js';


function PlanSidebar({
  plans,
  loading,
  currentPlanId,
  onNew,
  onOpen,
  onCopy,
  onRename,
  onToggleArchive,
  onDelete,
  disabled,
  loadError,
}) {
  const { modal } = App.useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('active');
  const [sortBy, setSortBy] = useState('updated');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const visiblePlans = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const list = plans.filter((plan) => {
      if (filter === 'active' && plan.archived) return false;
      if (filter === 'archived' && !plan.archived) return false;
      if (!keyword) return true;
      return (
        plan.name?.toLowerCase().includes(keyword)
        || plan.container?.name?.toLowerCase().includes(keyword)
      );
    });
    return list.sort((left, right) => {
      if (sortBy === 'name') {
        return String(left.name || '').localeCompare(String(right.name || ''), 'zh-CN');
      }
      return String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
    });
  }, [plans, query, filter, sortBy]);

  const confirmDelete = (plan) => {
    modal.confirm({
      title: '删除方案',
      content: `删除「${plan.name}」后无法恢复，确定继续吗？`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () => onDelete(plan),
    });
  };

  const startRename = (plan) => {
    setRenameTarget(plan);
    setRenameValue(plan.name);
  };

  const submitRename = async () => {
    const target = renameTarget;
    const nextName = renameValue.trim();
    setRenameTarget(null);
    if (target && nextName && nextName !== target.name) {
      await onRename(target, nextName);
    }
  };

  const buildMenuItems = (plan) => [
    { key: 'open', label: '打开' },
    { key: 'copy', label: '复制方案' },
    { key: 'rename', label: '重命名' },
    {
      key: 'archive',
      label: plan.archived ? '取消归档' : '归档',
    },
    { type: 'divider' },
    { key: 'delete', label: '删除', danger: true },
  ];

  const handleMenu = (plan, key) => {
    if (disabled) return;
    if (key === 'open') onOpen(plan);
    if (key === 'copy') onCopy(plan);
    if (key === 'rename') startRename(plan);
    if (key === 'archive') onToggleArchive(plan);
    if (key === 'delete') confirmDelete(plan);
  };

  return (
    <aside className="cl-card cl-plans-panel">
      <div className="cl-plans-head">
        <div>
          <h2>我的方案</h2>
          <span>{plans.length} 个本地方案</span>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={onNew}
          disabled={disabled}
        >
          新建
        </Button>
      </div>
      <Input
        allowClear
        prefix={<SearchOutlined />}
        placeholder="搜索方案或柜型"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        disabled={disabled}
      />
      <div className="cl-plans-filters">
        <Select
          size="small"
          value={filter}
          onChange={setFilter}
          disabled={disabled}
          options={[
            { value: 'active', label: '使用中' },
            { value: 'archived', label: '已归档' },
            { value: 'all', label: '全部' },
          ]}
        />
        <Select
          size="small"
          value={sortBy}
          onChange={setSortBy}
          disabled={disabled}
          options={[
            { value: 'updated', label: '最近修改' },
            { value: 'name', label: '名称排序' },
          ]}
        />
      </div>

      {loadError && <div className="cl-plan-load-error">{loadError}</div>}
      {loading ? (
        <div className="cl-plans-loading"><Spin /></div>
      ) : visiblePlans.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={query || filter !== 'active' ? '没有符合条件的方案' : '还没有保存的方案'}
        />
      ) : (
        <div className="cl-plan-list">
          {visiblePlans.map((plan) => (
            <div
              key={plan.id}
              className={`cl-plan-item ${currentPlanId === plan.id ? 'is-active' : ''}`}
            >
              <button
                type="button"
                className="cl-plan-item__open"
                onClick={() => !disabled && onOpen(plan)}
                disabled={disabled}
              >
                <span className={`cl-plan-dot is-${plan.result?.stats?.status || 'failed'}`} />
                <span className="cl-plan-item__copy">
                  <strong title={plan.name}>{plan.name}</strong>
                  <span>{plan.container?.name} · {plan.result?.stats?.loadedCount || 0} 件</span>
                  <span>
                    {formatDecimal(plan.result?.stats?.utilization || 0, 2)}% · {formatDateTime(plan.updatedAt)}
                  </span>
                </span>
                {plan.archived && <span className="cl-plan-archived-badge">已归档</span>}
              </button>
              <Dropdown
                trigger={['click']}
                disabled={disabled}
                menu={{
                  items: buildMenuItems(plan),
                  onClick: ({ key }) => handleMenu(plan, key),
                }}
              >
                <Button
                  type="text"
                  size="small"
                  icon={<MoreOutlined />}
                  className="cl-plan-item__more"
                  aria-label={`${plan.name} 的方案操作`}
                  disabled={disabled}
                />
              </Dropdown>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(renameTarget)}
        title="重命名方案"
        okText="保存名称"
        cancelText="取消"
        onOk={submitRename}
        onCancel={() => setRenameTarget(null)}
        okButtonProps={{ disabled: !renameValue.trim() }}
        destroyOnHidden
      >
        <Input
          autoFocus
          maxLength={80}
          value={renameValue}
          onChange={(event) => setRenameValue(event.target.value)}
          onPressEnter={submitRename}
          placeholder="请输入方案名称"
        />
      </Modal>
    </aside>
  );
}


export default PlanSidebar;
