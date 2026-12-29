import {
  STORAGE_DB_NAME,
  STORAGE_DB_VERSION,
  STORAGE_PLAN_STORE,
} from './constants.js';


let databasePromise = null;


const openDatabase = () => {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('当前浏览器不支持本地保存方案'));
  }
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(STORAGE_DB_NAME, STORAGE_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORAGE_PLAN_STORE)) {
        const store = database.createObjectStore(STORAGE_PLAN_STORE, { keyPath: 'id' });
        store.createIndex('ownerKey', 'ownerKey', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('打开本地方案库失败'));
    request.onblocked = () => reject(new Error('本地方案库被其他页面占用，请关闭其他标签页后重试'));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
};


const transactionDone = (transaction) => new Promise((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error || new Error('本地保存失败'));
  transaction.onabort = () => reject(transaction.error || new Error('本地保存被中断'));
});


const requestResult = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('本地读取失败'));
});


export const listPlans = async (ownerKey) => {
  const database = await openDatabase();
  const transaction = database.transaction(STORAGE_PLAN_STORE, 'readonly');
  const store = transaction.objectStore(STORAGE_PLAN_STORE);
  const index = store.index('ownerKey');
  return requestResult(index.getAll(ownerKey));
};


export const savePlan = async (plan) => {
  const database = await openDatabase();
  const transaction = database.transaction(STORAGE_PLAN_STORE, 'readwrite');
  transaction.objectStore(STORAGE_PLAN_STORE).put(plan);
  await transactionDone(transaction);
  return plan;
};


export const deletePlan = async (planId) => {
  const database = await openDatabase();
  const transaction = database.transaction(STORAGE_PLAN_STORE, 'readwrite');
  transaction.objectStore(STORAGE_PLAN_STORE).delete(planId);
  await transactionDone(transaction);
};


export const closePlanStorage = () => {
  databasePromise = null;
};

