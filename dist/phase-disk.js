(() => {
  'use strict';

  // The lit edge is the right limb. The projected terminator has horizontal
  // radius |1 - 2f| and changes its sweep at half phase.
  function litPath(fraction) {
    const width = (1 - 2 * fraction) * 99;
    const limb = 'M100 1A99 99 0 0 1 100 199';
    if (Math.abs(width) < 0.000001) return limb + 'Z';
    return limb + 'A' + Math.abs(width) + ' 99 0 0 ' + (width < 0 ? 1 : 0) + ' 100 1Z';
  }

  window.PhaseDisk = Object.freeze({litPath});
})();
