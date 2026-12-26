'use strict';
// runs killers.update off the main thread; downloads go through main (net.fetch)
const { parentPort, workerData } = require('worker_threads');
const killers = require('./killers.js');

const pending = new Map();
let seq = 0;
parentPort.on('message', (m) => {
  if (!m || m.type !== 'fetched') return;
  const p = pending.get(m.id);
  if (!p) return;
  pending.delete(m.id);
  if (m.error) p.reject(new Error(m.error));
  else p.resolve({ status: m.status, retryAfter: m.retryAfter, ok: m.status >= 200 && m.status < 300, arrayBuffer: async () => m.body });
});
function viaMain(url, init) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    parentPort.postMessage({ type: 'fetch', id, url, headers: (init && init.headers) || {} });
  });
}

killers.update(Object.assign({}, workerData, { requireComplete: true, fetch: workerData.viaMain ? viaMain : undefined }),
  (p) => parentPort.postMessage({ type: 'progress', done: p.done, total: p.total }))
  .then((result) => parentPort.postMessage({ type: 'done', result }))
  .catch((e) => parentPort.postMessage({ type: 'error', message: String((e && e.message) || e) }));
