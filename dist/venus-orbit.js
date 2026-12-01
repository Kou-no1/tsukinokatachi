(() => {
  'use strict';

  const center = {x: 176, y: 134};
  const earthRadius = 108;
  const venusRadius = window.VenusGeometry.orbitRadiusAU * earthRadius;
  const earthX = center.x + earthRadius;
  const radians = Math.PI / 180;
  let sequence = 0;

  function wrap(degrees) {
    return (degrees % 360 + 360) % 360;
  }

  function mount(container, onChange) {
    const id = 'venus-orbit-' + ++sequence;
    container.innerHTML = `<figure style="margin:0;color:var(--muted,#b3b4c5)">
      <svg viewBox="0 0 360 268" role="img" aria-labelledby="${id}-title ${id}-desc"
           style="display:block;width:100%;height:auto;background:#151723;border:1px solid #383747;border-radius:12px;touch-action:pan-y;user-select:none;-webkit-user-select:none">
        <title id="${id}-title">太陽系を上から見た金星の位置</title>
        <desc id="${id}-desc"></desc>
        <defs>
          <radialGradient id="${id}-field">
            <stop stop-color="#33272b"/><stop offset=".47" stop-color="#231e29"/><stop offset="1" stop-color="#151723"/>
          </radialGradient>
          <radialGradient id="${id}-sun" cx=".38" cy=".32" r=".78">
            <stop stop-color="#fff2c0"/><stop offset=".62" stop-color="#ffd587"/><stop offset="1" stop-color="#eda95e"/>
          </radialGradient>
          <marker id="${id}-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.5" markerHeight="6.5" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1 1L7 4 1 7" fill="none" stroke="#a8c6e6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          </marker>
        </defs>
        <circle cx="176" cy="134" r="125" fill="url(#${id}-field)"/>
        <g fill="none">
          <circle cx="176" cy="134" r="${earthRadius}" stroke="#7685a1" stroke-width="1.2" stroke-dasharray="3 4"/>
          <circle cx="176" cy="134" r="${venusRadius}" stroke="#be916a" stroke-width="1.35"/>
          <path data-sight stroke="#a8c6e6" stroke-width="1.65" stroke-dasharray="3.5 3.5" marker-end="url(#${id}-arrow)"/>
          <g data-light stroke="#f0bb71" stroke-linecap="round">
            <path d="M18 -3H64M18 3H64" stroke-width="1"/>
            <path d="M49 -6l5 3-5 3" stroke-width="1.5" stroke-linejoin="round"/>
          </g>
        </g>
        <circle data-track cx="176" cy="134" r="${venusRadius}" fill="none" stroke="transparent" stroke-width="44"
                pointer-events="stroke" style="cursor:grab;touch-action:none"/>
        <g text-anchor="middle" font-family="system-ui,sans-serif" font-size="13.5" font-weight="650"
           stroke-linejoin="round" style="paint-order:stroke fill">
          <g data-body="sun" transform="translate(176 134)">
            <circle r="15.5" fill="#f0b963" opacity=".10"/>
            <circle r="10.5" fill="url(#${id}-sun)" stroke="#f5c77d" stroke-width="1"/>
            <text y="32" fill="#f4cf8c" stroke="#25202a" stroke-width="4">太陽</text>
          </g>
          <g data-body="earth" transform="translate(${earthX} 134)">
            <circle r="9" fill="#436374"/>
            <path d="M0 -9A9 9 0 0 0 0 9Z" fill="#8abccc"/>
            <path d="M-6 -4l3-1 2 2-1 3-3 .5-1-2ZM-1 2l3 1-1 3-2-1Z" fill="#74a692"/>
            <circle r="9" fill="none" stroke="#a5c6d5" stroke-width=".9"/>
            <text x="16" y="5" text-anchor="start" fill="#c2d9ec" stroke="#151723" stroke-width="4">地球</text>
          </g>
          <g data-body="venus" data-track style="cursor:grab;touch-action:none">
            <circle r="17" fill="transparent"/>
            <circle r="12.8" fill="#211d24" stroke="#e8b177" stroke-width=".9" stroke-dasharray="2 2.5"/>
            <circle r="8.3" fill="#664e46"/>
            <path data-day d="M0 -8.3A8.3 8.3 0 0 0 0 8.3Z" fill="#ffdaa4"/>
            <circle r="8.3" fill="none" stroke="#e6b785" stroke-width=".75"/>
            <text fill="#f4cfaa" stroke="#211d26" stroke-width="4">金星</text>
          </g>
        </g>
      </svg>
      <figcaption class="orbit-legend">
        <span><span aria-hidden="true" style="color:#f0bb71">⟶</span> 太陽の光</span>
        <span><span aria-hidden="true" style="color:#a8c6e6">⇢</span> 地球から見る向き</span>
        <span><span aria-hidden="true" style="color:#be916a">━</span> 金星の軌道</span>
        <span><span aria-hidden="true" style="color:#98a8c2">┄</span> 地球の軌道</span>
      </figcaption>
    </figure>`;

    const svg = container.querySelector('svg');
    const planet = svg.querySelector('[data-body="venus"]');
    const label = planet.querySelector('text');
    const day = planet.querySelector('[data-day]');
    const light = svg.querySelector('[data-light]');
    const sight = svg.querySelector('[data-sight]');
    const description = svg.querySelector('desc');
    let angle = 0;
    let pointer = null;
    let trackGesture = false;

    function render(degrees) {
      if (!Number.isFinite(degrees)) return;
      angle = wrap(degrees);
      const x = center.x + venusRadius * Math.cos(angle * radians);
      const y = center.y - venusRadius * Math.sin(angle * radians);
      planet.setAttribute('transform', `translate(${x} ${y})`);
      day.setAttribute('transform', 'rotate(' + -angle + ')');
      light.setAttribute('transform', `translate(${center.x} ${center.y}) rotate(${-angle})`);
      label.setAttribute('y', y > center.y + 2 ? 26 : -18);

      // Stop the sightline at the two planetary disks, including when they are closest.
      const length = Math.hypot(x - earthX, y - center.y);
      const dx = (x - earthX) / length;
      const dy = (y - center.y) / length;
      sight.setAttribute('d', `M${earthX + 11 * dx} ${center.y + 11 * dy} L${x - 14 * dx} ${y - 14 * dy}`);
      description.textContent = '地球は太陽の右側。金星は太陽を中心に、地球の方向から反時計回りに'
        + (Math.round(angle) % 360) + '度の位置。金星の太陽を向いた側に光が当たっています。';
    }

    function angleAt(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return null;
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const local = point.matrixTransform(matrix.inverse());
      const x = local.x - center.x;
      const y = center.y - local.y;
      return Math.hypot(x, y) < 12 ? null : wrap(Math.atan2(y, x) / radians);
    }

    function change(value, committed) {
      render(value);
      onChange(angle, committed);
    }

    function finish(event) {
      if (!pointer || (event?.type === 'pointercancel' && event.pointerId !== pointer.id)) return;
      pointer = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('blur', finish);
      change(angle, true);
    }

    function move(event) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const value = angleAt(event);
      if (value !== null) change(value + pointer.offset, false);
    }

    function release(event) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const value = angleAt(event);
      if (value !== null) render(value + pointer.offset);
      finish();
    }

    svg.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointer) return;
      trackGesture = Boolean(event.target.closest('[data-track]'));
      if (!trackGesture) return;
      const value = angleAt(event);
      if (value === null) return;
      const grabbedPlanet = planet.contains(event.target);
      pointer = {id: event.pointerId, offset: grabbedPlanet ? angle - value : 0};
      svg.setPointerCapture(event.pointerId);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
      if (!grabbedPlanet) change(value, false);
    });
    svg.addEventListener('click', event => {
      // Empty space also accepts a single tap. The orbit itself supports dragging.
      if (trackGesture) return;
      const value = angleAt(event);
      if (value !== null) change(value, true);
    });

    render(0);
    return {render};
  }

  window.VenusOrbit = {mount};
})();
