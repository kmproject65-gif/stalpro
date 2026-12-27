/* 3D-конструктор каркаса: сцена Three.js + расчёт тоннажа */
(function () {
  "use strict";
  var host = document.getElementById("frame3d");
  if (!host) return;

  var A = window.STALPRO_ASSORTMENT || {};
  var calc = window.STALPRO_FRAME_CALC;
  if (!calc || !A.ibeam) return;

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    len: $("f-length"), wid: $("f-width"), hgt: $("f-height"), step: $("f-step"),
    snow: $("f-snow"), wind: $("f-wind"), crane: $("f-crane"),
    canvas: $("f-canvas"), total: $("f-total"), per: $("f-per"), list: $("f-list"),
    note: $("f-note"), dl: $("f-download"), send: $("f-send"), reset: $("f-reset"),
    fallback: $("f-fallback")
  };

  var last = null;

  function fmt(n, d) {
    return n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function params() {
    return {
      length: parseFloat(el.len.value) || 0,
      width: parseFloat(el.wid.value) || 0,
      height: parseFloat(el.hgt.value) || 0,
      step: parseFloat(el.step.value) || 6,
      snow: parseFloat(el.snow.value) || 1.5,
      wind: parseFloat(el.wind.value) || 0.38,
      crane: parseFloat(el.crane.value) || 0
    };
  }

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
    var p = params();
    var r = calc(p, A);
    last = r;
    el.total.textContent = fmt(r.total, 1) + " т";
    el.per.textContent = fmt(r.perM2, 1) + " кг/м² · " + fmt(r.area, 0) + " м²";
    renderList(r);
    el.note.textContent = "Каркас в осях " + r.cols + " колонн (" + r.frames + " рам), шаг " + fmt(r.S, 1).replace(",0", "") +
      " м. " + (r.roofType === "truss" ? "Покрытие — фермы." : "Покрытие — ригели.") +
      " Оценка по сортаменту, точность ±15 %, не заменяет расчёт по СП 16.13330 и СП 20.13330.";
    if (window.STALPRO_FRAME_3D) window.STALPRO_FRAME_3D.update(r);
  }

  /* ---------- скачивание и отправка ---------- */
  function summaryText(r) {
    var lines = [];
    lines.push("СтальПРО — предварительная оценка металла каркаса");
    lines.push("Дата: " + new Date().toLocaleString("ru-RU"));
    lines.push("");
    lines.push("Параметры:");
    lines.push("  Длина: " + fmt(r.L, 1) + " м");
    lines.push("  Пролёт: " + fmt(r.B, 1) + " м");
    lines.push("  Высота до низа конструкций: " + fmt(r.H, 1) + " м");
    lines.push("  Шаг колонн: " + fmt(r.S, 1) + " м");
    lines.push("  Снеговой район: " + fmt(r.snow, 1) + " кН/м²");
    lines.push("  Ветровой район: " + fmt(r.wind, 2) + " кПа");
    lines.push("  Мостовые краны: " + (r.crane ? r.crane + " т" : "нет"));
    lines.push("");
    lines.push("Состав металла:");
    r.groups.forEach(function (g) {
      lines.push("  " + g.label + ": " + fmt(g.mass, 1) + " т (" + g.detail + ")");
    });
    lines.push("");
    lines.push("ИТОГО: " + fmt(r.total, 1) + " т");
    lines.push("Удельный расход: " + fmt(r.perM2, 1) + " кг/м²");
    lines.push("Площадь: " + fmt(r.area, 0) + " м²");
    lines.push("");
    lines.push("Оценка предварительная (±15 %). Не заменяет проектную документацию и расчёт по СП 16.13330, СП 20.13330.");
    return lines.join("\r\n");
  }

  if (el.dl) {
    el.dl.addEventListener("click", function () {
      if (!last) return;
      var blob = new Blob([summaryText(last)], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "karkas-" + Math.round(last.L) + "x" + Math.round(last.B) + "x" + fmt(last.H, 1).replace(",", ".") + ".txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    });
  }

  if (el.send) {
    el.send.addEventListener("click", function () {
      if (!last) return;
      var r = last;
      var text = "Прошу рассчитать металлоёмкость и стоимость каркаса.\n" +
        "Здание: " + fmt(r.L, 0) + " × " + fmt(r.B, 0) + " м, высота " + fmt(r.H, 1) + " м, шаг колонн " + fmt(r.S, 1).replace(",0", "") + " м.\n" +
        "Снеговой район: " + fmt(r.snow, 1) + " кН/м²; ветровой: " + fmt(r.wind, 2) + " кПа; краны: " + (r.crane ? r.crane + " т" : "нет") + ".\n" +
        "Оценка по модели: около " + fmt(r.total, 1) + " т (" + fmt(r.perM2, 1) + " кг/м²).\n" +
        "Покрытие: " + (r.roofType === "truss" ? "фермы" : "ригели") + ". Прошу уточнить расчёт по СП 16.13330.";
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
  if (window.THREE && el.canvas) {
    api = initScene();
    window.STALPRO_FRAME_3D = api;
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
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    var dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(40, 80, 50);
    scene.add(dir);
    var dir2 = new THREE.DirectionalLight(0x7fb7d9, 0.35);
    dir2.position.set(-50, 30, -40);
    scene.add(dir2);

    var root = new THREE.Group();
    scene.add(root);

    var matSteel = new THREE.MeshStandardMaterial({ color: 0x8fb4cc, metalness: 0.35, roughness: 0.55 });
    var matRoof = new THREE.MeshStandardMaterial({ color: 0xb9d2e2, metalness: 0.3, roughness: 0.55 });
    var matPurlin = new THREE.MeshStandardMaterial({ color: 0x6d92a8, metalness: 0.3, roughness: 0.6 });
    var matLine = new THREE.LineBasicMaterial({ color: 0xf0b268 });

    var cam = { theta: 0.75, phi: 1.02, radius: 80, target: new THREE.Vector3(0, 4, 0) };

    function setCam() {
      var r = cam.radius;
      camera.position.set(
        cam.target.x + r * Math.sin(cam.phi) * Math.cos(cam.theta),
        cam.target.y + r * Math.cos(cam.phi),
        cam.target.z + r * Math.sin(cam.phi) * Math.sin(cam.theta)
      );
      camera.lookAt(cam.target);
    }

    function dispose() {
      while (root.children.length) {
        var c = root.children.pop();
        if (c.geometry) c.geometry.dispose();
      }
    }

    function addBox(w, h, d, x, y, z, mat) {
      var g = new THREE.BoxGeometry(w, h, d);
      var m = new THREE.Mesh(g, mat);
      m.position.set(x, y, z);
      root.add(m);
      return m;
    }

    function build(r) {
      dispose();
      var L = r.L, B = r.B, H = r.H, S = r.S;
      var frames = r.frames, zc = B / 2;
      var cs = 0.28;
      var depth = r.roofDepth || 0.4;
      for (var i = 0; i < frames; i++) {
        var x = -L / 2 + i * (L / (frames - 1 || 1));
        addBox(cs, H, cs, x, H / 2, -zc, matSteel);
        addBox(cs, H, cs, x, H / 2, zc, matSteel);
        if (r.roofType === "beam") {
          addBox(cs, 0.36, B, x, H + 0.18, 0, matRoof);
        } else {
          addBox(0.14, 0.22, B, x, H + depth, 0, matRoof);
          addBox(0.14, 0.22, B, x, H + 0.11, 0, matRoof);
          var pos = [];
          var n = Math.max(6, Math.round(B / 2.5));
          for (var k = 0; k < n; k++) {
            var z0 = -zc + (k / n) * B, z1 = -zc + ((k + 1) / n) * B;
            if (k % 2 === 0) {
              pos.push(x, H + 0.2, z0, x, H + depth, z1);
            } else {
              pos.push(x, H + depth, z0, x, H + 0.2, z1);
            }
          }
          var lg = new THREE.BufferGeometry();
          lg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          root.add(new THREE.LineSegments(lg, matLine));
        }
      }
      // прогоны
      var lines = r.purlinLines;
      var yPurlin = H + (r.roofType === "truss" ? depth + 0.1 : 0.38);
      for (var p = 0; p < lines; p++) {
        var z = -zc + (p / (lines - 1 || 1)) * B;
        addBox(L, 0.14, 0.16, 0, yPurlin, z, matPurlin);
      }
      // связи по бокам (первый и последний пролёты)
      var br = [];
      var bays = Math.min(2, frames - 1);
      for (var s2 = 0; s2 < 2; s2++) {
        var xa = s2 === 0 ? -L / 2 : L / 2 - S;
        var xb = xa + S;
        var zz = s2 === 0 ? -zc : zc;
        br.push(xa, 0.2, zz, xb, H, zz);
        br.push(xb, 0.2, zz, xa, H, zz);
        // связи по покрытию
        br.push(xa, H + 0.2, -zc, xb, H + 0.2, zc);
        br.push(xb, H + 0.2, -zc, xa, H + 0.2, zc);
      }
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(br, 3));
      root.add(new THREE.LineSegments(bg, matLine));

      cam.target.set(0, H * 0.55, 0);
      fitCamera(L, B, H + depth);
      resize();
    }

    function fitCamera(L, B, T) {
      var R = 0.5 * Math.sqrt(L * L + B * B + T * T);
      var vHalf = camera.fov * Math.PI / 360;
      var hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
      cam.radius = R / Math.sin(Math.min(vHalf, hHalf)) * 1.02;
      setCam();
    }

    function resize() {
      var w = box.clientWidth || 600, h = box.clientHeight || 380;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (last) fitCamera(last.L, last.B, last.H + (last.roofDepth || 0));
    }

    // взаимодействие
    var drag = false, lx = 0, ly = 0;
    box.addEventListener("pointerdown", function (e) {
      drag = true; lx = e.clientX; ly = e.clientY;
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      cam.theta -= (e.clientX - lx) * 0.006;
      cam.phi = Math.max(0.15, Math.min(1.5, cam.phi - (e.clientY - ly) * 0.006));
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
      cam.radius = Math.max(8, Math.min(2000, cam.radius * (e.deltaY > 0 ? 1.12 : 0.89)));
      setCam();
    }, { passive: false });
    if (el.reset) {
      el.reset.addEventListener("click", function () {
        cam.theta = 0.75; cam.phi = 1.02;
        if (last) fitCamera(last.L, last.B, last.H + (last.roofDepth || 0));
        setCam();
      });
    }

    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(box);
    } else {
      window.addEventListener("resize", resize);
    }

    var running = true;
    function loop() {
      if (!running) return;
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    }
    loop();

    return {
      update: function (r) { build(r); },
      resize: resize
    };
  }

  ["len", "wid", "hgt", "step", "snow", "wind", "crane"].forEach(function (k) {
    if (!el[k]) return;
    el[k].addEventListener("input", update);
    el[k].addEventListener("change", update);
  });

  update();
})();
