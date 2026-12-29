import {
  Button,
  Modal,
  Table,
  Tabs,
} from 'antd';
import {
  FileExcelOutlined,
} from '@ant-design/icons';
import {
  PLAN_STATUS_LABELS,
} from '../constants.js';
import {
  boxVolumeM3,
  formatDecimal,
  placementOrientationLabel,
} from '../model.js';


function PackingListModal({
  open,
  onClose,
  planName,
  container,
  lines,
  result,
  stats,
  onExportExcel,
  exporting,
}) {
  if (!result) return null;

  const loadedByLine = stats.loadedByLine || {};
  const summaryRows = lines.map((line, index) => {
    const loaded = loadedByLine[line.id] || 0;
    return {
      key: line.id,
      index: index + 1,
      name: line.name,
      color: line.color,
      dims: `${formatDecimal(line.length, 2)} × ${formatDecimal(line.width, 2)} × ${formatDecimal(line.height, 2)}`,
      priority: line.priority,
      planned: line.quantity,
      loaded,
      remaining: line.quantity - loaded,
      volume: loaded * boxVolumeM3(line.length, line.width, line.height),
    };
  });

  const summaryColumns = [
    { title: '序号', dataIndex: 'index', width: 66 },
    {
      title: '货物名称',
      dataIndex: 'name',
      width: 180,
      render: (value, record) => (
        <span className="cl-list-name">
          <span className="cl-color-dot" style={{ background: record.color }} />
          {value}
        </span>
      ),
    },
    { title: '长 × 宽 × 高（cm）', dataIndex: 'dims', width: 190 },
    { title: '优先级', dataIndex: 'priority', width: 78 },
    { title: '计划件数', dataIndex: 'planned', width: 90 },
    { title: '已装件数', dataIndex: 'loaded', width: 90 },
    { title: '剩余件数', dataIndex: 'remaining', width: 90 },
    {
      title: '已装体积（m³）',
      dataIndex: 'volume',
      width: 130,
      render: (value) => formatDecimal(value, 2),
    },
  ];

  const detailColumns = [
    { title: '装入顺序', dataIndex: 'loadOrder', width: 86, fixed: 'left' },
    {
      title: '货物名称',
      dataIndex: 'name',
      width: 170,
      fixed: 'left',
      render: (value, record) => (
        <span className="cl-list-name">
          <span className="cl-color-dot" style={{ background: record.color }} />
          {value}
        </span>
      ),
    },
    {
      title: '原始长 × 宽 × 高（cm）',
      key: 'sourceDims',
      width: 200,
      render: (_, record) => (
        `${formatDecimal(record.sourceLength, 2)} × ${formatDecimal(record.sourceWidth, 2)} × ${formatDecimal(record.sourceHeight, 2)}`
      ),
    },
    {
      title: '摆放宽 × 深 × 高（cm）',
      key: 'placedDims',
      width: 200,
      render: (_, record) => (
        `${formatDecimal(record.width, 2)} × ${formatDecimal(record.depth, 2)} × ${formatDecimal(record.height, 2)}`
      ),
    },
    {
      title: '朝向',
      key: 'orientation',
      width: 76,
      render: (_, record) => placementOrientationLabel(record),
    },
    { title: '优先级', dataIndex: 'priority', width: 78 },
    {
      title: '左侧 X / 柜内端 Y / 底面 Z（cm）',
      key: 'position',
      width: 250,
      render: (_, record) => (
        `${formatDecimal(record.x, 2)} / ${formatDecimal(record.y, 2)} / ${formatDecimal(record.z, 2)}`
      ),
    },
  ];

  const partial = stats.status === 'partial';
  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={1040}
      title={`装柜单 · ${planName}`}
      destroyOnHidden
      footer={[
        <Button key="close" onClick={onClose}>关闭</Button>,
        <Button
          key="excel"
          type="primary"
          icon={<FileExcelOutlined />}
          loading={exporting}
          onClick={onExportExcel}
        >
          导出 Excel
        </Button>,
      ]}
    >
      <div className="cl-list-meta">
        <span>{container.name}</span>
        <span>
          {formatDecimal(container.length, 2)} × {formatDecimal(container.width, 2)} × {formatDecimal(container.height, 2)} cm
        </span>
        <strong className={`cl-list-status is-${stats.status}`}>
          {PLAN_STATUS_LABELS[stats.status]}
        </strong>
      </div>
      {partial && (
        <div className="cl-list-watermark">部分装柜 · 未全部装入（仅可导出，不能保存方案）</div>
      )}
      <Tabs
        items={[
          {
            key: 'summary',
            label: `装柜单（${lines.length} 类）`,
            children: (
              <Table
                rowKey="key"
                size="middle"
                columns={summaryColumns}
                dataSource={summaryRows}
                pagination={false}
                scroll={{ x: 850 }}
              />
            ),
          },
          {
            key: 'details',
            label: `逐件明细（${result.placements.length} 件）`,
            children: (
              <Table
                rowKey="boxId"
                size="middle"
                columns={detailColumns}
                dataSource={result.placements}
                pagination={{
                  pageSize: 12,
                  showSizeChanger: false,
                  showTotal: (total) => `共 ${total} 件`,
                }}
                scroll={{ x: 1200 }}
              />
            ),
          },
        ]}
      />
    </Modal>
  );
}


export default PackingListModal;
