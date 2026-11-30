(() => {
  "use strict";

  const element = (id) => document.getElementById(id);
  const range = element("phase-range");
  const workspace = element("workspace");
  const observatory = element("observatory");
  const presets = [...document.querySelectorAll("[data-angle]")];
  const phaseNames = ["新月", "上弦の半月", "満月", "下弦の半月"];
  let mode = "experiment";
  let modelOpen = false;
  let midnightTimer;
  const guideSteps = [
    ["半月を、満月にしてみよう", "今は右半分が明るいね。月の位置を変えると、明るいところはどうなるかな？", "満月にしてみる", 180],
    ["もう一つの半月は、どんな形？", "まん丸の満月になったね。続けて月を動かすと、次はどちらの半分が明るくなるかな？", "反対の半月にしてみる", 270],
    ["明るいのは、どちら側？", "同じ半月でも、明るい側が入れかわったね。今度は好きな位置で確かめよう。", "自分で月を動かす"]
  ];
  let guideStep = 0;
  let guideMotion = null;
  const model = window.MoonModel.create((snapshot, committed) => {
    if (mode === "experiment") renderExperiment(snapshot, committed);
  });

  function normalized(angle) {
    return (angle % 360 + 360) % 360;
  }

  function asQuarter(angle) {
    const index = Math.round(angle / 90);
    return Math.abs(angle - 90 * index) < 0.000001 ? index % 4 : -1;
  }

  function appearance(fraction, side, atConjunction) {
    if (fraction < 0.00000001) return "明るい部分は見えない";
    if (fraction > 0.99999999) return "全体が明るい";
    if (atConjunction) return fraction < 0.5 ? "光って見える部分はごくわずか" : "ほぼ全体が明るい";
    if (Math.abs(fraction - 0.5) < 0.00001) return side + "半分が明るい";
    if (fraction < 0.22) return side + "側が細く光る";
    return side + (fraction < 0.5 ? "側が半分より少しせまく光る" : "側が半分より広く光る");
  }

  function percentage(fraction) {
    if (fraction > 0 && fraction < 0.01) return "1%未満";
    if (fraction < 1 && fraction > 0.99) return "99%より多い";
    return Math.round(fraction * 100) + "%";
  }

  function lunarPath(fraction) {
    // At every horizontal slice, the terminator is (1 - 2f) of the disk's half-width.
    const radius = 99;
    const width = (1 - 2 * fraction) * radius;
    const outerLimb = "M100 1A99 99 0 0 1 100 199";
    if (Math.abs(width) < 0.000001) return outerLimb + "Z";
    return outerLimb + "A" + Math.abs(width) + " 99 0 0 " + (width < 0 ? 1 : 0) + " 100 1Z";
  }

  function renderMoon(angle, fraction, title, isExperiment) {
    const phase = normalized(angle);
    const quarter = asQuarter(phase);
    const left = phase >= 180;
    const side = left ? "左" : "右";
    const alignment = quarter === 0 || quarter === 2;
    const description = appearance(fraction, side, alignment);
    const text = percentage(fraction);
    element("moon-surface").style.visibility = isExperiment && quarter === 0 ? "hidden" : "visible";
    const path = element("light-path");
    path.setAttribute("d", lunarPath(fraction));
    path.setAttribute("transform", left ? "translate(200 0) scale(-1 1)" : "scale(1)");
    element("phase-title").textContent = title;
    element("appearance").textContent = description;
    element("new-explanation").hidden = !isExperiment || quarter !== 0;
    element("moon-alt").textContent = title + "。" + description;
    const fractionDisplay = element("fraction");
    const [number, suffix] = text.split("%");
    const unit = document.createElement("span");
    unit.textContent = "%" + suffix;
    fractionDisplay.replaceChildren(number, unit);
    const callout = element("sun-callout");
    callout.hidden = alignment || !isExperiment;
    callout.classList.toggle("left", left);
    callout.setAttribute("aria-label", "太陽は月の" + side + "の方向");
    return title + "。" + description + "。明るい部分は" + text + "。";
  }

  function renderExperiment(state, committed = false) {
    const phase = normalized(state.angle);
    const quarter = asQuarter(phase);
    const phaseTitle = quarter >= 0 ? phaseNames[quarter] : (phase < 180 ? "満ちていく月" : "欠けていく月");
    let relation;
    if (quarter === 0) relation = "月と太陽は同じ方向です。";
    else if (quarter === 2) relation = "太陽は月と反対の方向です。";
    else if (quarter === 1 || quarter === 3) relation = "太陽と月の方向は直角です。";
    else relation = "太陽と月の方向は約" + Math.round(Math.min(phase, 360 - phase)) + "° 離れています。";

    range.value = String(Math.round(state.angle));
    range.style.setProperty("--progress", range.value / 3.6 + "%");
    range.setAttribute("aria-valuetext", range.value + "度。" + relation);
    element("angle").firstChild.nodeValue = range.value;
    element("relation").textContent = relation;
    for (const button of presets) button.setAttribute("aria-pressed", String(Number(button.dataset.angle) === 90 * quarter));
    const summary = renderMoon(state.angle, state.fraction, phaseTitle, true);
    if (committed) element("announcement").textContent = summary + relation;
  }

  function showTonight(announce) {
    clearTimeout(midnightTimer);
    const now = new Date();
    try {
      const result = window.MoonTonight.calculate(now);
      element("date-label").textContent = result.dateLabel;
      observatory.hidden = false;
      const summary = renderMoon(result.angle, result.fraction, result.title, false);
      if (announce) element("announcement").textContent = result.dateLabel + "。" + summary;
    } catch {
      observatory.hidden = true;
      element("date-label").textContent = "端末の日付と時刻を確認してください。";
      if (announce) element("announcement").textContent = element("date-label").textContent;
    }
    const day = 86400000;
    const untilMidnight = day - (now.getTime() + 9 * 3600000) % day;
    midnightTimer = setTimeout(() => showTonight(true), Number.isFinite(untilMidnight) ? untilMidnight + 30 : 60000);
  }

  function updatePanels() {
    const experiment = mode === "experiment";
    const guiding = experiment && guideStep !== null;
    element("guide").hidden = !guiding;
    element("controls").hidden = !experiment || guiding;
    workspace.classList.toggle("guiding", guiding);
    element("model-panel").hidden = !experiment || !modelOpen;
    element("model-launcher").hidden = !experiment || modelOpen;
    element("open-model").setAttribute("aria-expanded", String(modelOpen));
    element("tonight-panel").hidden = experiment;
    workspace.classList.toggle("model-open", experiment && modelOpen);
    workspace.classList.toggle("tonight", !experiment);
  }

  function switchMode(nextMode) {
    finishGuideMotion();
    mode = nextMode;
    clearTimeout(midnightTimer);
    const experiment = mode === "experiment";
    element("experiment-tab").setAttribute("aria-pressed", String(experiment));
    element("tonight-tab").setAttribute("aria-pressed", String(!experiment));
    element("page-title").textContent = experiment ? "地球から見た月" : "今夜の月";
    element("page-intro").textContent = experiment ? "月の明るいところを、見くらべよう。" : "今夜の月は、どんな形に見えるかな。";
    updatePanels();
    if (experiment) {
      observatory.hidden = false;
      renderExperiment(model.snapshot(), true);
    } else showTonight(true);
  }

  function setModelOpen(open) {
    finishGuideMotion();
    if (open) guideStep = null;
    modelOpen = open;
    updatePanels();
    element(open ? "close-model" : "open-model").focus();
  }

  function showGuideStep(announce) {
    const [question, hint, action] = guideSteps[guideStep];
    element("guide-count").textContent = (guideStep + 1) + " / " + guideSteps.length;
    element("guide-question").textContent = question;
    element("guide-hint").textContent = hint;
    element("guide-next").textContent = action;
    const comparing = guideStep === guideSteps.length - 1;
    element("half-comparison").hidden = !comparing;
    element("guide-skip").hidden = comparing;
    if (announce) element("announcement").textContent = element("appearance").textContent + "。" + question + " " + hint;
  }

  function finishGuideMotion() {
    if (!guideMotion) return;
    const { frame, target } = guideMotion;
    cancelAnimationFrame(frame);
    guideMotion = null;
    model.setAngle(target, false);
    guideStep++;
    element("guide-next").removeAttribute("aria-disabled");
    showGuideStep(true);
  }

  function explore() {
    finishGuideMotion();
    guideStep = null;
    updatePanels();
    range.focus({preventScroll: true});
    if (range.getBoundingClientRect().bottom > window.innerHeight) range.scrollIntoView({block: "nearest"});
    element("announcement").textContent = element("range-help").textContent;
  }

  function advanceGuide() {
    if (guideMotion || guideStep === null) return;
    const target = guideSteps[guideStep][3];
    if (target === undefined) return explore();
    const initial = model.snapshot().angle;
    const start = performance.now();
    guideMotion = { frame: 0, target };
    element("guide-next").setAttribute("aria-disabled", "true");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finishGuideMotion();
    function move(time) {
      const progress = Math.min(1, (time - start) / 650);
      if (progress >= 1) return finishGuideMotion();
      model.setAngle(initial + (target - initial) * progress, false);
      guideMotion.frame = requestAnimationFrame(move);
    }
    guideMotion.frame = requestAnimationFrame(move);
  }

  function restartGuide() {
    finishGuideMotion();
    modelOpen = false;
    guideStep = 0;
    model.reset();
    updatePanels();
    showGuideStep(true);
    element("guide-next").focus();
  }

  function enlarge(open) {
    observatory.classList.toggle("zoomed", open);
    const button = element("enlarge");
    const label = open ? "もとの大きさに戻す" : "月を大きく表示";
    button.setAttribute("aria-pressed", String(open));
    button.setAttribute("aria-label", label);
    button.title = label;
    // Keep the projection view operable with a keyboard, including in an embedded browser.
    document.querySelector(".topbar").inert = open;
    for (const panel of document.querySelectorAll("main > :not(.workspace), .workspace > :not(.observatory)")) panel.inert = open;
    button.focus({ preventScroll: true });
  }

  function drawStars() {
    const canvas = element("stars");
    const rect = element("sky").getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    let seed = 417;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    const count = Math.ceil(rect.width * rect.height / 840);
    for (let i = 0; i < count; i++) {
      const x = random() * rect.width;
      const y = random() * rect.height;
      const bright = random();
      ctx.fillStyle = "rgba(220,225,252," + (0.14 + bright * 0.67) + ")";
      const size = 0.32 + Math.pow(bright, 6) * 0.87;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      if (bright > 0.979) {
        ctx.fillStyle = "rgba(202,210,235,.26)";
        ctx.fillRect(x - 2.6, y - 0.32, 5.2, 0.64);
        ctx.fillRect(x - 0.32, y - 2.6, 0.64, 5.2);
      }
    }
  }

  element("experiment-tab").addEventListener("click", () => switchMode("experiment"));
  element("tonight-tab").addEventListener("click", () => switchMode("tonight"));
  range.addEventListener("input", () => model.setAngle(Number(range.value), false));
  range.addEventListener("change", () => renderExperiment(model.snapshot(), true));
  for (const button of presets) button.addEventListener("click", () => model.setAngle(Number(button.dataset.angle)));
  function step(amount) {
    let next = model.snapshot().angle + amount;
    if (next < 0 || next > 360) next = normalized(next);
    model.setAngle(next);
  }
  element("back").addEventListener("click", () => step(-5));
  element("forward").addEventListener("click", () => step(5));
  element("reset").addEventListener("click", () => model.reset());
  element("open-model").addEventListener("click", () => setModelOpen(true));
  element("close-model").addEventListener("click", () => setModelOpen(false));
  element("guide-next").addEventListener("click", advanceGuide);
  element("guide-skip").addEventListener("click", explore);
  element("restart-guide").addEventListener("click", restartGuide);
  const demo = element("demo-dialog");
  const video = element("demo-video");
  element("watch-demo").addEventListener("click", () => {
    finishGuideMotion();
    demo.showModal();
    video.play().catch(() => { /* 再生ボタンからも開始できる。 */ });
  });
  demo.addEventListener("close", () => {
    video.pause();
    if (video.readyState) video.currentTime = 0;
    element("watch-demo").focus({preventScroll: true});
  });
  element("enlarge").addEventListener("click", () => enlarge(!observatory.classList.contains("zoomed")));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && observatory.classList.contains("zoomed")) enlarge(false);
  });
  function resume() {
    if (!document.hidden && mode === "tonight") showTonight(false);
  }
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("pageshow", resume);
  window.addEventListener("focus", resume);
  model.mount(element("model-mount"));
  updatePanels();
  showGuideStep(false);
  renderExperiment(model.snapshot());
  new ResizeObserver(drawStars).observe(element("sky"));
})();
