let requestSequence = 0;


export const isPackingCancelled = (error) => error?.name === 'PackingCancelledError';


export const createPackingTask = ({ container, boxes, onProgress }) => {
  const worker = new Worker(
    new URL('./packing/worker.js', import.meta.url),
    { type: 'module' },
  );
  const requestId = `pack-${Date.now().toString(36)}-${requestSequence += 1}`;
  let settled = false;
  let rejectPromise = null;

  const promise = new Promise((resolve, reject) => {
    rejectPromise = reject;
    worker.onmessage = (event) => {
      const message = event.data || {};
      if (message.requestId !== requestId) return;
      if (message.type === 'progress') {
        onProgress?.(message.progress);
        return;
      }
      if (settled) return;
      settled = true;
      worker.terminate();
      if (message.type === 'result') resolve(message.result);
      else reject(new Error(message.message || '自动装柜计算失败'));
    };
    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(event?.message || '自动装柜计算线程发生异常'));
    };
  });

  worker.postMessage({
    type: 'pack',
    requestId,
    container,
    boxes,
  });

  return {
    requestId,
    promise,
    cancel: () => {
      if (settled) return;
      settled = true;
      worker.terminate();
      const error = new Error('已取消计算');
      error.name = 'PackingCancelledError';
      rejectPromise?.(error);
    },
  };
};
