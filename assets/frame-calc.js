/* Предварительный расчёт металла каркаса по сортаменту (двутавры серии Б, ГОСТ 35087-2024) */
(function () {
  "use strict";

  function pick(items, need) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].F >= need.a && items[i].Wx >= need.w) return items[i];
    }
    return items[items.length - 1];
  }

  function calc(p, A) {
    var L = Math.max(6, p.length || 0);
    var B = Math.max(6, p.width || 0);
    var H = Math.max(2, p.height || 0);
    var S = Math.max(3, p.step || 6);
    var snow = p.snow || 1.5;
    var wind = p.wind || 0.38;
    var crane = p.crane || 0;

    var ibeam = A.ibeam.items.filter(function (i) { return /^\d+Б\d/.test(i.n); });
    var channel = A.channel.items;

    var frames = Math.round(L / S) + 1;
    var cols = frames * 2;
    var Ry = 240;

    /* --- колонны --- */
    var qDead = 0.55;
    var Ncol = (qDead + snow) * S * (B / 2) * 1.15;
    if (crane) Ncol += crane * 9.81 * 0.8;
    var Acol = (Ncol * 1000) / (Ry * 0.75) / 100; // см²
    var Mcol = (wind * S * H * H) / 8 * (1 + crane / 25);
    var Wcol = (Mcol * 1e6) / (Ry * 1000); // см³
    var colProfile = pick(ibeam, { a: Acol, w: Wcol });
    var massCols = cols * H * colProfile.m / 1000;

    /* --- покрытие --- */
    var doc = "";
    var massRoof = 0;
    var roofProfile = null;
    var roofDepth = 0;
    var roofType = B > 18 ? "truss" : "beam";

    if (roofType === "beam") {
      var q = (qDead + snow) * S;
      var M = q * B * B / 8;
      var Wreq = (M * 1e6) / (Ry * 1000);
      roofProfile = pick(ibeam, { a: 0, w: Wreq });
      massRoof = frames * (B + 0.4) * roofProfile.m / 1000;
      roofDepth = roofProfile.h / 1000;
      doc = "ригель " + roofProfile.n;
    } else {
      // ферма: оценка массы по площади покрытия, кг/м²
      var kgm2 = 14 + 0.8 * B;
      massRoof = L * B * kgm2 / 1000;
      roofDepth = Math.max(1.2, B / 10);
      doc = "ферма, " + kgm2.toFixed(1) + " кг/м²";
    }

    /* --- прогоны --- */
    var purlin = channel.filter(function (i) { return /^10/.test(i.n); })[0] || channel[0];
    var lines = Math.ceil(B / 1.5) + 1;
    var massPurlin = lines * L * purlin.m / 1000;

    /* --- связи, фахверк --- */
    var massBracing = (massCols + massRoof) * 0.08;
    var massFach = 2 * Math.ceil(B / 3) * H * purlin.m / 1000;

    /* --- прочее: фасонки, закладные, монтажные детали --- */
    var base = massCols + massRoof + massPurlin + massBracing + massFach;
    var massOther = base * 0.07;

    var total = base + massOther;
    var area = L * B;

    var groups = [
      { key: "cols", label: "Колонны", detail: colProfile.n + " · " + cols + " шт", mass: massCols },
      { key: "roof", label: roofType === "beam" ? "Ригели покрытия" : "Фермы покрытия", detail: doc + " · " + frames + " шт", mass: massRoof },
      { key: "purlin", label: "Прогоны", detail: purlin.n + " · " + lines + " ниток", mass: massPurlin },
      { key: "bracing", label: "Связи, фахверк", detail: "вертикальные, горизонтальные, торцевые стойки", mass: massBracing + massFach },
      { key: "other", label: "Прочее", detail: "фасонки, закладные, монтажные детали", mass: massOther }
    ];

    return {
      L: L, B: B, H: H, S: S, snow: snow, wind: wind, crane: crane,
      frames: frames, cols: cols, area: area,
      roofType: roofType, roofProfile: roofProfile, colProfile: colProfile, purlinProfile: purlin, purlinLines: lines,
      groups: groups, total: total, perM2: total * 1000 / area,
      roofDepth: roofDepth, roofKgm2: roofType === "truss" ? (14 + 0.8 * B) : null
    };
  }

  window.STALPRO_FRAME_CALC = calc;
})();
