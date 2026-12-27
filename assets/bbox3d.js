/* Металлоёмкость здания: 3D-каркас со скатной кровлей + разбивка массы (по модели удельного расхода) */
(function () {
  "use strict";
  var host = document.getElementById("cap3d");
  if (!host) return;
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    len: $("cap-length"), wid: $("cap-width"), hgt: $("cap-height"),
    snow: $("cap-snow"), wind: $("cap-wind"), crane: $("cap-crane"), roof: $("cap-roof"),
    tons: $("cap-tons"), canvas: $("cap-canvas"), list: $("cap-list"),
    dl: $("cap-download"), send: $("cap-send"), reset: $("cap-reset"), fallback: $("cap-fallback")
  };
  if (!el.len || !el.canvas) return;

  var SHARE = {
    gable: { cols: 0.20, roof: 0.42, purlin: 0.14, brace: 0.10, other: 0.14 },
    shed:  { cols: 0.19, roof: 0.43, purlin: 0.14, brace: 0.10, other: 0.14 },
    crane: { cols: 0.25, roof: 0.37, purlin: 0.14, brace: 0.10, other: 0.14 }
  };

  function fmt(n, d) {
    return n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function val(x) { return Math.max(0, parseFloat(x.value) || 0); }

  function params() {
    var B = val(el.wid), L = val(el.len), H = val(el.hgt);
    var crane = val(el.crane);
    var roof = el.roof ? el.roof.value : "gable";
    var area = L * B;
    var rate = 26 + 0.6 * B + 6.0 * val(el.snow) + 4.0 * val(el.wind) * H + crane;
    var tons = area * rate / 1000;
    var step = B <= 12 ? 6 : (B <= 24 ? 6 : 12);
    var frames = Math.max(2, Math.round(L / step) + 1);
    var share = crane > 0 ? SHARE.crane : SHARE[roof];
    var groups = [
      { key: "cols", label: "Колонны", share: share.cols, mass: tons * share.cols, detail: "основные колонны каркаса · " + (frames * 2) + " шт" },
      { key: "roof", label: roof === "shed" ? "Ригели односкатной кровли" : "Фермы и ригели кровли", share: share.roof, mass: tons * share.roof, detail: (roof === "shed" ? "односкатная кровля" : "двускатная кровля") + " · " + frames + " рам" },
      { key: "purlin", label: "Прогоны и связи покрытия", share: share.purlin, mass: tons * share.purlin, detail: "прогоны кровли по скатам" },
      { key: "brace", label: "Связи, фахверк", share: share.brace, mass: tons * share.brace, detail: "вертикальные и горизонтальные связи, торцевые стойки" },
      { key: "other", label: "Прочее", share: share.other, mass: tons * share.other, detail: "фасонки, закладные, болты, монтажные детали" }
    ];
    return {
      L: L, B: B, H: H, snow: val(el.snow), wind: val(el.wind), crane: crane,
      roof: roof, area: area, rate: rate, tons: tons, step: step, frames: frames, groups: groups
    };
  }

  var last = null;

  function renderList(r) {
    el.list.innerHTML = "";
    r.groups.forEach(function (g) {
      var li = document.createElement("li");
      li.innerHTML = '<span class="fgroup__name">' + g.label + '</span>' +
        '<b class="fgroup__mass">' + fmt(g.mass, 1) + ' т</b>' +
        '<em class="fgroup__detail">' + g.detail + '</em>';
      el.list.appendChild(li);
    });
  }

  function update() {
    var r = params();
    last = r;
    renderList(r);
    if (window.STALPRO_BBOX_3D) window.STALPRO_BBOX_3D.update(r);
  }

  function summaryText(r) {
    var lines = [];
    lines.push("СтальПРО — предварительная оценка металлоёмкости здания");
    lines.push("Дата: " + new Date().toLocaleString("ru-RU"));
    lines.push("");
    lines.push("Параметры:");
    lines.push("  Длина: " + fmt(r.L, 1) + " м");
    lines.push("  Пролёт: " + fmt(r.B, 1) + " м");
    lines.push("  Высота до низа балок: " + fmt(r.H, 1) + " м");
    lines.push("  Кровля: " + (r.roof === "shed" ? "односкатная" : "двускатная"));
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
    lines.push("ИТОГО: " + fmt(r.tons, 1) + " т");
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
        "Здание: " + fmt(r.L, 0) + " × " + fmt(r.B, 0) + " м, высота " + fmt(r.H, 1) + " м, кровля " + (r.roof === "shed" ? "односкатная" : "двускатная") + ".\n" +
        "Снеговой район: " + fmt(r.snow, 1) + " кН/м²; ветровой: " + fmt(r.wind, 2) + " кПа; краны: " + (r.crane ? "есть" : "нет") + ".\n" +
        "Предварительная оценка: около " + fmt(r.tons, 1) + " т (" + fmt(r.rate, 0) + " кг/м²).\n" +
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
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 6000);
    scene.add(new THREE.HemisphereLight(0xcfe4f5, 0x1a222b, 0.75));
    var sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(-60, 95, 50);
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0x8ab6dc, 0.4);
    fill.position.set(70, 40, -60);
    scene.add(fill);

    var root = new THREE.Group();
    scene.add(root);
    var ground = null;

    var matCol = new THREE.MeshStandardMaterial({ color: 0x8db3cb, metalness: 0.45, roughness: 0.45 });
    var matRoof = new THREE.MeshStandardMaterial({ color: 0xb6d1e2, metalness: 0.4, roughness: 0.45 });
    var matPurlin = new THREE.MeshStandardMaterial({ color: 0x6f95ab, metalness: 0.4, roughness: 0.5 });
    var matGirt = new THREE.MeshStandardMaterial({ color: 0x5f8196, metalness: 0.35, roughness: 0.55 });
    var matSheet = new THREE.MeshStandardMaterial({ color: 0xa9c6d8, metalness: 0.5, roughness: 0.35, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    var matBrace = new THREE.LineBasicMaterial({ color: 0xf0b268, transparent: true, opacity: 0.85 });
    var matGround = new THREE.MeshStandardMaterial({ color: 0x151b21, roughness: 0.95, metalness: 0 });

    var cam = { theta: 0.72, phi: 1.05, radius: 90, target: new THREE.Vector3(0, 4, 0) };
    var SLOPE = 0.15;

    function roofY(r, z) {
      var half = r.B / 2;
      if (r.roof === "shed") return r.H + (half - z) * SLOPE;
      return r.H + (half - Math.abs(z)) * SLOPE;
    }

    function addBox(w, h, d, x, y, z, mat, rx) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      root.add(m);
      return m;
    }

    function addSlopedBeam(x, z0, y0, z1, y1, thick, depth, mat) {
      var dz = z1 - z0, dy = y1 - y0;
      var len = Math.sqrt(dz * dz + dy * dy);
      var m = new THREE.Mesh(new THREE.BoxGeometry(thick, depth, len), mat);
      m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
      m.rotation.x = Math.atan2(dy, dz);
      root.add(m);
      return m;
    }

    function dispose() {
      while (root.children.length) {
        var c = root.children.pop();
        if (c.geometry) c.geometry.dispose();
      }
    }

    function build(r) {
      dispose();
      var L = r.L, B = r.B, H = r.H, half = B / 2;
      var frames = r.frames;
      var step = r.step;
      var ridge = r.roof === "gable" ? H + half * SLOPE : H + B * SLOPE;
      var topY = ridge + 0.6;

      // земля
      if (!ground) {
        var gg = new THREE.PlaneGeometry(Math.max(160, L * 3), Math.max(160, B * 3));
        ground = new THREE.Mesh(gg, matGround);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.02;
        scene.add(ground);
        var grid = new THREE.GridHelper(Math.max(160, L * 3), 40, 0x24313c, 0x1b252e);
        grid.position.y = 0;
        scene.add(grid);
      }

      var cs = 0.34;

      for (var i = 0; i < frames; i++) {
        var x = -L / 2 + i * (L / (frames - 1));
        var yLeft = roofY(r, -half);
        var yRight = roofY(r, half);
        // колонны
        addBox(cs, yLeft, cs, x, yLeft / 2, -half, matCol);
        addBox(cs, yRight, cs, x, yRight / 2, half, matCol);

        if (r.roof === "gable") {
          addSlopedBeam(x, -half, H, 0, H + half * SLOPE, 0.18, 0.34, matRoof);
          addSlopedBeam(x, half, H, 0, H + half * SLOPE, 0.18, 0.34, matRoof);
          // стойка в коньке
          addBox(0.14, half * SLOPE, 0.14, x, H + half * SLOPE / 2, 0, matPurlin);
        } else {
          addSlopedBeam(x, -half, H + B * SLOPE, half, H, 0.18, 0.36, matRoof);
        }
      }
      // коньковый прогон
      if (r.roof === "gable") addBox(L, 0.16, 0.18, 0, H + half * SLOPE + 0.16, 0, matPurlin);

      // прогоны по скатам
      var spacing = 1.5;
      if (r.roof === "gable") {
        var nSide = Math.max(2, Math.round(half / spacing));
        for (var s = 0; s < 2; s++) {
          for (var k = 1; k <= nSide; k++) {
            var z = (s === 0 ? -1 : 1) * (half - (k / nSide) * half);
            if (Math.abs(z) < 0.3) continue;
            var y = roofY(r, z) + 0.1;
            addBox(L, 0.12, 0.14, 0, y, z, matPurlin);
          }
        }
      } else {
        var nP = Math.max(3, Math.round(B / spacing));
        for (var k2 = 1; k2 < nP; k2++) {
          var z2 = -half + (k2 / nP) * B;
          addBox(L, 0.12, 0.14, 0, roofY(r, z2) + 0.1, z2, matPurlin);
        }
      }

      // кровля (полупрозрачные скаты)
      if (r.roof === "gable") {
        addSlopedBeam(0, -half, H + 0.36, 0, H + half * SLOPE + 0.36, L, 0.05, matSheet);
        addSlopedBeam(0, half, H + 0.36, 0, H + half * SLOPE + 0.36, L, 0.05, matSheet);
      } else {
        addSlopedBeam(0, -half, H + B * SLOPE + 0.36, half, H + 0.36, L, 0.05, matSheet);
      }

      // стеновые ригели (фахверк боковых стен)
      var nGirts = Math.max(2, Math.floor((Math.min(H, ridge) - 1.2) / 1.8));
      for (var g = 1; g <= nGirts; g++) {
        var gy = 0.8 + g * 1.6;
        addBox(L, 0.1, 0.12, 0, gy, -half - 0.02, matGirt);
        if (gy < roofY(r, half)) addBox(L, 0.1, 0.12, 0, gy, half + 0.02, matGirt);
      }

      // торцевые стойки фахверка
      var nEnd = Math.max(2, Math.round(B / 3));
      [-1, 1].forEach(function (sx) {
        for (var e = 1; e < nEnd; e++) {
          var ez = -half + (e / nEnd) * B;
          var eh = roofY(r, ez);
          addBox(0.16, eh, 0.16, sx * L / 2, eh / 2, ez, matCol);
        }
      });

      // связи (в крайних ячейках)
      var br = [];
      var bays = Math.max(1, Math.min(2, frames - 1));
      for (var b = 0; b < bays; b++) {
        var xa = -L / 2 + b * step;
        var xb = xa + step;
        br.push(xa, 0.3, -half - 0.02, xb, Math.min(H, roofY(r, -half)) - 0.4, -half - 0.02);
        br.push(xb, 0.3, -half - 0.02, xa, Math.min(H, roofY(r, -half)) - 0.4, -half - 0.02);
        br.push(-xa * 1, 0.3, half + 0.02, -xb, Math.min(H, roofY(r, half)) - 0.4, half + 0.02);
        br.push(-xb, 0.3, half + 0.02, -xa, Math.min(H, roofY(r, half)) - 0.4, half + 0.02);
        if (r.roof === "gable") {
          br.push(xa, H + 0.4, -half, xb, H + 0.4 + half * SLOPE, 0);
          br.push(xb, H + 0.4, -half, xa, H + half * SLOPE, 0);
          br.push(xa, H + 0.4, half, xb, H + half * SLOPE, 0);
          br.push(xb, H + 0.4, half, xa, H + half * SLOPE, 0);
        } else {
          br.push(xa, H + 0.4, -half, xb, H + B * SLOPE + 0.4, -half);
          br.push(xb, H + 0.4, half, xa, H + 0.4, half);
        }
      }
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(br, 3));
      root.add(new THREE.LineSegments(bg, matBrace));

      cam.target.set(0, (H + topY) * 0.46, 0);
      fitCamera(L, B, topY);
      resize();
    }

    function fitCamera(L, B, T) {
      var R = 0.5 * Math.sqrt(L * L + B * B + T * T);
      var vHalf = camera.fov * Math.PI / 360;
      var hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
      cam.radius = R / Math.sin(Math.min(vHalf, hHalf)) * 0.84;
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
      if (last) fitCamera(last.L, last.B, last.H + (last.roof === "gable" ? last.B / 2 * SLOPE : last.B * SLOPE) + 0.8);
    }

    var drag = false, lx = 0, ly = 0;
    box.addEventListener("pointerdown", function (e) {
      drag = true; lx = e.clientX; ly = e.clientY;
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
      cam.radius = Math.max(8, Math.min(3000, cam.radius * (e.deltaY > 0 ? 1.12 : 0.89)));
      setCam();
    }, { passive: false });
    if (el.reset) {
      el.reset.addEventListener("click", function () {
        cam.theta = 0.72; cam.phi = 1.05;
        if (last) fitCamera(last.L, last.B, last.H + (last.roof === "gable" ? last.B / 2 * SLOPE : last.B * SLOPE) + 0.8);
        setCam();
      });
    }

    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(box);
    else window.addEventListener("resize", resize);

    (function loop() {
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    })();

    return { update: function (r) { build(r); } };
  }

  ["len", "wid", "hgt", "snow", "wind", "crane", "roof"].forEach(function (k) {
    if (!el[k]) return;
    el[k].addEventListener("input", update);
    el[k].addEventListener("change", update);
  });

  update();
})();
