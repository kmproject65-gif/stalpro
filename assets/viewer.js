/* Просмотр листов чертежей: вписать, масштаб до 400%, панорама, прокрутка внутри окна */
(function () {
  "use strict";

  var DATA = window.STALPRO_GALLERY || {};
  var viewer = document.getElementById("viewer");
  if (!viewer) return;

  var stage = document.getElementById("viewer-stage");
  var img = document.getElementById("viewer-image");
  var titleEl = document.getElementById("viewer-title");
  var counterEl = document.getElementById("viewer-counter");
  var zoomEl = document.getElementById("viewer-zoom");
  var btnPrev = document.getElementById("viewer-prev");
  var btnNext = document.getElementById("viewer-next");
  var btnIn = document.getElementById("viewer-zoom-in");
  var btnOut = document.getElementById("viewer-zoom-out");
  var btnFit = document.getElementById("viewer-fit");
  var btnClose = document.getElementById("viewer-close");

  var MAX_ZOOM = 4;
  var sheets = [];
  var index = 0;
  var zoom = 1;
  var fitWidth = 0;
  var fitHeight = 0;
  var opener = null;
  var savedScroll = 0;

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  function computeFit() {
    var pad = 32;
    var availW = stage.clientWidth - pad;
    var availH = stage.clientHeight - pad;
    if (!img.naturalWidth || !img.naturalHeight) return;
    var ratio = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
    fitWidth = Math.max(120, Math.round(img.naturalWidth * ratio));
    fitHeight = Math.round(img.naturalHeight * ratio);
  }

  function applyZoom(next, anchor) {
    var prev = zoom;
    zoom = clamp(next, 1, MAX_ZOOM);
    if (zoom === prev) return;

    var cx, cy, ratioX, ratioY;
    if (anchor) {
      cx = anchor.x; cy = anchor.y;
    } else {
      cx = stage.clientWidth / 2; cy = stage.clientHeight / 2;
    }
    ratioX = (stage.scrollLeft + cx) / (fitWidth * prev);
    ratioY = (stage.scrollTop + cy) / (fitHeight * prev);

    img.style.width = Math.round(fitWidth * zoom) + "px";
    img.style.height = Math.round(fitHeight * zoom) + "px";
    zoomEl.textContent = Math.round(zoom * 100) + "%";

    stage.scrollLeft = ratioX * fitWidth * zoom - cx;
    stage.scrollTop = ratioY * fitHeight * zoom - cy;
  }

  function fit() {
    computeFit();
    zoom = 1;
    img.style.width = fitWidth + "px";
    img.style.height = fitHeight + "px";
    zoomEl.textContent = "100%";
    stage.scrollLeft = 0;
    stage.scrollTop = 0;
  }

  function show(i, keepZoom) {
    if (!sheets.length) return;
    index = (i + sheets.length) % sheets.length;
    var item = sheets[index];
    img.src = item.src;
    img.alt = item.caption || "Лист чертежа";
    counterEl.textContent = (index + 1) + " / " + sheets.length;
    if (!keepZoom) {
      img.onload = function () {
        img.onload = null;
        fit();
      };
      if (img.complete) { fit(); }
    }
  }

  function lockPage() {
    savedScroll = window.scrollY || window.pageYOffset || 0;
    document.body.style.position = "fixed";
    document.body.style.top = -savedScroll + "px";
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }

  function unlockPage() {
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    window.scrollTo(0, savedScroll);
  }

  function open(key, startIndex, trigger) {
    sheets = DATA[key] || [];
    if (!sheets.length) return;
    opener = trigger || document.activeElement;
    lockPage();
    viewer.hidden = false;
    document.documentElement.style.overflow = "hidden";
    zoom = 1;
    img.style.width = "auto";
    img.style.height = "auto";
    show(startIndex || 0);
    var t = titleEl.getAttribute("data-collection") || "";
    titleEl.textContent = t;
    btnClose.focus();
  }

  function close() {
    viewer.hidden = true;
    document.documentElement.style.overflow = "";
    unlockPage();
    img.removeAttribute("src");
    if (opener && typeof opener.focus === "function") opener.focus();
  }

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest("[data-gallery]");
    if (!trigger) return;
    var key = trigger.getAttribute("data-gallery");
    var idx = parseInt(trigger.getAttribute("data-index") || "0", 10);
    var card = trigger.closest(".project");
    var heading = card ? card.querySelector(".project__title") : null;
    titleEl.setAttribute("data-collection", heading ? heading.textContent.trim() : "Просмотр листов");
    open(key, idx, trigger);
  });

  if (btnClose) btnClose.addEventListener("click", close);
  if (btnPrev) btnPrev.addEventListener("click", function () { show(index - 1); });
  if (btnNext) btnNext.addEventListener("click", function () { show(index + 1); });
  if (btnIn) btnIn.addEventListener("click", function () { applyZoom(zoom * 1.25); });
  if (btnOut) btnOut.addEventListener("click", function () { applyZoom(zoom / 1.25); });
  if (btnFit) btnFit.addEventListener("click", fit);
  viewer.addEventListener("click", function (e) {
    if (e.target === viewer) close();
  });

  /* Колесо и трекпад прокручивают лист, а не страницу */
  viewer.addEventListener("wheel", function (e) {
    if (e.ctrlKey) {
      e.preventDefault();
      var rect = stage.getBoundingClientRect();
      applyZoom(zoom * (e.deltaY < 0 ? 1.12 : 0.89), { x: e.clientX - rect.left, y: e.clientY - rect.top });
      return;
    }
    e.preventDefault();
    stage.scrollTop += e.deltaY;
    stage.scrollLeft += e.deltaX;
  }, { passive: false });

  /* Перетаскивание мышью и одним пальцем */
  var dragging = false, startX = 0, startY = 0, scrollX = 0, scrollY = 0, moved = false;

  stage.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "touch" && e.isPrimary === false) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    scrollX = stage.scrollLeft;
    scrollY = stage.scrollTop;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("is-dragging");
  });

  stage.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    stage.scrollLeft = scrollX - dx;
    stage.scrollTop = scrollY - dy;
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    if (stage.hasPointerCapture && stage.hasPointerCapture(e.pointerId)) {
      stage.releasePointerCapture(e.pointerId);
    }
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  /* Увеличение двумя пальцами */
  var pinchStart = 0, pinchZoom = 1;
  stage.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 2) return;
    pinchStart = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    pinchZoom = zoom;
  }, { passive: true });

  stage.addEventListener("touchmove", function (e) {
    if (e.touches.length !== 2 || !pinchStart) return;
    e.preventDefault();
    var dist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    var center = {
      x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - stage.getBoundingClientRect().left,
      y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - stage.getBoundingClientRect().top
    };
    applyZoom(pinchZoom * (dist / pinchStart), center);
  }, { passive: false });

  stage.addEventListener("touchend", function () { pinchStart = 0; }, { passive: true });

  /* Клавиатура */
  document.addEventListener("keydown", function (e) {
    if (viewer.hidden) return;
    var step = stage.clientHeight * 0.85;
    switch (e.key) {
      case "Escape": e.preventDefault(); close(); break;
      case "ArrowDown": e.preventDefault(); stage.scrollTop += 80; break;
      case "ArrowUp": e.preventDefault(); stage.scrollTop -= 80; break;
      case "ArrowRight": e.preventDefault(); stage.scrollLeft += 80; break;
      case "ArrowLeft": e.preventDefault(); stage.scrollLeft -= 80; break;
      case "PageDown": e.preventDefault(); stage.scrollTop += step; break;
      case "PageUp": e.preventDefault(); stage.scrollTop -= step; break;
      case " ": e.preventDefault(); stage.scrollTop += step; break;
      case "+": case "=": e.preventDefault(); applyZoom(zoom * 1.25); break;
      case "-": case "_": e.preventDefault(); applyZoom(zoom / 1.25); break;
      case "0": e.preventDefault(); fit(); break;
      case "Tab": {
        var focusables = viewer.querySelectorAll("button, [tabindex]:not([tabindex='-1'])");
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        break;
      }
    }
  });


  /* ---------- Переключатель разделов КМ / КЖ ---------- */
  function pluralSheets(n) {
    if (n % 10 === 1 && n % 100 !== 11) return "лист";
    if (n % 2 === 0 && n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return "листа";
    if (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return "листа";
    return "листов";
  }

  document.addEventListener("click", function (e) {
    var tab = e.target.closest(".project__switch button");
    if (!tab) return;
    var card = tab.closest(".project");
    if (!card) return;
    var code = tab.getAttribute("data-tab");

    card.querySelectorAll(".project__switch button").forEach(function (b) {
      b.setAttribute("aria-selected", b === tab ? "true" : "false");
    });
    card.querySelectorAll("[data-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-panel") !== code;
    });

    var panel = card.querySelector('[data-panel="' + code + '"]');
    if (!panel) return;
    var openBtn = panel.querySelector("[data-gallery]");
    var cover = card.querySelector(".project__cover");
    if (!openBtn || !cover) return;

    var key = openBtn.getAttribute("data-gallery");
    var sheets = DATA[key] || [];
    if (!sheets.length) return;

    cover.setAttribute("data-gallery", key);
    cover.setAttribute("data-index", "0");
    var title = card.querySelector(".project__title");
    var img = cover.querySelector("img");
    img.src = sheets[0].src.replace("/gallery/", "/gallery/thumbs/");
    img.alt = (title ? title.textContent.trim() : "") + " — " + (sheets[0].caption || "лист чертежа");
    var count = cover.querySelector("[data-count]");
    if (count) count.textContent = sheets.length + " " + pluralSheets(sheets.length);
    var openLabel = openBtn.querySelector ? openBtn : null;
    openBtn.textContent = "Смотреть " + sheets.length + " " + pluralSheets(sheets.length);
  });

  window.addEventListener("resize", function () {
    if (viewer.hidden) return;
    var keepZoom = zoom;
    computeFit();
    img.style.width = Math.round(fitWidth * keepZoom) + "px";
    img.style.height = Math.round(fitHeight * keepZoom) + "px";
  });
})();
