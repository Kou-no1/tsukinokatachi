(() => {
  'use strict';

  const scriptUrl = document.currentScript?.src || document.baseURI;

  function display(state) {
    const status = document.querySelector('[data-offline-status]');
    if (!status) return;
    const messages = {
      pending: 'オフラインの準備中',
      ready: 'オフラインで使えます',
      error: window.self === window.top ? 'この端末ではオフラインの準備ができません' :
        'この画面ではオフラインの準備ができません。教材を直接開いてください。'
    };
    status.dataset.state = state;
    status.textContent = messages[state];
  }

  function checkSavedFiles(worker) {
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = ready => {
        clearTimeout(timeout);
        channel.port1.close();
        resolve(ready);
      };
      const timeout = setTimeout(() => finish(false), 8000);
      channel.port1.onmessage = event => finish(event.data?.ready === true);
      worker.postMessage({type: 'moon-offline-check'}, [channel.port2]);
    });
  }

  async function start() {
    display('pending');
    try {
      const workerUrl = new URL('sw.js', scriptUrl);
      const directory = new URL('./', workerUrl);
      const entry = new URL('index.html', directory);
      const current = new URL(location.href);
      current.search = '';
      current.hash = '';
      const canReopenPage = current.href === directory.href || current.href === entry.href;
      if (!window.isSecureContext || !/^https?:$/.test(workerUrl.protocol) ||
          !('serviceWorker' in navigator) || !canReopenPage) {
        display('error');
        return;
      }
      const service = navigator.serviceWorker;
      const registration = await service.register(workerUrl.href, {updateViaCache: 'none'});
      const checkActive = async () => {
        const worker = registration.active;
        if (worker?.state === 'activated') {
          display(await checkSavedFiles(worker) ? 'ready' : 'error');
        }
      };
      function observe(worker) {
        if (!worker) return;
        const report = () => {
          if (worker.state === 'activated') checkActive().catch(() => display('error'));
          if (worker.state === 'redundant' && !registration.active) display('error');
        };
        worker.addEventListener('statechange', report);
        report();
      }
      registration.addEventListener('updatefound', () => observe(registration.installing));
      observe(registration.active);
      observe(registration.installing || registration.waiting);
      if (!registration.active && !registration.installing && !registration.waiting) display('error');
    } catch {
      display('error');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
