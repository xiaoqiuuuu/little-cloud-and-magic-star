import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Segmented,
  Slider,
  Tooltip,
  Typography,
} from 'antd';
import {
  InboxOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  StepBackwardOutlined,
  StepForwardOutlined,
} from '@ant-design/icons';
import {
  PLAYBACK_SPEEDS,
  VIEW_PRESETS,
  VIEWER_VIEW,
} from '../constants.js';
import {
  formatDecimal,
  placementOrientationLabel,
} from '../model.js';
import PackingViewer from './PackingViewer.jsx';


function PackingStage({ container, placements }) {
  const total = placements?.length || 0;
  const [view, setView] = useState(VIEWER_VIEW.ISO);
  const [visibleCount, setVisibleCount] = useState(total);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setVisibleCount(total);
    setPlaying(false);
  }, [placements, total]);

  useEffect(() => {
    if (!playing) return undefined;
    const delay = Math.max(130, 680 / speed);
    const timer = window.setInterval(() => {
      setVisibleCount((count) => Math.min(total, count + 1));
    }, delay);
    return () => window.clearInterval(timer);
  }, [playing, speed, total]);

  useEffect(() => {
    if (playing && visibleCount >= total) setPlaying(false);
  }, [playing, visibleCount, total]);

  const current = visibleCount > 0 ? placements[visibleCount - 1] : null;
  const speedOptions = useMemo(
    () => PLAYBACK_SPEEDS.map((item) => ({ label: item.label, value: item.value })),
    [],
  );

  if (!placements?.length) {
    return (
      <div className="cl-stage-empty">
        <div className="cl-stage-empty__icon"><InboxOutlined /></div>
        <Typography.Title level={4}>还没有可展示的装柜结果</Typography.Title>
        <Typography.Text type="secondary">
          填好货物并点击「自动装柜」，这里会显示三维排布和逐件回放。
        </Typography.Text>
      </div>
    );
  }

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (visibleCount >= total) setVisibleCount(0);
    setPlaying(true);
  };

  const stepTo = (next) => {
    setPlaying(false);
    setVisibleCount(Math.max(0, Math.min(total, next)));
  };

  return (
    <div className="cl-stage">
      <div className="cl-viewer">
        <div className="cl-viewer-toolbar">
          <Segmented
            size="small"
            value={view}
            options={VIEW_PRESETS.map((item) => ({ label: item.label, value: item.id }))}
            onChange={setView}
          />
        </div>
        <PackingViewer
          container={container}
          placements={placements}
          visibleCount={visibleCount}
          view={view}
        />
        <div className="cl-viewer-hint">拖动旋转 · 滚轮缩放 · 右键平移</div>
        <div className="cl-viewer-current">
          {current ? (
            <>
              <strong>第 {current.loadOrder} 件</strong>
              <span>{current.name}</span>
              <span>{placementOrientationLabel(current)}</span>
              <span>摆放 {formatDecimal(current.width, 2)} × {formatDecimal(current.depth, 2)} × {formatDecimal(current.height, 2)} cm</span>
            </>
          ) : (
            <span>待装货物：{total} 件</span>
          )}
        </div>
      </div>
      <div className="cl-playback">
        <div className="cl-playback-buttons">
          <Tooltip title="上一件">
            <Button
              shape="circle"
              icon={<StepBackwardOutlined />}
              onClick={() => stepTo(visibleCount - 1)}
              disabled={visibleCount <= 0}
              aria-label="上一件"
            />
          </Tooltip>
          <Tooltip title={playing ? '暂停' : '播放'}>
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={togglePlay}
              aria-label={playing ? '暂停' : '播放'}
            />
          </Tooltip>
          <Tooltip title="下一件">
            <Button
              shape="circle"
              icon={<StepForwardOutlined />}
              onClick={() => stepTo(visibleCount + 1)}
              disabled={visibleCount >= total}
              aria-label="下一件"
            />
          </Tooltip>
        </div>
        <div className="cl-playback-slider">
          <Slider
            min={0}
            max={total}
            step={1}
            value={visibleCount}
            onChange={stepTo}
            tooltip={{ formatter: (value) => `${value} / ${total}` }}
          />
        </div>
        <span className="cl-playback-counter">{visibleCount} / {total}</span>
        <div className="cl-playback-speed">
          {speedOptions.map((item) => (
            <Button
              key={item.value}
              size="small"
              type={speed === item.value ? 'primary' : 'default'}
              onClick={() => setSpeed(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}


export default PackingStage;
