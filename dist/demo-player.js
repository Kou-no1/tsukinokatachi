(() => {
  'use strict';

  const openButton = document.getElementById('watch-demo');
  const dialog = document.getElementById('demo-dialog');
  const video = document.getElementById('demo-video');

  openButton.addEventListener('click', () => {
    dialog.showModal();
    video.play().catch(() => { /* Native controls also allow manual playback. */ });
  });
  dialog.addEventListener('close', () => {
    video.pause();
    if (video.readyState) video.currentTime = 0;
    openButton.focus({preventScroll: true});
  });
})();
