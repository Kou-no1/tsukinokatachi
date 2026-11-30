(() => {
  'use strict';

  const quarterNames = ['新月のころ', '上弦のころ', '満月のころ', '下弦のころ'];

  function phaseAt(instant) {
    const angle = Astronomy.MoonPhase(instant);
    const fraction = Astronomy.Illumination(Astronomy.Body.Moon, instant).phase_fraction;
    if (!Number.isFinite(angle) || !Number.isFinite(fraction)) {
      throw new RangeError('端末の日付を確認してください');
    }
    // Nearest quarter can be 4 at the end of the cycle, where it means new moon.
    const quarter = Math.round(angle / 90);
    let title = angle < 180 ? '満ちていく月' : '欠けていく月';
    if (Math.abs(angle - quarter * 90) <= 3) title = quarterNames[quarter % 4];
    return {angle, fraction, title};
  }

  function calculate(now = new Date()) {
    const date = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    if (!Number.isFinite(date.getTime())) throw new RangeError('端末の日付を確認してください');
    const dateLabel = date.getUTCFullYear() + '年' + (date.getUTCMonth() + 1) + '月' +
      date.getUTCDate() + '日 20時（日本時間）';
    // The Japan calendar date above, at 20:00 JST, is 11:00 UTC on that same date.
    date.setUTCHours(11, 0, 0, 0);
    return {...phaseAt(date), dateLabel};
  }

  window.MoonTonight = {calculate, phaseAt};
})();
