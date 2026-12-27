(function initPwa() {
  if (!('serviceWorker' in navigator)) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let waitingWorker = null;
  let updateRequested = false;
  const notice = document.querySelector('#update-notice');
  const refresh = document.querySelector('#update-refresh');

  function offerUpdate(worker) {
    waitingWorker = worker;
    notice.hidden = false;
  }

  navigator.serviceWorker.register('./service-worker.js').then((registration) => {
    if (registration.waiting) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (
          installing.state === 'installed' &&
          navigator.serviceWorker.controller
        ) {
          offerUpdate(installing);
        }
      });
    });
    registration.update();
  });

  refresh.addEventListener('click', () => {
    if (!waitingWorker || !hadController) return;
    updateRequested = true;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && updateRequested) window.location.reload();
  });
})();
