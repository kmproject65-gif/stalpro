/* Металлоёмкость здания: 3D-каркас со скатной кровлей, слои «Кровля» и «Наружные стены» */
(function () {
  "use strict";
  var host = document.getElementById("cap3d");
  if (!host) return;
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    len: $("cap-length"), wid: $("cap-width"), hgt: $("cap-height"),
    snow: $("cap-snow"), wind: $("cap-wind"), crane: $("cap-crane"), roof: $("cap-roof"),
    sheddir: $("cap-sheddir"), shedWrap: $("cap-sheddir-wrap"),
    tons: $("cap-tons"), sub: $("cap-sub"), rateOut: $("cap-rate-out"), areaOut: $("cap-area-out"),
    rangeOut: $("cap-range"), concreteOut: $("cap-concrete-out"), scope: $("cap-scope"),
    canvas: $("cap-canvas"), list: $("cap-list"),
    dl: $("cap-download"), send: $("cap-send"), reset: $("cap-reset"), fallback: $("cap-fallback"),
    roofBtn: $("cap-roof-toggle"), wallsBtn: $("cap-walls-toggle"),
    floorRadios: document.querySelectorAll('input[name="cap-floors"]'),
    floorWrap: $("cap-floorlevel-wrap"), floorLevel: $("cap-floorlevel"), floorMsg: $("cap-floorlevel-msg")
  };
  if (!el.len || !el.canvas) return;

  var SHARE = {
    gable: { cols: 0.20, roof: 0.42, purlin: 0.14, brace: 0.10, other: 0.14 },
    shed:  { cols: 0.19, roof: 0.43, purlin: 0.14, brace: 0.10, other: 0.14 },
    crane: { cols: 0.25, roof: 0.37, purlin: 0.14, brace: 0.10, other: 0.14 }
  };

  /* ---------- общие размеры пола по грунту и перекрытия ---------- */
  var SLAB_T = 0.20;          /* толщина бетонной плиты основания, м */
  var SLAB_MARGIN = 0.25;     /* свес плиты за габарит здания с каждой стороны, м */
  var FLOOR_SLAB_T = 0.12;    /* толщина плиты межэтажного перекрытия, м */
  var CONCRETE_DENSITY = 2.4; /* т/м³ */

  function floorBeamDepths(B) {
    return {
      mainH: Math.max(0.35, Math.min(0.85, 0.30 + 0.015 * B)),
      secH: Math.max(0.20, Math.min(0.32, 0.18 + 0.004 * B))
    };
  }

  function storeysSelected() {
    if (el.floorRadios && el.floorRadios.length) {
      for (var i = 0; i < el.floorRadios.length; i++) {
        if (el.floorRadios[i].checked) return parseInt(el.floorRadios[i].value, 10) === 2 ? 2 : 1;
      }
    }
    return 1;
  }

  function fmt(n, d) {
    return n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function val(x) { return Math.max(0, parseFloat(x.value) || 0); }

  function params() {
    var B = val(el.wid), L = val(el.len), H = val(el.hgt);
    var crane = val(el.crane);
    var roof = el.roof ? el.roof.value : "gable";
    var shedDir = el.sheddir ? (parseFloat(el.sheddir.value) || 1) : 1;
    if (el.shedWrap) el.shedWrap.hidden = roof !== "shed";
    var area = L * B;
    var rate = 26 + 0.6 * B + 6.0 * val(el.snow) + 4.0 * val(el.wind) * H + crane;
    var tons = area * rate / 1000;
    var step = B <= 12 ? 6 : (B <= 24 ? 6 : 12);
    var frames = Math.max(2, Math.round(L / step) + 1);
    var share = crane > 0 ? SHARE.crane : SHARE[roof];
    var isTruss = B > 24;
    var roofLabel = isTruss
      ? (roof === "shed" ? "Фермы односкатной кровли" : "Фермы покрытия")
      : (roof === "shed" ? "Стропильные балки односкатной кровли" : "Стропильные балки покрытия");
    var shedText = shedDir < 0 ? "уклон к задней стороне" : "уклон к передней стороне";
    var roofDetail = (isTruss ? "фермы" : "стропила из двутавра") + " · " + frames + " рам · " +
      (roof === "shed" ? "односкатная, " + shedText : "двускатная") + " кровля";
    var groups = [
      { key: "cols", label: "Колонны", share: share.cols, mass: tons * share.cols, detail: "основные колонны каркаса · " + (frames * 2) + " шт" },
      { key: "roof", label: roofLabel, share: share.roof, mass: tons * share.roof, detail: roofDetail },
      { key: "purlin", label: "Прогоны и связи покрытия", share: share.purlin, mass: tons * share.purlin, detail: "прогоны кровли по скатам" },
      { key: "brace", label: "Связи, фахверк", share: share.brace, mass: tons * share.brace, detail: "вертикальные и горизонтальные связи, торцевые стойки" },
      { key: "other", label: "Прочее", share: share.other, mass: tons * share.other, detail: "фасонки, закладные, болты, монтажные детали" + (crane > 0 ? ", подкрановые балки" : "") }
    ];

    /* ---------- этажность, межэтажное перекрытие, бетонная плита основания ---------- */
    var storeys = storeysSelected();
    var fd = floorBeamDepths(B);
    var floorDepth = FLOOR_SLAB_T + fd.secH + fd.mainH;
    var rawStr = el.floorLevel ? String(el.floorLevel.value) : "";
    var rawFloor = parseFloat(rawStr.replace(",", "."));
    if (!isFinite(rawFloor)) rawFloor = 4.5;
    /* шаг поля 0,1 м: границы тоже кратны 0,1 м */
    var minFloor = Math.ceil(floorDepth * 10 - 1e-9) / 10;
    var maxFloor = Math.max(0, Math.floor((H - 0.05) * 10 + 1e-9) / 10);
    var fit = (maxFloor - minFloor) > 0.05;
    var level = Math.min(maxFloor, Math.max(minFloor, rawFloor));
    var floorMsg = "";
    if (storeys === 2) {
      if (!fit) {
        floorMsg = "Недостаточно высоты: до низа покрытия " + fmt(H, 1) +
          "\u00a0м, а плите с балками перекрытия нужно не менее " + fmt(minFloor, 1) + "\u00a0м.";
      } else if (rawFloor > maxFloor + 1e-9) {
        floorMsg = "Максимум " + fmt(maxFloor, 1) + "\u00a0м — выше начинается покрытие (низ балок).";
      } else if (rawFloor < minFloor - 1e-9) {
        floorMsg = "Минимум " + fmt(minFloor, 1) + "\u00a0м — ниже балки перекрытия опустятся под плиту основания.";
      }
    }
    var floor = {
      on: storeys === 2, fit: fit, top: level, slabT: FLOOR_SLAB_T, secH: fd.secH, mainH: fd.mainH,
      secTop: level - FLOOR_SLAB_T,
      mainTop: level - FLOOR_SLAB_T - fd.secH,
      mainCenter: level - FLOOR_SLAB_T - fd.secH - fd.mainH / 2,
      minLevel: minFloor, maxLevel: maxFloor, raw: rawFloor, message: floorMsg,
      secCount: 0, secZ: []
    };
    var floorMetal = 0, mainMass = 0, secMass = 0;
    if (storeys === 2 && fit) {
      var secCount = Math.max(2, Math.round(B / 2) - 1);
      var mainKgM = 22 + Math.max(0, fd.mainH - 0.2) * 235;
      var secKgM = 22 + Math.max(0, fd.secH - 0.2) * 235;
      mainMass = frames * B * mainKgM / 1000;
      secMass = secCount * L * secKgM / 1000;
      floorMetal = mainMass + secMass;
      floor.secCount = secCount;
      for (var fz = 1; fz <= secCount; fz++) floor.secZ.push(-B / 2 + (fz / (secCount + 1)) * B);
      groups.push({
        key: "floor",
        label: "Межэтажное перекрытие — 2-й этаж (дополнительно)",
        share: null,
        mass: floorMetal,
        detail: "главные балки: " + fmt(mainMass, 1) + "\u00a0т (" + frames + " шт. поперёк здания, пролёт " +
          fmt(B, 1) + "\u00a0м) · второстепенные балки: " + fmt(secMass, 1) + "\u00a0т (" + secCount + " шт. вдоль здания) · " +
          "плита " + fmt(FLOOR_SLAB_T * 1000, 0) + "\u00a0мм (бетон в металлоёмкость не входит)"
      });
    }
    var metalTotal = tons + floorMetal;
    var slabWidth = L + 2 * SLAB_MARGIN;
    var slabDepth = B + 2 * SLAB_MARGIN;
    var concreteVolume = slabWidth * slabDepth * SLAB_T;
    var concrete = {
      width: slabWidth, depth: slabDepth, thick: SLAB_T,
      volume: concreteVolume, massT: concreteVolume * CONCRETE_DENSITY
    };
    return {
      L: L, B: B, H: H, snow: val(el.snow), wind: val(el.wind), crane: crane,
      roof: roof, shedDir: shedDir, area: area, rate: rate, tons: tons, step: step, frames: frames, groups: groups, isTruss: isTruss,
      storeys: storeys, floor: floor, floorMetal: floorMetal, mainMass: mainMass, secMass: secMass,
      metalTotal: metalTotal, concrete: concrete
    };
  }

  var last = null;

  function renderList(r) {
    el.list.innerHTML = "";
    r.groups.forEach(function (g) {
      var li = document.createElement("li");
      if (g.key === "floor") li.className = "fgroup--extra";
      li.innerHTML = '<span class="fgroup__name">' + g.label + '</span>' +
        '<b class="fgroup__mass">' + fmt(g.mass, 1) + '\u00a0т</b>' +
        '<em class="fgroup__detail">' + g.detail + '</em>';
      el.list.appendChild(li);
    });
  }

  function renderOutputs(r) {
    if (el.tons) el.tons.textContent = fmt(r.metalTotal, r.metalTotal >= 100 ? 0 : 1);
    if (el.sub) {
      if (r.storeys === 2) {
        el.sub.textContent = r.floor.fit
          ? "Каркас ≈\u00a0" + fmt(r.tons, 1) + "\u00a0т + перекрытие 2-го этажа ≈\u00a0" + fmt(r.floorMetal, 1) + "\u00a0т"
          : "Оценка каркаса; перекрытие не размещено — недостаточно высоты";
      } else {
        el.sub.textContent = "≈\u00a0" + fmt(r.rate, 0) + "\u00a0кг/м² ×\u00a0" + fmt(r.area, 0) + "\u00a0м²";
      }
    }
    if (el.rateOut) el.rateOut.textContent = fmt(r.rate, 0) + "\u00a0кг/м²" + (r.storeys === 2 && r.floor.fit ? " (каркас)" : "");
    if (el.areaOut) el.areaOut.textContent = fmt(r.area, 0) + "\u00a0м²";
    if (el.rangeOut) el.rangeOut.textContent = "±" + fmt(r.metalTotal * 0.15, 1) + "\u00a0т";
    if (el.concreteOut) {
      el.concreteOut.innerHTML =
        '<span class="cap3d__concrete-line"><span class="cap3d__concrete-label">Масса</span> ' +
        '<span class="cap3d__concrete-num">' + fmt(r.concrete.massT, 0) + '\u00a0т</span></span> ' +
        '<span class="cap3d__concrete-line"><span class="cap3d__concrete-label">Объём</span> ' +
        '<span class="cap3d__concrete-num">' + fmt(r.concrete.volume, 1) + '\u00a0м³</span></span>';
    }
    if (el.scope) {
      if (r.storeys === 2) {
        el.scope.hidden = false;
        el.scope.textContent = r.floor.fit
          ? "Двухэтажный режим. Итог = оценка одноэтажного каркаса по удельной модели (" + fmt(r.tons, 1) +
            "\u00a0т) + отдельная оценка металла межэтажного перекрытия (" + fmt(r.floorMetal, 1) +
            "\u00a0т). Бетон плит в металлоёмкость не входит и показан отдельно."
          : "Двухэтажный режим. Перекрытие не размещено из-за недостаточной высоты; показана только оценка каркаса.";
      } else {
        el.scope.hidden = true;
        el.scope.textContent = "";
      }
    }
  }

  function syncFloorUI(r) {
    var two = r.storeys === 2;
    if (el.floorWrap) el.floorWrap.hidden = !two;
    if (!el.floorLevel) return;
    if (two) {
      el.floorLevel.min = r.floor.minLevel.toFixed(2);
      el.floorLevel.max = r.floor.maxLevel.toFixed(2);
      el.floorLevel.classList.toggle("is-invalid", !!r.floor.message);
      el.floorLevel.setAttribute("aria-invalid", r.floor.message ? "true" : "false");
    } else {
      el.floorLevel.classList.remove("is-invalid");
      el.floorLevel.removeAttribute("aria-invalid");
    }
    if (el.floorMsg) {
      el.floorMsg.hidden = !(two && r.floor.message);
      el.floorMsg.textContent = two ? r.floor.message : "";
    }
  }

  function update() {
    var r = params();
    last = r;
    syncFloorUI(r);
    renderOutputs(r);
    renderList(r);
    if (window.STALPRO_BBOX_3D) window.STALPRO_BBOX_3D.update(r);
  }
  window.STALPRO_BBOX_CALC = { refresh: function () { update(); } };

  /* слои: кровля и наружные стены */
  var layers = { roof: false, walls: false };

  function applyLayers() {
    if (el.roofBtn) {
      el.roofBtn.setAttribute("aria-pressed", layers.roof ? "true" : "false");
      el.roofBtn.classList.toggle("is-on", layers.roof);
    }
    if (el.wallsBtn) {
      el.wallsBtn.setAttribute("aria-pressed", layers.walls ? "true" : "false");
      el.wallsBtn.classList.toggle("is-on", layers.walls);
    }
    if (window.STALPRO_BBOX_3D) window.STALPRO_BBOX_3D.setLayers(layers);
  }
  if (el.roofBtn) el.roofBtn.addEventListener("click", function () { layers.roof = !layers.roof; applyLayers(); });
  if (el.wallsBtn) el.wallsBtn.addEventListener("click", function () { layers.walls = !layers.walls; applyLayers(); });

  function summaryText(r) {
    var lines = [];
    lines.push("СтальПРО — предварительная оценка металлоёмкости здания");
    lines.push("Дата: " + new Date().toLocaleString("ru-RU"));
    lines.push("");
    lines.push("Параметры:");
    lines.push("  Длина: " + fmt(r.L, 1) + " м");
    lines.push("  Пролёт: " + fmt(r.B, 1) + " м");
    lines.push("  Высота до низа балок: " + fmt(r.H, 1) + " м");
    lines.push("  Этажность: " + (r.storeys === 2
      ? "2 этажа, отметка пола второго этажа " + fmt(r.floor.top, 2) + " м" + (r.floor.fit ? "" : " (перекрытие не размещено — недостаточно высоты)")
      : "1 этаж"));
    lines.push("  Кровля: " + (r.roof === "shed" ? "односкатная" : "двускатная") + (r.isTruss ? ", фермы" : ", стропильные балки"));
    lines.push("  Снеговой район: " + fmt(r.snow, 1) + " кН/м²");
    lines.push("  Ветровой район: " + fmt(r.wind, 2) + " кПа");
    lines.push("  Мостовые краны: " + (r.crane ? "поправка +" + fmt(r.crane, 0) + " кг/м²" : "нет"));
    lines.push("");
    lines.push("Расчёт:");
    lines.push("  Удельный расход: " + fmt(r.rate, 0) + " кг/м²");
    lines.push("  Площадь: " + fmt(r.area, 0) + " м²");
    lines.push("  Колонн: " + r.frames * 2 + " (шаг " + fmt(r.step, 1).replace(",0", "") + " м)");
    lines.push("");
    lines.push("Состав металла (ориентировочно):");
    r.groups.forEach(function (g) {
      lines.push("  " + g.label + ": " + fmt(g.mass, 1) + " т (" + g.detail + ")");
    });
    lines.push("");
    lines.push("ИТОГО металл: " + fmt(r.metalTotal, 1) + " т");
    if (r.storeys === 2) {
      lines.push("  в том числе: каркас " + fmt(r.tons, 1) + " т" +
        (r.floor.fit ? "; перекрытие 2-го этажа " + fmt(r.floorMetal, 1) + " т" : "; перекрытие не размещено"));
    }
    lines.push("Бетон плиты основания (справочно, не входит в металлоёмкость): " +
      fmt(r.concrete.massT, 0) + " т (" + fmt(r.concrete.volume, 1) + " м³, плита " +
      fmt(r.concrete.width, 2) + " × " + fmt(r.concrete.depth, 2) + " × " + fmt(r.concrete.thick, 2) + " м)");
    lines.push("");
    lines.push("Оценка предварительная, точность ±15 %. Не заменяет проектную документацию и расчёт по СП 16.13330, СП 20.13330.");
    return lines.join("\r\n");
  }

  if (el.dl) {
    el.dl.addEventListener("click", function () {
      if (!last) return;
      var blob = new Blob([summaryText(last)], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "metalloemkost-" + Math.round(last.L) + "x" + Math.round(last.B) + "x" + fmt(last.H, 1).replace(",", ".") + ".txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    });
  }

  if (el.send) {
    el.send.addEventListener("click", function () {
      if (!last) return;
      var r = last;
      var text = "Прошу уточнить металлоёмкость и стоимость каркаса.\n" +
        "Здание: " + fmt(r.L, 0) + " × " + fmt(r.B, 0) + " м, высота до низа балок " + fmt(r.H, 1) + " м, кровля " + (r.roof === "shed" ? "односкатная" : "двускатная") + ".\n" +
        "Этажность: " + (r.storeys === 2 ? "2 этажа, отметка пола второго этажа " + fmt(r.floor.top, 2) + " м" : "1 этаж") + ".\n" +
        "Снеговой район: " + fmt(r.snow, 1) + " кН/м²; ветровой: " + fmt(r.wind, 2) + " кПа; краны: " + (r.crane ? "есть" : "нет") + ".\n" +
        "Предварительная оценка металла: около " + fmt(r.metalTotal, 1) + " т" +
        (r.storeys === 2 && r.floor.fit ? " (каркас " + fmt(r.tons, 1) + " т + перекрытие 2-го этажа " + fmt(r.floorMetal, 1) + " т)" : "") + ".\n" +
        "Бетон плиты основания (справочно): " + fmt(r.concrete.massT, 0) + " т (" + fmt(r.concrete.volume, 1) + " м³).\n" +
        "Прошу подготовить расчёт по СП 16.13330 и СП 20.13330.";
      var comment = document.getElementById("comment");
      if (comment) {
        comment.value = text;
        comment.dispatchEvent(new Event("input", { bubbles: true }));
      }
      var req = document.getElementById("request");
      if (req) req.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () {
        var name = document.getElementById("name");
        if (name) name.focus();
      }, 600);
    });
  }

  /* ---------- 3D ---------- */
  var api = null;
  if (window.THREE) {
    api = initScene();
    if (api) window.STALPRO_BBOX_3D = api;
    else if (el.fallback) el.fallback.hidden = false;
  } else if (el.fallback) {
    el.fallback.hidden = false;
  }

  function initScene() {
    var THREE = window.THREE;
    var box = el.canvas;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      if (el.fallback) el.fallback.hidden = false;
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    box.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 8000);
    scene.add(new THREE.HemisphereLight(0xd4e6f5, 0x1a222b, 0.8));
    var sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(-60, 95, 50);
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0x8ab6dc, 0.4);
    fill.position.set(70, 40, -60);
    scene.add(fill);

    var root = new THREE.Group();
    scene.add(root);
    var ground = null;
    var groundGrid = null;
    var craneGroup = null, craneRange = { from: 0, to: 0 };
    var roofGroup = null, wallGroup = null;
    var floorGroup = null, foundationSlab = null, strutGroup = null;
    var strutData = [];

    var matCol = new THREE.MeshStandardMaterial({ color: 0x8db3cb, metalness: 0.45, roughness: 0.45 });
    var matRoof = new THREE.MeshStandardMaterial({ color: 0xb6d1e2, metalness: 0.4, roughness: 0.45 });
    var matBeam = new THREE.MeshStandardMaterial({ color: 0xa7c4d8, metalness: 0.5, roughness: 0.4 });
    var matPurlin = new THREE.MeshStandardMaterial({ color: 0x6f95ab, metalness: 0.4, roughness: 0.5 });
    var matGirt = new THREE.MeshStandardMaterial({ color: 0x5f8196, metalness: 0.35, roughness: 0.55 });
    var matSheet = new THREE.MeshStandardMaterial({ color: 0x9dbfd4, metalness: 0.45, roughness: 0.4, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    var matWall = new THREE.MeshStandardMaterial({ color: 0x9fb8ca, metalness: 0.35, roughness: 0.55, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    var matBrace = new THREE.LineBasicMaterial({ color: 0xf0b268, transparent: true, opacity: 0.85 });
    var matWeb = new THREE.LineBasicMaterial({ color: 0x8fb4cc, transparent: true, opacity: 0.8 });
    var matGround = new THREE.MeshStandardMaterial({ color: 0x151b21, roughness: 0.95, metalness: 0 });
    var matConcrete = new THREE.MeshStandardMaterial({ color: 0x807b74, roughness: 0.96, metalness: 0 });
    var matFloorSlab = new THREE.MeshStandardMaterial({
      color: 0x99938c, roughness: 0.93, metalness: 0, transparent: true, opacity: 0.6
    });
    var matCrane = new THREE.MeshStandardMaterial({ color: 0xffa726, metalness: 0.3, roughness: 0.45, transparent: true, opacity: 0.65, depthWrite: false });
    var matCraneSolid = new THREE.MeshStandardMaterial({ color: 0xffa726, metalness: 0.4, roughness: 0.4, transparent: true, opacity: 0.92 });

    var SLOPE = 0.2;
    var PURLIN_H = 0.14;
    var SHEET_T = 0.04;
    var OVERHANG = 0.35;
    var CHORD_D = 0.22;

    var cam = { theta: 0.72, phi: 0.62, radius: 90, target: new THREE.Vector3(0, 4, 0) };
    var userMoved = false;
    var startTime = performance.now();

    /* единая система отметок: низ конструкций -> верх прогонов -> подошва кровли */
    function rise(r, z) {
      var half = r.B / 2;
      if (r.roof === "shed") return (half - (r.shedDir || 1) * z) * SLOPE;
      return (half - Math.abs(z)) * SLOPE;
    }
    function beamDepth(r) { return Math.max(0.28, Math.min(0.7, r.B * 0.018)); }
    function frameDepth(r) { return r.isTruss ? CHORD_D : beamDepth(r); }
    function columnTop(r, z) { return r.H + rise(r, z); }
    function structTop(r, z) { return r.H + rise(r, z) + frameDepth(r); }
    function purlinTop(r, z) { return structTop(r, z) + PURLIN_H; }
    function sheetBottom(r, z) { return purlinTop(r, z); }
    function topY(r) {
      var ridge = r.roof === "gable" ? r.H + (r.B / 2) * SLOPE : r.H + r.B * SLOPE;
      return ridge + frameDepth(r) + PURLIN_H + SHEET_T + 0.4;
    }

    function addBox(w, h, d, x, y, z, mat, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      (parent || root).add(m);
      return m;
    }

    function addSlopedBeam(x, z0, y0, z1, y1, thick, depth, mat, parent) {
      var dz = z1 - z0, dy = y1 - y0;
      var len = Math.sqrt(dz * dz + dy * dy);
      var m = new THREE.Mesh(new THREE.BoxGeometry(thick, depth, len), mat);
      m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
      m.rotation.x = Math.atan2(-dy, dz);
      (parent || root).add(m);
      return m;
    }

    function addIBeam(x, z0, y0, z1, y1, depth, width, mat, parent) {
      var dz = z1 - z0, dy = y1 - y0;
      var len = Math.sqrt(dz * dz + dy * dy);
      var g = new THREE.Group();
      var fl = Math.max(0.045, depth * 0.1);
      var tw = Math.max(0.035, width * 0.16);
      var top = new THREE.Mesh(new THREE.BoxGeometry(width, fl, len), mat);
      top.position.y = depth / 2 - fl / 2;
      var bot = new THREE.Mesh(new THREE.BoxGeometry(width, fl, len), mat);
      bot.position.y = -depth / 2 + fl / 2;
      var web = new THREE.Mesh(new THREE.BoxGeometry(tw, depth - 2 * fl, len), mat);
      g.add(top); g.add(bot); g.add(web);
      g.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
      g.rotation.x = Math.atan2(-dy, dz);
      (parent || root).add(g);
      return g;
    }

    /* горизонтальная балка-двутавр вдоль оси X: x0..x1, центр по Y, координата Z */
    function addIBeamX(x0, x1, yCenter, z, depth, width, mat, parent) {
      var len = Math.abs(x1 - x0);
      var g = new THREE.Group();
      var fl = Math.max(0.04, depth * 0.1);
      var tw = Math.max(0.03, width * 0.16);
      var top = new THREE.Mesh(new THREE.BoxGeometry(len, fl, width), mat);
      top.position.y = depth / 2 - fl / 2;
      var bot = new THREE.Mesh(new THREE.BoxGeometry(len, fl, width), mat);
      bot.position.y = -depth / 2 + fl / 2;
      var web = new THREE.Mesh(new THREE.BoxGeometry(len, depth - 2 * fl, tw), mat);
      g.add(top); g.add(bot); g.add(web);
      g.position.set((x0 + x1) / 2, yCenter, z);
      (parent || root).add(g);
      return g;
    }

    function addTruss(r, x, half) {
      var isShed = r.roof === "shed";
      var yBottomCenter = r.H + 0.1;
      addBox(0.16, 0.2, r.B, x, yBottomCenter, 0, matBeam);
      var zA = -half, zB = half;
      if (isShed) {
        addSlopedBeam(x, zA, structTop(r, zA) - CHORD_D / 2, zB, structTop(r, zB) - CHORD_D / 2, 0.16, CHORD_D, matBeam);
      } else {
        addSlopedBeam(x, -half, structTop(r, -half) - CHORD_D / 2, 0, structTop(r, 0) - CHORD_D / 2, 0.16, CHORD_D, matBeam);
        addSlopedBeam(x, half, structTop(r, half) - CHORD_D / 2, 0, structTop(r, 0) - CHORD_D / 2, 0.16, CHORD_D, matBeam);
      }
      var pos = [];
      var n = Math.max(6, Math.round(r.B / 2.2));
      for (var k = 0; k <= n; k++) {
        var z = -half + (k / n) * r.B;
        var yT = structTop(r, z) - CHORD_D / 2;
        var yB = yBottomCenter;
        if (k > 0 && k < n) pos.push(x, yB, z, x, yT, z);
        if (k < n) {
          var z2 = -half + ((k + 1) / n) * r.B;
          var yT2 = structTop(r, z2) - CHORD_D / 2;
          if (k % 2 === 0) pos.push(x, yB, z, x, yT2, z2);
          else pos.push(x, yT, z, x, yB, z2);
        }
      }
      var lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      root.add(new THREE.LineSegments(lg, matWeb));
    }

    function dispose() {
      while (root.children.length) {
        var c = root.children.pop();
        if (c.geometry) c.geometry.dispose();
        if (c.traverse) c.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      }
      craneGroup = null; roofGroup = null; wallGroup = null;
      floorGroup = null; foundationSlab = null; strutGroup = null; strutData = [];
    }

    function build(r) {
      dispose();
      var L = r.L, B = r.B, H = r.H, half = B / 2;
      var frames = r.frames, step = r.step;
      var isTruss = B > 24;
      var hasFloor = !!(r.floor && r.floor.on && r.floor.fit);
      var xAt = function (i) { return -L / 2 + i * (L / (frames - 1)); };

      if (!ground) {
        var gg = new THREE.PlaneGeometry(600, 600);
        ground = new THREE.Mesh(gg, matGround);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -SLAB_T - 0.03;
        scene.add(ground);
        groundGrid = new THREE.GridHelper(600, 100, 0x24313c, 0x1b252e);
        groundGrid.position.y = -SLAB_T - 0.02;
        scene.add(groundGrid);
      }

      /* бетонная плита пола по грунту: верх на 0,000, толщина отложена вниз */
      var slabGeo = new THREE.BoxGeometry(r.concrete.width, r.concrete.thick, r.concrete.depth);
      foundationSlab = new THREE.Mesh(slabGeo, matConcrete);
      foundationSlab.position.set(0, -r.concrete.thick / 2, 0);
      foundationSlab.name = "foundationSlab";
      root.add(foundationSlab);

      var cs = 0.34;
      var d = beamDepth(r);

      for (var i = 0; i < frames; i++) {
        var x = xAt(i);
        var yL = columnTop(r, -half);
        var yR = columnTop(r, half);
        addBox(cs, yL, cs, x, yL / 2, -half, matCol);
        addBox(cs, yR, cs, x, yR / 2, half, matCol);

        if (isTruss) {
          addTruss(r, x, half);
        } else if (r.roof === "gable") {
          addIBeam(x, -half, columnTop(r, -half) + d / 2, 0, columnTop(r, 0) + d / 2, d, 0.22, matBeam);
          addIBeam(x, half, columnTop(r, half) + d / 2, 0, columnTop(r, 0) + d / 2, d, 0.22, matBeam);
        } else {
          addIBeam(x, -half, columnTop(r, -half) + d / 2, half, columnTop(r, half) + d / 2, d, 0.22, matBeam);
        }
      }

      /* межэтажное перекрытие второго этажа */
      if (hasFloor) {
        var fTop = r.floor.top, fSlabT = r.floor.slabT, fSecH = r.floor.secH, fMainH = r.floor.mainH;
        floorGroup = new THREE.Group();
        floorGroup.name = "floorGroup";
        root.add(floorGroup);

        var fSlab = new THREE.Mesh(new THREE.BoxGeometry(L, fSlabT, B), matFloorSlab);
        fSlab.position.set(0, fTop - fSlabT / 2, 0);
        fSlab.name = "floorSlab";
        floorGroup.add(fSlab);

        for (var fmi = 0; fmi < frames; fmi++) {
          var mainBeam = addIBeam(xAt(fmi), -half, r.floor.mainCenter, half, r.floor.mainCenter, fMainH, 0.22, matBeam, floorGroup);
          mainBeam.name = "floorMainBeam";
        }
        var secCenter = r.floor.secTop - fSecH / 2;
        r.floor.secZ.forEach(function (fz2) {
          var secBeam = addIBeamX(-L / 2, L / 2, secCenter, fz2, fSecH, 0.14, matPurlin, floorGroup);
          secBeam.name = "floorSecondaryBeam";
        });
      }

      /* прогоны — на верхней поверхности балок/ферм */
      var spacing = 1.5;
      if (r.roof === "gable") {
        var nSide = Math.max(2, Math.round(half / spacing));
        for (var s = 0; s < 2; s++) {
          for (var k = 1; k <= nSide; k++) {
            var z = (s === 0 ? -1 : 1) * (half - (k / nSide) * half);
            if (Math.abs(z) < 0.3) continue;
            addBox(L, PURLIN_H, 0.14, 0, purlinTop(r, z) - PURLIN_H / 2, z, matPurlin);
          }
        }
      } else {
        var nP = Math.max(3, Math.round(B / spacing));
        for (var k2 = 1; k2 < nP; k2++) {
          var z2 = -half + (k2 / nP) * B;
          addBox(L, PURLIN_H, 0.14, 0, purlinTop(r, z2) - PURLIN_H / 2, z2, matPurlin);
        }
      }

      /* кровля: слой «Кровля» */
      roofGroup = new THREE.Group();
      root.add(roofGroup);
      var ov = OVERHANG;
      var sx = L + 2 * ov;
      if (r.roof === "gable") {
        addSlopedBeam(0, -(half + ov), sheetBottom(r, -(half + ov)) + SHEET_T / 2, 0, sheetBottom(r, 0) + SHEET_T / 2, sx, SHEET_T, matSheet, roofGroup);
        addSlopedBeam(0, (half + ov), sheetBottom(r, (half + ov)) + SHEET_T / 2, 0, sheetBottom(r, 0) + SHEET_T / 2, sx, SHEET_T, matSheet, roofGroup);
        addBox(sx, 0.07, 0.46, 0, sheetBottom(r, 0) + SHEET_T + 0.04, 0, matSheet, roofGroup);
      } else {
        var yA = sheetBottom(r, -(half + ov)) + SHEET_T / 2;
        var yB = sheetBottom(r, (half + ov)) + SHEET_T / 2;
        addSlopedBeam(0, -(half + ov), yA, half + ov, yB, sx, SHEET_T, matSheet, roofGroup);
      }

      /* наружная обшивка: слой «Наружные стены» */
      wallGroup = new THREE.Group();
      root.add(wallGroup);
      var zWall = half + 0.02;
      [-1, 1].forEach(function (side) {
        var zz = side * zWall;
        var hW = Math.max(0, sheetBottom(r, zz));
        var pg = new THREE.PlaneGeometry(L + 2 * ov, hW);
        var wall = new THREE.Mesh(pg, matWall);
        wall.position.set(0, hW / 2, zz);
        wallGroup.add(wall);
      });
      [-1, 1].forEach(function (side) {
        var shape = new THREE.Shape();
        var hTopL = sheetBottom(r, -zWall);
        var hTopR = sheetBottom(r, zWall);
        shape.moveTo(-half, 0);
        shape.lineTo(half, 0);
        shape.lineTo(half, hTopR);
        if (r.roof === "gable") {
          shape.lineTo(0, sheetBottom(r, 0));
        }
        shape.lineTo(-half, hTopL);
        shape.closePath();
        var sg = new THREE.ShapeGeometry(shape);
        var endWall = new THREE.Mesh(sg, matWall);
        endWall.rotation.y = -Math.PI / 2;
        endWall.position.x = side * (L / 2 + 0.02);
        wallGroup.add(endWall);
      });

      /* стеновые ригели */
      var ridge = r.roof === "gable" ? H + half * SLOPE : H + B * SLOPE;
      var nGirts = Math.max(2, Math.floor((Math.min(H, ridge) - 1.2) / 1.8));
      for (var g = 1; g <= nGirts; g++) {
        var gy = 0.8 + g * 1.6;
        addBox(L, 0.1, 0.12, 0, gy, -half - 0.02, matGirt);
        if (gy < columnTop(r, half)) addBox(L, 0.1, 0.12, 0, gy, half + 0.02, matGirt);
      }

      /* торцевые стойки фахверка */
      var nEnd = Math.max(2, Math.round(B / 3));
      [-1, 1].forEach(function (sx2) {
        for (var e = 1; e < nEnd; e++) {
          var ez = -half + (e / nEnd) * B;
          var eh = sheetBottom(r, ez);
          addBox(0.16, eh, 0.16, sx2 * L / 2, eh / 2, ez, matCol);
        }
      });

      /* ---------- узлы каркаса: колонны и точки на верхнем поясе/стропилах ---------- */
      function roofLineY(z) { return structTop(r, z) - frameDepth(r) / 2; }

      var nodes = Object.create(null);
      var nodeList = [];
      function N(id, x, y, z) {
        var v = new THREE.Vector3(x, y, z);
        nodes[id] = v;
        nodeList.push(v);
        return id;
      }
      for (var ni = 0; ni < frames; ni++) {
        var nx = xAt(ni);
        [-1, 1].forEach(function (side) {
          var nz = side * half;
          N("ct" + ni + (side > 0 ? "R" : "L"), nx, columnTop(r, nz), nz);
          N("cb" + ni + (side > 0 ? "R" : "L"), nx, 0.35, nz);
          if (hasFloor) {
            N("mf" + ni + (side > 0 ? "R" : "L"), nx, r.floor.mainCenter, nz);
          }
        });
      }
      function roofNode(i, z, tag) {
        var id = "rf" + i + "_" + tag + "_" + z.toFixed(3);
        if (!nodes[id]) N(id, xAt(i), roofLineY(z), z);
        return id;
      }

      /* ---------- связи и распорки: каждый стержень — между двумя узлами ---------- */
      var members = [];
      var keys = Object.create(null);
      var dupCount = 0;
      var degeneratePanels = 0;
      var nodesUsed = Object.create(null);
      function addMember(aId, bId) {
        if (!nodes[aId] || !nodes[bId] || aId === bId) return;
        var key = aId < bId ? aId + "|" + bId : bId + "|" + aId;
        if (keys[key]) { dupCount++; return; }
        keys[key] = true;
        nodesUsed[aId] = true; nodesUsed[bId] = true;
        members.push([aId, bId]);
      }

      /* связевые интервалы: две соседние фактические рамы (первый и последний) */
      var braceBays = [];
      if (frames >= 2) {
        braceBays.push(0);
        if (frames - 2 >= 1) braceBays.push(frames - 2);
      }

      /* вертикальные связи по колоннам обоих фасадов */
      [-1, 1].forEach(function (side) {
        var sfx = side > 0 ? "R" : "L";
        braceBays.forEach(function (i) {
          var j = i + 1;
          if (hasFloor) {
            /* двухэтажный каркас: ярусы связей разбиты узлом на уровне перекрытия */
            addMember("cb" + i + sfx, "mf" + j + sfx);
            addMember("mf" + i + sfx, "cb" + j + sfx);
            addMember("mf" + i + sfx, "ct" + j + sfx);
            addMember("ct" + i + sfx, "mf" + j + sfx);
          } else {
            addMember("cb" + i + sfx, "ct" + j + sfx);
            addMember("ct" + i + sfx, "cb" + j + sfx);
          }
        });
      });

      /* связи покрытия: панель = 2 соседние рамы x 2 точки вдоль ската */
      var panels = 0;
      function addRoofPanel(i, j, z1, z2, tag) {
        var width = Math.abs(z2 - z1);
        var len = Math.abs(xAt(j) - xAt(i));
        if (width < 1e-6 || len < 1e-6) degeneratePanels++;
        panels++;
        var a1 = roofNode(i, z1, tag), a2 = roofNode(i, z2, tag);
        var b1 = roofNode(j, z1, tag), b2 = roofNode(j, z2, tag);
        addMember(a1, b2);
        addMember(a2, b1);
      }
      if (r.roof === "gable") {
        [-1, 1].forEach(function (side) {
          braceBays.forEach(function (i) {
            addRoofPanel(i, i + 1, side * half * 0.32, side * half * 0.78, "g" + side);
          });
        });
      } else {
        braceBays.forEach(function (i) {
          addRoofPanel(i, i + 1, -half * 0.5, half * 0.5, "s");
        });
      }

      /* продольные балки-распорки по верху колонн обоих фасадов.
         Это самостоятельная геометрия корневого уровня: она не входит ни в слой кровли,
         ни в слой наружных стен и не зависит от их видимости. */
      strutGroup = new THREE.Group();
      strutGroup.name = "strutGroup";
      root.add(strutGroup);
      var strutDepth = 0.20;
      if (frames >= 2) {
        for (var si = 0; si < frames - 1; si++) {
          [-1, 1].forEach(function (side) {
            var sfx = side > 0 ? "R" : "L";
            var z = side * half;
            var yTop = columnTop(r, z);           /* фактическая отметка верха колонны этой рамы */
            var len = Math.abs(xAt(si + 1) - xAt(si));
            if (len > 1e-6) {
              var strut = addIBeamX(xAt(si), xAt(si + 1), yTop - strutDepth / 2, z, strutDepth, 0.16, matBeam, strutGroup);
              strut.name = "strut" + sfx + "_" + si;
              strutData.push({
                side: sfx, index: si, x0: xAt(si), x1: xAt(si + 1),
                yTop: yTop, yCenter: yTop - strutDepth / 2, z: z
              });
            }
          });
        }
      }

      /* стержни связей */
      var bpos = [];
      members.forEach(function (pair) {
        var p1 = nodes[pair[0]], p2 = nodes[pair[1]];
        bpos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      });
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(bpos, 3));
      var braceObj = new THREE.LineSegments(bg, matBrace);
      braceObj.name = "braces";
      root.add(braceObj);

      /* аудит: отклонение концов связей от узлов, дубли, вырожденные панели */
      var endDev = 0;
      for (var ei = 0; ei < bpos.length; ei += 3) {
        var best = 1e9;
        for (var nj = 0; nj < nodeList.length; nj++) {
          var d = Math.hypot(bpos[ei] - nodeList[nj].x, bpos[ei + 1] - nodeList[nj].y, bpos[ei + 2] - nodeList[nj].z);
          if (d < best) best = d;
        }
        if (best > 1e-6) endDev++;
      }
      var sig = 0;
      for (var sk = 0; sk < bpos.length; sk++) sig += bpos[sk] * (sk + 1);
      window.__bboxAudit = {
        frames: frames,
        columns: frames * 2,
        members: members.length,
        endDeviations: endDev,
        duplicates: dupCount,
        panels: panels,
        degeneratePanels: degeneratePanels,
        struts: strutData.length,
        strutsLeft: strutData.filter(function (s) { return s.side === "L"; }).length,
        strutsRight: strutData.filter(function (s) { return s.side === "R"; }).length,
        strutData: strutData.map(function (s) {
          return { side: s.side, index: s.index, x0: s.x0, x1: s.x1, yTop: s.yTop, z: s.z };
        }),
        slab: {
          top: 0, thickness: r.concrete.thick, width: r.concrete.width, depth: r.concrete.depth,
          volume: r.concrete.volume, massT: r.concrete.massT
        },
        floor: {
          on: hasFloor, requested: r.storeys === 2, top: hasFloor ? r.floor.top : null,
          thickness: FLOOR_SLAB_T, mainH: r.floor.mainH, secH: r.floor.secH,
          mainBeams: hasFloor ? frames : 0, secondaryBeams: hasFloor ? r.floor.secCount : 0,
          baseMetal: r.tons, extraMetal: r.floorMetal, totalMetal: r.metalTotal, message: r.floor.message,
          min: r.floor.minLevel, max: r.floor.maxLevel, fit: r.floor.fit
        },
        layers: { roof: layers.roof, walls: layers.walls },
        signature: Math.round(sig * 100) / 100
      };

      /* подкрановые консоли, балки и мост крана */
      if (r.crane > 0) {
        var yCraneRail = Math.min(H - 1.2, Math.max(3.2, H - 2.4));
        var zRail = half - 0.42;
        for (var c = 0; c < frames; c++) {
          var cx = -L / 2 + c * (L / (frames - 1));
          [-1, 1].forEach(function (side) {
            var zz = side * half;
            var dir = side > 0 ? -1 : 1;
            addBox(0.34, 0.36, 0.9, cx, yCraneRail - 0.45, zz + dir * 0.42, matPurlin);
            addBox(0.2, 0.2, 0.75, cx, yCraneRail - 0.85, zz + dir * 0.34, matGirt);
          });
        }
        [-1, 1].forEach(function (side) {
          addBox(L, 0.5, 0.28, 0, yCraneRail + 0.25, side * zRail, matBeam);
        });

        craneGroup = new THREE.Group();
        var span = (zRail - 0.15) * 2;
        [-0.55, 0.55].forEach(function (off) {
          var gd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, span), matCraneSolid);
          gd.position.set(off, yCraneRail + 1.15, 0);
          craneGroup.add(gd);
        });
        [-1, 1].forEach(function (side) {
          var eb = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 0.5), matCraneSolid);
          eb.position.set(0, yCraneRail + 0.72, side * span / 2);
          craneGroup.add(eb);
        });
        var troll = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.2), matCrane);
        troll.position.set(0, yCraneRail + 1.78, 0);
        craneGroup.add(troll);
        var rope = new THREE.Mesh(new THREE.BoxGeometry(0.06, yCraneRail * 0.75, 0.06), matCraneSolid);
        rope.position.set(0, yCraneRail + 1.5 - yCraneRail * 0.375, 0);
        craneGroup.add(rope);
        var hook = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), matCraneSolid);
        hook.position.set(0, yCraneRail * 0.5, 0);
        craneGroup.add(hook);
        root.add(craneGroup);
        craneRange.from = -L / 2 + 2.2;
        craneRange.to = L / 2 - 2.2;
      }

      applyVisibility();
      cam.target.set(0, topY(r) * 0.42, 0);
      if (!userMoved) fitCamera(L, B, topY(r));
      resize();
    }

    function applyVisibility() {
      if (roofGroup) roofGroup.visible = !!layers.roof;
      if (wallGroup) wallGroup.visible = !!layers.walls;
    }

    function fitCamera(L, B, T) {
      var R = 0.5 * Math.sqrt(L * L + B * B + T * T);
      var vHalf = camera.fov * Math.PI / 360;
      var hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
      cam.radius = R / Math.sin(Math.min(vHalf, hHalf)) * 0.9;
      setCam();
    }

    function setCam() {
      var rr = cam.radius;
      camera.position.set(
        cam.target.x + rr * Math.sin(cam.phi) * Math.cos(cam.theta),
        cam.target.y + rr * Math.cos(cam.phi),
        cam.target.z + rr * Math.sin(cam.phi) * Math.sin(cam.theta)
      );
      camera.lookAt(cam.target);
    }

    function resize() {
      var w = box.clientWidth || 640, h = box.clientHeight || 380;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    var drag = false, lx = 0, ly = 0;
    box.addEventListener("pointerdown", function (e) {
      drag = true; lx = e.clientX; ly = e.clientY;
      userMoved = true;
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      cam.theta -= (e.clientX - lx) * 0.006;
      cam.phi = Math.max(0.12, Math.min(1.52, cam.phi - (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY;
      setCam();
    });
    box.addEventListener("pointerup", function (e) {
      drag = false;
      if (box.hasPointerCapture && box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
    });
    box.addEventListener("pointercancel", function () { drag = false; });
    box.addEventListener("wheel", function (e) {
      e.preventDefault();
      userMoved = true;
      cam.radius = Math.max(8, Math.min(3000, cam.radius * (e.deltaY > 0 ? 1.12 : 0.89)));
      setCam();
    }, { passive: false });
    if (el.reset) {
      el.reset.addEventListener("click", function () {
        userMoved = false;
        cam.theta = 0.72; cam.phi = 0.62;
        if (last) fitCamera(last.L, last.B, topY(last));
        setCam();
      });
    }

    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(box);
    else window.addEventListener("resize", resize);

    function setCamera(x, y, z, tx, ty, tz) {
      userMoved = true;
      cam.target.set(tx || 0, ty || 0, tz || 0);
      camera.position.set(x, y, z);
      camera.lookAt(cam.target);
      var dx = x - cam.target.x, dy = y - cam.target.y, dz = z - cam.target.z;
      cam.radius = Math.sqrt(dx * dx + dy * dy + dz * dz) || cam.radius;
      cam.phi = Math.acos(Math.max(-1, Math.min(1, dy / cam.radius)));
      cam.theta = Math.atan2(dz, dx);
      setCam();
    }

    (function loop(now) {
      if (craneGroup) {
        var t = ((now || performance.now()) - startTime) / 1000;
        var spanX = craneRange.to - craneRange.from;
        var pos = craneRange.from + (Math.sin(t * 0.35) * 0.5 + 0.5) * spanX;
        craneGroup.position.x = pos;
      }
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    })();

    return {
      update: function (r) { build(r); },
      setLayers: function (l) { layers.roof = !!l.roof; layers.walls = !!l.walls; applyVisibility(); },
      setCamera: setCamera,
      getDebug: function () {
        function vis(o) {
          while (o) { if (!o.visible) return false; o = o.parent; }
          return true;
        }
        var dbg = {
          layers: { roof: !!(roofGroup && roofGroup.visible), walls: !!(wallGroup && wallGroup.visible) },
          foundation: null, floor: null, struts: null
        };
        if (foundationSlab) {
          var p = foundationSlab.geometry.parameters;
          dbg.foundation = {
            visible: vis(foundationSlab), name: foundationSlab.name,
            top: foundationSlab.position.y + p.height / 2, thickness: p.height,
            width: p.width, depth: p.depth
          };
        }
        if (strutGroup) {
          var left = 0, right = 0;
          strutGroup.children.forEach(function (c) {
            if (c.name.indexOf("strutL_") === 0) left++;
            if (c.name.indexOf("strutR_") === 0) right++;
          });
          dbg.struts = { visible: vis(strutGroup), total: strutGroup.children.length, left: left, right: right };
        }
        if (floorGroup) {
          var mainCount = 0, secCount = 0, hasSlab = false;
          floorGroup.children.forEach(function (c) {
            if (c.name === "floorMainBeam") mainCount++;
            if (c.name === "floorSecondaryBeam") secCount++;
            if (c.name === "floorSlab") hasSlab = true;
          });
          dbg.floor = {
            visible: vis(floorGroup), children: floorGroup.children.length,
            mainBeams: mainCount, secondaryBeams: secCount, slab: hasSlab
          };
        }
        return dbg;
      }
    };
  }

  ["len", "wid", "hgt", "snow", "wind", "crane", "roof", "sheddir"].forEach(function (k) {
    if (!el[k]) return;
    el[k].addEventListener("input", update);
    el[k].addEventListener("change", update);
  });
  if (el.floorRadios) {
    Array.prototype.forEach.call(el.floorRadios, function (rad) {
      rad.addEventListener("change", update);
    });
  }
  if (el.floorLevel) {
    el.floorLevel.addEventListener("input", update);
    el.floorLevel.addEventListener("change", update);
  }

  update();
  applyLayers();
})();
