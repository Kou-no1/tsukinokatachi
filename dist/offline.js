(() => {
  'use strict';

  const scriptUrl = document.currentScript?.src || document.baseURI;
  const entries = ['index.html', 'venus.html'];
  const offlineFiles = [...entries, 'assets/how-to.mp4', 'assets/venus-how-to.mp4'];

  function display(state) {
    const status = document.querySelector('[data-offline-status]');
    if (!status) return;
    const messages = {
      pending: 'オフラインの準備中',
      update: '教材を開いているタブをすべて閉じて、通信できる場所でもう一度開いてください',
      ready: 'オフラインで使えます',
      error: window.self === window.top ? 'この端末ではオフラインの準備ができません' :
        'この画面ではオフラインの準備ができません。教材を直接開いてください。'
    };
    status.dataset.state = state === 'update' ? 'pending' : state;
    status.textContent = messages[state];
  }

  function checkSavedFiles(worker) {
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = state => {
        clearTimeout(timeout);
        channel.port1.close();
        resolve(state);
      };
      const timeout = setTimeout(() => finish('error'), 8000);
      channel.port1.onmessage = ({data}) => {
        if (data?.ready !== true) return finish('error');
        // Earlier releases could save both pages without saving the Venus video.
        const saved = data.files;
        const complete = Array.isArray(saved) && offlineFiles.every(name => saved.includes(name));
        finish(complete ? 'ready' : 'update');
      };
      worker.postMessage({type: 'moon-offline-check'}, [channel.port2]);
    });
  }

  async function start() {
    display('pending');
    try {
      const workerUrl = new URL('sw.js', scriptUrl);
      const directory = new URL('./', workerUrl);
      const current = new URL(location.href);
      current.search = '';
      current.hash = '';
      const canReopenPage = current.href === directory.href ||
        entries.some(name => current.href === new URL(name, directory).href);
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
          const state = await checkSavedFiles(worker);
          if (worker === registration.active) display(state);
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
