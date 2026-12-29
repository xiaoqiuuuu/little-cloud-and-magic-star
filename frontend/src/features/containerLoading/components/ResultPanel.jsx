import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  InboxOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  PLAN_STATUS,
  PLAN_STATUS_LABELS,
} from '../constants.js';
import {
  formatDecimal,
  formatM3,
  supportRuleText,
} from '../model.js';


const STATUS_META = {
  [PLAN_STATUS.COMPLETE]: {
    icon: <CheckCircleOutlined />,
    message: '全部货物已装入，可以保存方案或导出文件。',
  },
  [PLAN_STATUS.PARTIAL]: {
    icon: <WarningOutlined />,
    message: '已尽可能装入更多货物；部分结果可以预览和导出，但不能保存方案。',
  },
  [PLAN_STATUS.FAILED]: {
    icon: <CloseCircleOutlined />,
    message: '没有装入任何货物，未保存方案。',
  },
};


function ResultPanel({ result }) {
  if (!result) {
    return (
      <aside className="cl-card cl-result-panel cl-result-empty">
        <div className="cl-result-empty__icon"><InboxOutlined /></div>
        <h3>等待装柜结果</h3>
        <p>填写货物的长、宽、高、件数和优先级，点击「自动装柜」后在这里查看利用率和剩余货物。</p>
        <ul>
          <li>单柜、长方体纸箱</li>
          <li>从柜内到柜门逐面堆叠，高优先级优先</li>
          <li>先正放，余货可侧放补位</li>
          <li>末端最多 5 列会按高/大件在下重排</li>
          <li>最后整柜向柜内压紧，空位只留柜门端</li>
          <li>{supportRuleText}</li>
        </ul>
      </aside>
    );
  }

  const { stats, container, unplaced } = result;
  const meta = STATUS_META[stats.status] || STATUS_META.failed;
  const oversizedCount = (unplaced || []).filter((item) => item.reason === 'oversized').length;
  const noPositionCount = (unplaced || []).length - oversizedCount;
  const showReasons = stats.status !== PLAN_STATUS.COMPLETE && (oversizedCount > 0 || noPositionCount > 0);

  return (
    <aside className={`cl-result-panel cl-card is-${stats.status}`}>
      <div className={`cl-result-status is-${stats.status}`}>
        <span>{meta.icon}</span>
        <strong>{PLAN_STATUS_LABELS[stats.status]}</strong>
      </div>
      <p className="cl-result-message">{meta.message}</p>

      <div className="cl-stat-grid">
        <div className="cl-stat">
          <span>已装件数</span>
          <strong>{stats.loadedCount}<small> / {stats.totalCount} 件</small></strong>
        </div>
        <div className="cl-stat">
          <span>占位体积</span>
          <strong>{formatDecimal(stats.loadedVolume, 2)}<small> m³</small></strong>
        </div>
        <div className="cl-stat">
          <span>空间利用率</span>
          <strong className="is-primary">{formatDecimal(stats.utilization, 2)}<small> %</small></strong>
        </div>
        <div className="cl-stat">
          <span>剩余件数</span>
          <strong className={stats.remainingCount > 0 ? 'is-warning' : ''}>
            {stats.remainingCount}<small> 件</small>
          </strong>
        </div>
      </div>

      {showReasons && (
        <div className="cl-result-reasons">
          {oversizedCount > 0 && <span>尺寸超过柜体：{oversizedCount} 件</span>}
          {noPositionCount > 0 && <span>未找到满足支撑规则的合法位置：{noPositionCount} 件</span>}
        </div>
      )}

      <div className="cl-result-container">
        <span>{container.name}</span>
        <strong>{formatM3(stats.containerVolume)}</strong>
        <small>
          {formatDecimal(container.length, 2)} × {formatDecimal(container.width, 2)} × {formatDecimal(container.height, 2)} cm
        </small>
      </div>

      {stats.remainingCount > 0 ? (
        <div className="cl-remaining">
          <div className="cl-remaining-head">
            <h4>剩余货物</h4>
            <span>{stats.remainingCount} 件</span>
          </div>
          <div className="cl-remaining-list">
            {stats.remaining.map((item) => (
              <div className="cl-remaining-item" key={item.lineId}>
                <span className="cl-color-dot" style={{ background: item.color }} />
                <div>
                  <strong>{item.name}</strong>
                  <span>
                    {formatDecimal(item.length, 2)} × {formatDecimal(item.width, 2)} × {formatDecimal(item.height, 2)} cm
                  </span>
                </div>
                <b>{item.count} 件</b>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="cl-no-remaining">无剩余货物，全部装入。</div>
      )}
    </aside>
  );
}


export default ResultPanel;
