import { packContainer } from './engine.js';


self.onmessage = (event) => {
  const { type, requestId } = event.data || {};
  if (type !== 'pack') return;
  try {
    const result = packContainer({
      container: event.data.container,
      boxes: event.data.boxes,
      onProgress: (progress) => {
        self.postMessage({ type: 'progress', requestId, progress });
      },
    });
    self.postMessage({ type: 'result', requestId, result });
  } catch (error) {
    self.postMessage({
      type: 'error',
      requestId,
      message: error?.message || '自动装柜计算失败',
    });
  }
};

