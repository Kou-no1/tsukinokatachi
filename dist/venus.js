(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const geometry = window.VenusGeometry;
  const positions = {near: 345, far: 230, ...geometry.presets};
  const range = get('venus-range');
  const buttons = [...document.querySelectorAll('[data-position]')];
  const maxViewDiameter = 156;
  const unitsPerArcsecond = maxViewDiameter / geometry.calculate(0).angularDiameterArcsec;
  const orbit = window.VenusOrbit.mount(get('venus-orbit'), (angle, committed) => show(angle, committed));
  const workspace = document.querySelector('.venus-workspace');
  const guide = get('venus-guide');
  const next = get('venus-guide-next');
  const steps = [
    {title: '近い金星は、大きくて細い', hint: '同じ倍率のまま、地球から遠くなるとどう見えるかな？', action: '遠い金星にしてみる', target: positions.far},
    {title: '小さくなって、丸みが出たね', hint: '地球に近い位置に戻して、光って見える部分と大きさをもう一度見よう。', action: '近い金星に戻す', target: positions.near},
    {title: '同じ倍率でも、こんなにちがう', hint: '近い位置では大きくて細く、遠い位置では小さくて丸みがあったね。', action: '自分で金星を動かす'}
  ];
  let guideStep = 0;
  let animation = null;

  function phaseName(state) {
    if (state.conjunction === 'inferior') return '暗い面を向けた金星';
    if (state.conjunction === 'superior') return '丸い金星';
    if (Math.abs(state.fraction - 0.5) < 0.00001) return '半分が光る金星';
    if (state.fraction < 0.25) return '細い金星';
    if (state.fraction < 0.5) return '半分より細い金星';
    return state.fraction < 0.85 ? '半分よりふくらんだ金星' : '丸みのある金星';
  }

  function percent(fraction) {
    if (fraction > 0 && fraction < 0.01) return '1%未満';
    if (fraction < 1 && fraction > 0.99) return '99%超';
    return Math.round(fraction * 100) + '%';
  }

  function skyReading(state) {
    if (state.conjunction === 'inferior') {
      return ['内合', '太陽と地球の間に金星があります。太陽とほぼ同じ方向なので、空では観察が難しくなります。'];
    }
    if (state.conjunction === 'superior') {
      return ['外合', '金星は太陽の向こう側にあります。明るい面が地球を向きますが、太陽とほぼ同じ方向で観察は難しくなります。'];
    }
    const evening = state.sky === 'evening';
    const name = evening ? '宵の明星' : '明けの明星';
    if (state.elongationDeg < 8) return [name, 'この位置では太陽と見かけの方向が近く、観察は難しくなります。'];
    const message = evening ? '金星は太陽の東側にあり、日の入り後の西の空に見えます。' : '金星は太陽の西側にあり、日の出前の東の空に見えます。';
    const atGreatest = Math.abs(state.fraction - 0.5) < 0.00001;
    return [name, (atGreatest ? '地球から見て太陽と最も離れる位置です。' : '') + message];
  }

  function show(angle, committed = false) {
    const state = geometry.calculate(angle);
    orbit.render(state.angle);
    range.value = String(Math.round(angle));
    range.style.setProperty('--progress', range.value / 3.6 + '%');
    get('orbit-angle').textContent = range.value + '°';
    range.setAttribute('aria-valuetext', '太陽を中心に測った位置 ' + range.value + '度');
    for (const button of buttons) {
      const selected = Math.abs(positions[button.dataset.position] - state.angle) < 0.000001;
      button.setAttribute('aria-pressed', String(selected));
    }

    const name = phaseName(state);
    const fraction = percent(state.fraction);
    const diameter = state.angularDiameterArcsec.toFixed(1);
    const side = state.brightSide === 'right' ? '右' : '左';
    const direction = state.conjunction === 'inferior' ? '太陽に照らされた側は地球の反対を向いています' :
      state.conjunction === 'superior' ? '太陽に照らされた面全体がこちらを向いています' : side + '側から太陽の光が当たっています';
    get('disk-scale').setAttribute('transform', 'scale(' + state.diameterRatio * maxViewDiameter / 198 + ')');
    get('venus-light').setAttribute('d', window.PhaseDisk.litPath(state.fraction));
    get('venus-light').setAttribute('transform', state.brightSide === 'left' ? 'translate(200 0) scale(-1 1)' : 'scale(1)');
    get('phase-name').textContent = name;
    get('glance-phase').textContent = name;
    get('lit-direction').textContent = direction;
    get('lit-value').textContent = fraction;
    get('distance-value').textContent = state.distanceAU.toFixed(2);
    get('diameter-value').textContent = diameter;
    get('disk-description').textContent = name + '。' + direction + '。見かけの直径は' + diameter + '角秒。';
    const [sky, message] = skyReading(state);
    get('sky-name').textContent = sky;
    const elongationSide = state.conjunction ? '' : state.sky === 'evening' ? '東 ' : '西 ';
    get('elongation').textContent = elongationSide + Number(state.elongationDeg.toFixed(1)) + '°';
    get('sky-description').textContent = message;
    if (committed) {
      get('venus-announcement').textContent = name + '。円盤の明るい部分は' + fraction + '。直径は' + diameter + '角秒。' + sky + '。';
    }
  }

  get('scale-bar').setAttribute('d', 'M0 -3V1H' + 10 * unitsPerArcsecond + 'V-3');
  for (const button of buttons) {
    button.addEventListener('click', () => show(positions[button.dataset.position], true));
  }
  range.addEventListener('input', () => show(range.valueAsNumber));
  range.addEventListener('change', () => show(range.valueAsNumber, true));

  // Keep the observation in sight while a student manipulates the orbit on a phone.
  const preview = get('mobile-glance');
  const eyepiece = document.querySelector('.eyepiece');
  function updatePreview() {
    preview.hidden = guideStep !== null || eyepiece.getBoundingClientRect().bottom > 0;
  }
  new IntersectionObserver(updatePreview).observe(eyepiece);

  function renderGuide() {
    const step = steps[guideStep];
    get('venus-guide-title').textContent = step.title;
    get('venus-guide-hint').textContent = step.hint;
    get('venus-guide-count').textContent = (guideStep + 1) + ' / ' + steps.length;
    next.textContent = step.action;
    get('venus-guide-skip').hidden = guideStep === steps.length - 1;
    get('venus-guide-pair').hidden = guideStep !== steps.length - 1;
  }

  function explore() {
    cancelAnimationFrame(animation);
    animation = null;
    guideStep = null;
    next.removeAttribute('aria-disabled');
    workspace.classList.remove('venus-guided');
    guide.hidden = true;
    range.focus();
    updatePreview();
    get('venus-announcement').textContent = '自由に観察できます。金星の位置を変えてみましょう。';
  }

  function advance() {
    if (guideStep === null || animation !== null) return;
    const target = steps[guideStep].target;
    if (target === undefined) {
      explore();
      return;
    }
    const startAngle = range.valueAsNumber;
    const startTime = performance.now();

    function arrive() {
      show(target);
      animation = null;
      guideStep++;
      renderGuide();
      next.removeAttribute('aria-disabled');
      get('venus-announcement').textContent = steps[guideStep].title + '。' + steps[guideStep].hint;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      arrive();
      return;
    }
    next.setAttribute('aria-disabled', 'true');
    function draw(now) {
      const progress = Math.min(1, (now - startTime) / 700);
      if (progress >= 1) {
        arrive();
        return;
      }
      const eased = progress * progress * (3 - 2 * progress);
      show(startAngle + (target - startAngle) * eased);
      animation = requestAnimationFrame(draw);
    }
    animation = requestAnimationFrame(draw);
  }

  function restart() {
    guideStep = 0;
    workspace.classList.add('venus-guided');
    guide.hidden = false;
    show(positions.near);
    renderGuide();
    updatePreview();
    get('observation').scrollIntoView({block: 'start'});
    next.focus({preventScroll: true});
    get('venus-announcement').textContent = steps[0].title + '。' + steps[0].hint;
  }

  for (const sample of get('venus-guide-pair').querySelectorAll('[data-sample]')) {
    const state = geometry.calculate(positions[sample.dataset.sample]);
    sample.querySelector('path').setAttribute('d', window.PhaseDisk.litPath(state.fraction));
    sample.querySelector('g').setAttribute('transform', 'translate(100 100) scale(' + state.diameterRatio + ') translate(-100 -100)');
  }
  next.addEventListener('click', advance);
  get('venus-guide-skip').addEventListener('click', explore);
  get('venus-guide-restart').addEventListener('click', restart);
  show(positions.near);
  renderGuide();
})();
