(() => {
  'use strict';

  const rad = Math.PI / 180;
  const origin = { x: 0, y: 0 };
  const field = { x: 180, y: 142, radius: 110 };
  const names = { moon: '月', sun: '太陽', earth: '地球' };
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  let nextInstance = 0;

  function pointAt(center, angle, radius) {
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
  }

  function direction(center, target) {
    return Math.atan2(target.y - center.y, target.x - center.x);
  }

  function onCircle(center, radius, target, fallback) {
    const toward = distance(center, target) < 1e-10 ? fallback : target;
    return pointAt(center, direction(center, toward), radius);
  }

  // 地球を動かせる範囲は、中央の円と、月を中心にした円環との共通部分。
  function earthPosition(target, moon, previous) {
    function allowed(point) {
      const gap = distance(point, moon);
      return distance(point, origin) <= .2 + 1e-9 && gap >= .25 - 1e-9 && gap <= .6 + 1e-9;
    }
    if (allowed(target)) return target;

    const candidates = [previous, onCircle(origin, .2, target, previous)];
    const separation = distance(origin, moon);
    for (const radius of [.25, .6]) {
      candidates.push(onCircle(moon, radius, target, previous));
      if (separation > .2 + radius || separation < Math.abs(.2 - radius)) continue;
      const base = (.2 ** 2 - radius ** 2 + separation ** 2) / (2 * separation);
      const rise = Math.sqrt(Math.max(0, .2 ** 2 - base ** 2));
      const x = moon.x / separation, y = moon.y / separation;
      candidates.push({ x: base * x - rise * y, y: base * y + rise * x },
        { x: base * x + rise * y, y: base * y - rise * x });
    }
    return candidates.filter(allowed).reduce((best, point) =>
      distance(point, target) < distance(best, target) ? point : best, previous);
  }

  const styles = `
    .model-widget{color:var(--text,#203b43);font-family:inherit;min-width:0}
    .model-figure{margin:0}
    .model-diagram{display:block;width:100%;height:auto;max-height:325px;background:#f0f6f4;border:1px solid #d1e1dc;border-radius:15px;box-sizing:border-box;touch-action:none;user-select:none;-webkit-user-select:none}
    .model-body{cursor:grab}
    .model-body:active{cursor:grabbing}
    .model-name{font:700 12.5px system-ui,sans-serif;fill:#263f46;paint-order:stroke;stroke:#f0f6f4;stroke-width:4px;stroke-linejoin:round}
    .model-legend{display:flex;align-items:center;gap:4px 13px;flex-wrap:wrap;padding:8px 2px 0;color:var(--muted,#486264);font-size:.75rem;line-height:1.5}
    .model-key{display:inline-flex;align-items:center;gap:5px}
    .model-key svg{width:23px;height:10px}
    .model-note{font-size:.73rem;margin:4px 2px 11px;color:var(--muted,#506467)}
    .model-tools{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap;margin-top:7px}
    .model-caption{font-size:.8rem;font-weight:700;white-space:nowrap;min-width:4.2em}
    .model-group{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
    .model-widget button{font:inherit;line-height:1.15;box-sizing:border-box;cursor:pointer}
    .model-picker,.model-step{min-height:44px;min-width:44px;border-radius:10px;border:1px solid var(--stroke,#c8d9d4);background:var(--panel,#fff);color:var(--text,#304d50);font-size:.83rem!important;display:inline-flex;align-items:center;justify-content:center;gap:5px}
    .model-picker{padding:6px 11px;font-weight:650!important}
    .model-step{padding:6px 11px}
    .model-picker[aria-pressed="true"]{background:#deefeb;border-color:#478679;color:#164d47}
    .model-widget button:hover{border-color:#57857b}
    .model-widget button:focus-visible{outline:3px solid var(--accent,#007d8d);outline-offset:2px}
    .model-dot{width:9px;height:9px;border-radius:50%;box-sizing:border-box;border:1px solid rgba(35,55,56,.25)}
    .model-arrow{font:600 17px/1 system-ui}
    .model-group[hidden]{display:none}
  `;

  const translations = [
    ['left', '←', '左', -.05, 0], ['up', '↑', '上', 0, .05],
    ['down', '↓', '下', 0, -.05], ['right', '→', '右', .05, 0]
  ];
  const rotations = [['ccw', '↶', '反時計回り', 5], ['cw', '↷', '時計回り', -5]];
  const keyboard = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

  function create(onChange = () => {}) {
    let earth = { ...origin }, moon = { x: 0, y: .45 }, sun = 0, endpoint = false;
    let selected = 'moon', root, svg, drag;
    const id = 'model-' + ++nextInstance;
    const find = selector => root.querySelector(selector);
    const bodyNode = name => find('[data-body="' + name + '"]');

    function snapshot() {
      let degree = ((direction(earth, moon) - sun) / rad % 360 + 360) % 360;
      if (Math.abs(degree - Math.round(degree)) < 1e-9) degree = Math.round(degree) % 360;
      return { angle: degree === 0 && endpoint ? 360 : degree, fraction: (1 - Math.cos(degree * rad)) / 2 };
    }

    function sunPosition() {
      const projection = earth.x * Math.cos(sun) + earth.y * Math.sin(sun);
      const length = -projection + Math.sqrt(projection ** 2 + 1 - earth.x ** 2 - earth.y ** 2);
      return pointAt(earth, sun, length);
    }

    function toDrawing(point) {
      return { x: field.x + field.radius * point.x, y: field.y - field.radius * point.y };
    }

    function render() {
      if (!root) return;
      const earthDraw = toDrawing(earth), moonDraw = toDrawing(moon), sunDraw = toDrawing(sunPosition());
      find('.model-beams').setAttribute('transform', 'rotate(' + (-sun / rad) + ' 180 142)');
      const orbit = find('.model-orbit');
      orbit.setAttribute('cx', earthDraw.x);
      orbit.setAttribute('cy', earthDraw.y);
      orbit.setAttribute('r', field.radius * distance(earth, moon));
      find('.model-sight').setAttribute('d', 'M ' + earthDraw.x + ' ' + earthDraw.y + ' L ' + moonDraw.x + ' ' + moonDraw.y);
      find('.model-lit-half').setAttribute('transform', 'rotate(' + (-sun / rad) + ')');
      for (const [name, point] of Object.entries({ earth: earthDraw, moon: moonDraw, sun: sunDraw })) {
        const node = bodyNode(name);
        node.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
        node.querySelector('.model-ring').setAttribute('visibility', name === selected ? 'visible' : 'hidden');
        // 月と地球の文字は、それぞれ相手から遠い側に置く。
        const other = name === 'earth' ? moonDraw : earthDraw;
        const sign = point.x >= other.x ? 1 : -1;
        const label = node.querySelector('text');
        label.setAttribute('x', sign * (name === 'earth' ? 20 : 15));
        label.setAttribute('text-anchor', sign > 0 ? 'start' : 'end');
        label.setAttribute('y', point.y < other.y - 4 ? -9 : 14);
      }
    }

    function changed(committed) {
      render();
      onChange(snapshot(), committed);
    }

    function setAngle(degrees, committed = true) {
      if (!Number.isFinite(degrees)) return;
      endpoint = degrees === 360;
      moon = pointAt(earth, sun + degrees * rad, distance(earth, moon));
      changed(committed);
    }

    function select(name) {
      selected = name;
      root.querySelectorAll('[data-pick]').forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.pick === name)));
      find('.model-linear').hidden = name === 'sun';
      find('.model-turn').hidden = name !== 'sun';
      find('.model-movement').textContent = names[name] + 'を動かす';
      for (const button of root.querySelectorAll('[data-step]')) {
        button.setAttribute('aria-label', names[name] + 'を' + button.dataset.label + 'に動かす');
      }
      render();
    }

    function reset() {
      earth = { ...origin }; moon = { x: 0, y: .45 }; sun = 0; endpoint = false;
      selected = 'moon';
      if (root) select(selected);
      changed(true);
    }

    function move(name, target) {
      if (name === 'moon') {
        const radius = clamp(distance(earth, target), .25, .6);
        moon = onCircle(earth, radius, target, moon);
      } else if (name === 'earth') {
        earth = earthPosition(target, moon, earth);
      } else if (distance(earth, target) > 1e-6) {
        sun = direction(earth, target);
      }
      endpoint = false;
    }

    function step(action) {
      if (selected === 'sun') {
        const turn = rotations.find(item => item[0] === action);
        if (!turn) return;
        sun += turn[3] * rad;
        endpoint = false;
      } else {
        const offset = translations.find(item => item[0] === action);
        if (!offset) return;
        const start = selected === 'earth' ? earth : moon;
        move(selected, { x: start.x + offset[3], y: start.y + offset[4] });
      }
      changed(true);
    }

    function pointerPosition(event) {
      const transform = svg.getScreenCTM();
      if (!transform) return null;
      const point = svg.createSVGPoint();
      point.x = event.clientX; point.y = event.clientY;
      const local = point.matrixTransform(transform.inverse());
      return { x: (local.x - field.x) / field.radius, y: (field.y - local.y) / field.radius };
    }

    function endDrag() {
      if (!drag) return;
      drag = null;
      for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
        window.removeEventListener(type, handlePointer);
      }
      window.removeEventListener('blur', endDrag);
      changed(true);
    }

    function handlePointer(event) {
      if (event.type === 'pointerdown') {
        if (drag || event.button !== 0) return;
        const node = event.target.closest('[data-body]');
        const point = pointerPosition(event);
        if (!point) return;
        if (node) select(node.dataset.body);
        const start = selected === 'earth' ? earth : selected === 'moon' ? moon : sunPosition();
        drag = { id: event.pointerId, name: selected,
          dx: node ? start.x - point.x : 0, dy: node ? start.y - point.y : 0,
          x: event.clientX, y: event.clientY };
        svg.setPointerCapture(event.pointerId);
        for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
          window.addEventListener(type, handlePointer);
        }
        window.addEventListener('blur', endDrag);
        find('[data-pick="' + selected + '"]').focus({ preventScroll: true });
        if (!node) {
          move(selected, point);
          changed(false);
        }
      } else if (drag && event.pointerId === drag.id) {
        if ((event.type === 'pointermove' || event.type === 'pointerup')
            && (event.clientX !== drag.x || event.clientY !== drag.y)) {
          const point = pointerPosition(event);
          if (point) {
            move(drag.name, { x: point.x + drag.dx, y: point.y + drag.dy });
            drag.x = event.clientX;
            drag.y = event.clientY;
            if (event.type === 'pointermove') changed(false);
          }
        }
        if (event.type !== 'pointermove') endDrag();
      }
    }

    function graphic() {
      let beams = '';
      for (const offset of [-72, -36, 0, 36, 72]) {
        const y = field.y + offset;
        beams += `<path d="M62 ${y}h236" stroke="#cead6b" stroke-width="1" opacity=".48"/>
          <path d="M251 ${y-2.9}l-5 2.9 5 2.9" fill="none" stroke="#ba954c" stroke-width="1.45"/>`;
      }
      function body(name, radius, picture) {
        return `<g data-body="${name}" class="model-body">
          <circle r="21" fill="transparent"/>
          <circle class="model-ring" r="${radius + 5}" fill="none" stroke="#377f71" stroke-width="1.4" stroke-dasharray="2.5 3"/>
          ${picture}<text class="model-name">${names[name]}</text></g>`;
      }
      return `<svg class="model-diagram" viewBox="0 0 360 284" role="img" aria-label="上から見た太陽、月、地球の配置。太陽の光と地球から月を見る向きを示す。">
        <defs><clipPath id="${id}-field"><circle cx="180" cy="142" r="110"/></clipPath>
          <radialGradient id="${id}-water" cx="32%" cy="25%" r="90%"><stop stop-color="#9cdaea"/><stop offset="1" stop-color="#44829c"/></radialGradient>
          <radialGradient id="${id}-sun"><stop stop-color="#ffdb76"/><stop offset="1" stop-color="#f4b949"/></radialGradient></defs>
        <circle cx="180" cy="142" r="110" fill="#f7f9f3" stroke="#c2d5cc"/>
        <g clip-path="url(#${id}-field)"><g class="model-beams">${beams}</g></g>
        <circle class="model-orbit" fill="none" stroke="#9bbfb3" stroke-dasharray="2 4"/>
        <path class="model-sight" fill="none" stroke="#3f8278" stroke-width="1.8" stroke-dasharray="4.5 3"/>
        ${body('sun', 10, `<g stroke="#d59733" stroke-width="1.7" stroke-linecap="round">${[0,45,90,135,180,225,270,315].map(a=>`<path d="M0 -12v-3" transform="rotate(${a})"/>`).join('')}</g>
          <circle r="9" fill="url(#${id}-sun)" stroke="#c78d36"/>`)}
        ${body('earth', 12, `<circle r="11.5" fill="url(#${id}-water)" stroke="#4c8190"/>
          <path d="M-9 -4q2-6 7-6l3 2-1 3-4 1-1 4-3-1zM1 2l4-1 3 3-2 2-1 4-3-2z" fill="#5f9878"/>`)}
        ${body('moon', 8, `<circle r="8" fill="#596672"/><path class="model-lit-half" d="M0 -8a8 8 0 0 1 0 16z" fill="#e8e5cc"/><circle r="8" fill="none" stroke="#566470" stroke-width="1"/>`)}
      </svg>`;
    }

    function mount(container) {
      root = container;
      const colors = { moon: '#c2c6bb', earth: '#75adc0', sun: '#efbd55' };
      const pickers = ['sun', 'earth', 'moon'].map(name =>
        `<button type="button" class="model-picker" data-pick="${name}"><span class="model-dot" aria-hidden="true" style="background:${colors[name]}"></span>${names[name]}</button>`).join('');
      const buttons = items => items.map(([action, arrow, label]) =>
        `<button type="button" class="model-step" data-step="${action}" data-label="${label}"><span class="model-arrow" aria-hidden="true">${arrow}</span>${label}</button>`).join('');
      root.innerHTML = `<style>${styles}</style><div class="model-widget"><figure class="model-figure">${graphic()}
        <figcaption class="model-legend"><span class="model-key"><svg aria-hidden="true" viewBox="0 0 23 10"><path d="M1 5h20m-5-3.5L21 5l-5 3.5" fill="none" stroke="#af893b" stroke-width="1.5"/></svg>太陽の光</span>
        <span class="model-key"><svg aria-hidden="true" viewBox="0 0 23 10"><path d="M0 5h23" stroke="#3f8278" stroke-width="2" stroke-dasharray="4 3"/></svg>地球から月を見る向き</span></figcaption></figure>
        <p class="model-note">大きさ・きょりは実際とちがいます。</p>
        <div class="model-tools"><span class="model-caption">動かす天体</span><div class="model-group" role="group" aria-label="動かす天体">${pickers}</div></div>
        <div class="model-tools"><span class="model-caption model-movement"></span><div class="model-group model-linear" role="group" aria-label="動かす方向">${buttons(translations)}</div>
        <div class="model-group model-turn" role="group" aria-label="太陽の方向を回す">${buttons(rotations)}</div></div></div>`;
      svg = find('.model-diagram');
      svg.addEventListener('pointerdown', handlePointer);
      const widget = find('.model-widget');
      widget.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button?.dataset.pick) select(button.dataset.pick);
        if (button?.dataset.step) step(button.dataset.step);
      });
      widget.addEventListener('keydown', event => {
        if (!keyboard[event.key] || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const pick = event.target.closest('[data-pick]');
        if (pick) select(pick.dataset.pick);
        const action = selected === 'sun'
          ? (event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? 'ccw' : 'cw')
          : keyboard[event.key];
        step(action);
      });
      drag = null;
      select(selected);
    }

    return { mount, setAngle, reset, snapshot };
  }

  window.MoonModel = { create };
})();
