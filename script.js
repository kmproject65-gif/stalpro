/* ==========================================================================
   СтальПРО — интерактивность
   ========================================================================== */
(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header: тень при скролле ---------- */
  const header = document.getElementById("header");
  const onScroll = () => {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Мобильное меню ---------- */
  const burger = document.getElementById("burger");
  const nav = document.getElementById("nav");

  const setMenu = (open) => {
    if (!burger || !nav) return;
    burger.classList.toggle("is-open", open);
    nav.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    document.body.classList.toggle("is-locked", open);
  };

  if (burger && nav) {
    burger.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        setMenu(false);
        burger.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 860 && nav.classList.contains("is-open")) setMenu(false);
    });
  }

  /* ---------- Активный пункт меню ---------- */
  const navLinks = Array.from(document.querySelectorAll(".nav__list a"));
  const navSections = navLinks
    .map((link) => ({
      link,
      id: link.getAttribute("href"),
      el: document.querySelector(link.getAttribute("href")),
    }))
    .filter((item) => item.el);

  if (navSections.length) {
    let navTick = false;
    const syncNav = () => {
      navTick = false;
      const probe = window.scrollY + window.innerHeight * 0.35;
      let current = null;
      navSections.forEach((item) => {
        const top = item.el.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) current = item;
      });
      navLinks.forEach((link) => link.classList.remove("is-active"));
      if (window.scrollY > 120 && current) current.link.classList.add("is-active");
    };
    window.addEventListener("scroll", () => {
      if (navTick) return;
      navTick = true;
      requestAnimationFrame(syncNav);
    }, { passive: true });
    window.addEventListener("resize", syncNav);
    syncNav();
  }

  /* ---------- Появление блоков ---------- */
  const revealTargets = [
    ".hero__content > *",
    ".hero__visual",
    ".section__head > *",
    ".card",
    ".advantage",
    ".step",
    ".gallery__item",
    ".covers",
    ".approach__media",
    ".science__card",
    ".science__content > *",
    ".faq__aside",
    ".faq__item",
    ".contacts__info",
    ".contacts__map",
    ".request__content > *",
    ".request__form-wrap",
  ];

  const revealElements = revealTargets.flatMap((selector) =>
    Array.from(document.querySelectorAll(selector))
  );

  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const stagger = new Map();
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const parent = el.parentElement;
          const index = stagger.get(parent) || 0;
          stagger.set(parent, index + 1);
          el.style.transitionDelay = Math.min(index * 60, 300) + "ms";
          el.classList.add("is-visible");
          revealObserver.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    revealElements.forEach((el) => {
      el.classList.add("reveal");
      revealObserver.observe(el);
    });

    window.setTimeout(() => {
      revealElements.forEach((el) => el.classList.add("is-visible"));
    }, 4000);
  }

  /* ---------- Маска телефона ---------- */
  const phoneInput = document.getElementById("phone");

  const formatPhone = (value) => {
    let digits = value.replace(/\D/g, "");
    if (!digits) return "";
    if (digits[0] === "8") digits = "7" + digits.slice(1);
    if (digits[0] !== "7") digits = "7" + digits;
    digits = digits.slice(0, 11);

    const rest = digits.slice(1);
    let out = "+7";
    if (rest.length) out += " (" + rest.slice(0, 3);
    if (rest.length >= 3) out += ")";
    if (rest.length > 3) out += " " + rest.slice(3, 6);
    if (rest.length > 6) out += "-" + rest.slice(6, 8);
    if (rest.length > 8) out += "-" + rest.slice(8, 10);
    return out;
  };

  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      const digits = phoneInput.value.replace(/\D/g, "");
      phoneInput.value = digits ? formatPhone(phoneInput.value) : "";
    });
    phoneInput.addEventListener("focus", () => {
      if (!phoneInput.value.trim()) phoneInput.value = "+7 (";
    });
    phoneInput.addEventListener("blur", () => {
      if (phoneInput.value.replace(/\D/g, "").length <= 1) phoneInput.value = "";
    });
  }

  /* ---------- Валидация и отправка формы ---------- */
  const form = document.getElementById("lead-form");
  const success = document.getElementById("form-success");
  const resetBtn = document.getElementById("form-reset");

  if (form && success) {
    const fields = {
      name: form.querySelector("#name"),
      phone: form.querySelector("#phone"),
      email: form.querySelector("#email"),
      consent: form.querySelector("#consent"),
    };

    const showError = (key, message) => {
      const errorEl = form.querySelector('[data-error-for="' + key + '"]');
      const wrap = fields[key] && fields[key].closest(".field, .checkbox");
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.classList.add("is-visible");
      }
      if (wrap) wrap.classList.add("is-invalid");
    };

    const clearError = (key) => {
      const errorEl = form.querySelector('[data-error-for="' + key + '"]');
      const wrap = fields[key] && fields[key].closest(".field, .checkbox");
      if (errorEl) {
        errorEl.textContent = "";
        errorEl.classList.remove("is-visible");
      }
      if (wrap) wrap.classList.remove("is-invalid");
    };

    const validators = {
      name: () => {
        const value = fields.name.value.trim();
        if (value.length < 2) return "Укажите имя — минимум 2 символа";
        if (!/^[а-яёa-z\s'-]+$/i.test(value)) return "Имя может содержать только буквы";
        return null;
      },
      phone: () => {
        const digits = fields.phone.value.replace(/\D/g, "");
        if (digits.length < 11) return "Введите номер полностью: +7 (___) ___-__-__";
        return null;
      },
      email: () => {
        const value = fields.email.value.trim();
        if (!value) return null;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return "Проверьте адрес e-mail";
        return null;
      },
      consent: () => (fields.consent.checked ? null : "Без согласия мы не можем обработать заявку"),
    };

    Object.keys(fields).forEach((key) => {
      const el = fields[key];
      if (!el) return;
      const eventName = el.type === "checkbox" ? "change" : "blur";
      el.addEventListener(eventName, () => {
        const error = validators[key]();
        if (error) showError(key, error);
        else clearError(key);
      });
      if (el.type !== "checkbox") {
        el.addEventListener("input", () => {
          if (el.closest(".is-invalid")) clearError(key);
        });
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstInvalid = null;

      Object.keys(validators).forEach((key) => {
        const error = validators[key]();
        if (error) {
          showError(key, error);
          if (!firstInvalid) firstInvalid = fields[key];
        } else {
          clearError(key);
        }
      });

      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: true });
        firstInvalid.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "center",
        });
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Отправляем…";
      }

      const formData = new FormData(form);
      formData.append("_subject", "Заявка на ТКП с сайта СтальПРО");
      formData.append("_template", "table");
      formData.append("_captcha", "false");
      var applicantEmail = fields.email.value.trim();
      if (applicantEmail) formData.append("_replyto", applicantEmail);
      formData.append("Страница", window.location.href);
      formData.append("Отправлено", new Date().toLocaleString("ru-RU"));

      fetch("https://formsubmit.co/ajax/kmproject65@mail.ru", {
        method: "POST",
        body: formData,
        headers: { Accept: "application/json" },
      })
        .then((res) => res.json().then((data) => ({ ok: res.ok, data })).catch(() => ({ ok: res.ok, data: null })))
        .then(({ ok, data }) => {
          const accepted = ok && data && (data.success === true || data.success === "true");
          if (!accepted) {
            throw new Error((data && data.message) || "Сервер отправки вернул ошибку");
          }
          form.hidden = true;
          success.hidden = false;
          var successNote = document.getElementById("form-success-note");
          if (successNote && data && data.message && /confirm|activate|подтверд/i.test(String(data.message))) {
            successNote.textContent = data.message;
          }
          success.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "center",
          });
        })
        .catch((err) => {
          console.error("[lead-form] Не удалось отправить:", err);
          let errEl = document.getElementById("form-error");
          if (!errEl) {
            errEl = document.createElement("p");
            errEl.id = "form-error";
            errEl.className = "form__error";
            errEl.setAttribute("role", "alert");
            form.appendChild(errEl);
          }
          const lines = [
            "Заявка с сайта СтальПРО (форма не отправилась автоматически)",
            "",
            "Имя: " + fields.name.value.trim(),
            "Телефон: " + fields.phone.value.trim(),
            "E-mail: " + (fields.email.value.trim() || "не указан"),
            "Задача: " + (form.querySelector("#comment") ? form.querySelector("#comment").value.trim() : ""),
            "Страница: " + window.location.href
          ];
          const mailto = "mailto:kmproject65@mail.ru?subject=" +
            encodeURIComponent("Заявка на ТКП с сайта СтальПРО") +
            "&body=" + encodeURIComponent(lines.join("\n"));
          errEl.innerHTML = "Не удалось отправить заявку автоматически. " +
            '<a href="' + mailto + '">Отправьте её письмом</a> или напишите на kmproject65@mail.ru, ' +
            "а также можно позвонить: +7 (4242) 60-85-45.";
        })
        .finally(() => {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Отправить заявку";
          }
        });
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        form.reset();
        form.hidden = false;
        success.hidden = true;
        Object.keys(fields).forEach(clearError);
        fields.name.focus({ preventScroll: true });
      });
    }
  }

  /* ---------- Прикрепление файлов ---------- */
  const fileInput = document.getElementById("files");
  const fileListEl = document.getElementById("upload-list");
  let attachments = new DataTransfer();

  const formatSize = (bytes) => {
    if (bytes < 1024) return bytes + " Б";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " КБ";
    return (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " МБ";
  };

  const renderFiles = () => {
    if (!fileListEl) return;
    fileListEl.innerHTML = "";
    Array.from(attachments.files).forEach((file, index) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = file.name + " · " + formatSize(file.size);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "upload__remove";
      remove.setAttribute("aria-label", "Удалить файл " + file.name);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        const next = new DataTransfer();
        Array.from(attachments.files).forEach((f, i) => {
          if (i !== index) next.items.add(f);
        });
        attachments = next;
        if (fileInput) fileInput.files = attachments.files;
        renderFiles();
      });
      li.append(name, remove);
      fileListEl.append(li);
    });
  };

  if (fileInput && fileListEl) {
    const dropZone = fileInput.closest(".upload");

    const addFiles = (fileList) => {
      const next = new DataTransfer();
      const combined = Array.from(attachments.files).concat(Array.from(fileList));
      combined.slice(0, 10).forEach((file) => next.items.add(file));
      attachments = next;
      fileInput.files = attachments.files;
      renderFiles();
    };

    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files.length) addFiles(fileInput.files);
    });

    if (dropZone) {
      ["dragenter", "dragover"].forEach((eventName) => {
        dropZone.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropZone.classList.add("is-dragover");
        });
      });
      ["dragleave", "drop"].forEach((eventName) => {
        dropZone.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropZone.classList.remove("is-dragover");
        });
      });
      dropZone.addEventListener("drop", (e) => {
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    }

    const leadForm = document.getElementById("lead-form");
    if (leadForm) {
      leadForm.addEventListener("reset", () => {
        attachments = new DataTransfer();
        renderFiles();
      });
    }
  }

  /* ---------- Квиз: расчёт стоимости ---------- */
  const quiz = document.getElementById("quiz");

  if (quiz && typeof quiz.showModal === "function") {
    const quizForm = document.getElementById("quiz-form");
    const steps = Array.from(quiz.querySelectorAll(".quiz__step"));
    const progress = document.getElementById("quiz-progress");
    const counter = document.getElementById("quiz-counter");
    const foot = document.getElementById("quiz-foot");
    const backBtn = document.getElementById("quiz-back");
    const nextBtn = document.getElementById("quiz-next");
    const quizSuccess = document.getElementById("quiz-success");
    const quizClose = document.getElementById("quiz-close");

    const quizError = document.createElement("p");
    quizError.className = "quiz__error";
    quizError.setAttribute("role", "alert");
    quizForm.append(quizError);

    let step = 0;

    const setError = (message) => {
      quizError.textContent = message || "";
      quizError.classList.toggle("is-visible", Boolean(message));
    };

    const showStep = (index) => {
      step = index;
      steps.forEach((el, i) => {
        el.hidden = i !== index;
      });
      if (progress) progress.style.width = ((index + 1) / steps.length) * 100 + "%";
      if (counter) counter.textContent = "Шаг " + (index + 1) + " из " + steps.length;
      if (backBtn) backBtn.hidden = index === 0;
      if (nextBtn) nextBtn.textContent = index === steps.length - 1 ? "Получить расчёт" : "Далее";
      setError("");
    };

    const validateStep = () => {
      if (step === 0) {
        if (!quizForm.querySelector('input[name="need"]:checked')) {
          setError("Выберите, что нужно спроектировать");
          return false;
        }
        return true;
      }
      if (step === 1) {
        if (!quizForm.querySelector('input[name="object"]:checked')) {
          setError("Выберите тип объекта");
          return false;
        }
        return true;
      }

      const name = document.getElementById("quiz-name");
      const phone = document.getElementById("quiz-phone");
      const consent = document.getElementById("quiz-consent");
      let valid = true;

      const nameWrap = name.closest(".quiz__field");
      const nameError = quizForm.querySelector('[data-quiz-error="name"]');
      const phoneWrap = phone.closest(".quiz__field");
      const phoneError = quizForm.querySelector('[data-quiz-error="phone"]');
      const consentError = quizForm.querySelector('[data-quiz-error="consent"]');

      if (name.value.trim().length < 2) {
        nameWrap.classList.add("is-invalid");
        nameError.textContent = "Укажите имя";
        nameError.classList.add("is-visible");
        valid = false;
      } else {
        nameWrap.classList.remove("is-invalid");
        nameError.classList.remove("is-visible");
      }

      if (phone.value.replace(/\D/g, "").length < 11) {
        phoneWrap.classList.add("is-invalid");
        phoneError.textContent = "Введите номер полностью";
        phoneError.classList.add("is-visible");
        valid = false;
      } else {
        phoneWrap.classList.remove("is-invalid");
        phoneError.classList.remove("is-visible");
      }

      if (!consent.checked) {
        consentError.textContent = "Нужно согласие на обработку данных";
        consentError.classList.add("is-visible");
        valid = false;
      } else {
        consentError.classList.remove("is-visible");
      }

      return valid;
    };

    const finish = () => {
      const payload = {
        source: "quiz",
        need: (quizForm.querySelector('input[name="need"]:checked') || {}).value || "",
        object: (quizForm.querySelector('input[name="object"]:checked') || {}).value || "",
        area: document.getElementById("quiz-area").value.trim(),
        name: document.getElementById("quiz-name").value.trim(),
        phone: document.getElementById("quiz-phone").value.trim(),
        createdAt: new Date().toISOString(),
      };
      // Демо-режим: отправка подключается здесь же, что и у основной формы.
      console.info("[quiz] Заявка (демо):", payload);

      steps.forEach((el) => {
        el.hidden = true;
      });
      if (foot) foot.hidden = true;
      if (counter) counter.textContent = "Готово";
      if (progress) progress.style.width = "100%";
      if (quizSuccess) quizSuccess.hidden = false;
    };

    const openQuiz = () => {
      quizForm.reset();
      if (quizSuccess) quizSuccess.hidden = true;
      if (foot) foot.hidden = false;
      quizForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
      quizForm.querySelectorAll(".quiz__error").forEach((el) => el.classList.remove("is-visible"));
      showStep(0);
      quiz.showModal();
    };

    document.querySelectorAll("[data-open-quiz]").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        openQuiz();
      });
    });

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (!validateStep()) return;
        if (step === steps.length - 1) finish();
        else showStep(step + 1);
      });
    }

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (step > 0) showStep(step - 1);
      });
    }

    if (quizClose) quizClose.addEventListener("click", () => quiz.close());

    quiz.addEventListener("click", (e) => {
      if (e.target === quiz) quiz.close();
    });

    const quizPhone = document.getElementById("quiz-phone");
    if (quizPhone) {
      quizPhone.addEventListener("input", () => {
        const digits = quizPhone.value.replace(/\D/g, "");
        quizPhone.value = digits ? formatPhone(quizPhone.value) : "";
      });
      quizPhone.addEventListener("focus", () => {
        if (!quizPhone.value.trim()) quizPhone.value = "+7 (";
      });
    }

    quizForm.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.tagName === "INPUT") {
        e.preventDefault();
        if (nextBtn) nextBtn.click();
      }
    });
  }


  /* ---------- Фоновый видеоряд: смена кадров при скролле ---------- */
  const bgSeq = document.querySelector(".bg-seq");

  if (bgSeq) {
    const items = Array.from(bgSeq.querySelectorAll(".bg-seq__item"));
    let activeIndex = -1;

    const setFrame = (index) => {
      if (index === activeIndex || !items[index]) return;
      if (items[activeIndex]) items[activeIndex].classList.remove("is-active");
      items[index].classList.add("is-active");
      activeIndex = index;
    };

    const updateFrame = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      const index = Math.min(items.length - 1, Math.floor(progress * items.length));
      setFrame(index);
    };

    if (prefersReducedMotion) {
      setFrame(0);
    } else {
      updateFrame();
      window.addEventListener("scroll", updateFrame, { passive: true });
      window.addEventListener("resize", updateFrame);
    }
  }



  /* ---------- Калькулятор металла ---------- */
  (function () {
    const form = document.getElementById("calc-form");
    if (!form) return;

    const ASSORT = window.STALPRO_ASSORTMENT || {};

    const PROFILES = {
      sheet: { fields: [{ id: "s", label: "Толщина, мм", value: 10 }, { id: "b", label: "Ширина, мм", value: 1000 }], area: (v) => v.s * v.b },
      round: { fields: [{ id: "d", label: "Диаметр, мм", value: 12 }], area: (v) => Math.PI * v.d * v.d / 4 },
      pipe: { fields: [{ id: "D", label: "Наружный диаметр, мм", value: 57 }, { id: "s", label: "Стенка, мм", value: 3 }], area: (v) => Math.PI * (v.D - v.s) * v.s },
      box: { fields: [{ id: "a", label: "Сторона A, мм", value: 40 }, { id: "b", label: "Сторона B, мм", value: 40 }, { id: "s", label: "Стенка, мм", value: 2 }], area: (v) => 2 * v.s * (v.a + v.b - 2 * v.s) },
      angleCustom: { fields: [{ id: "a", label: "Полка, мм", value: 50 }, { id: "s", label: "Толщина, мм", value: 5 }], area: (v) => (2 * v.a - v.s) * v.s },
      ibeamCustom: { fields: [{ id: "h", label: "Высота, мм", value: 200 }, { id: "b", label: "Ширина полки, мм", value: 100 }, { id: "s", label: "Стенка, мм", value: 5.6 }, { id: "t", label: "Толщина полки, мм", value: 8.5 }], area: (v) => 2 * v.b * v.t + (v.h - 2 * v.t) * v.s },
      channelCustom: { fields: [{ id: "h", label: "Высота, мм", value: 200 }, { id: "b", label: "Ширина полки, мм", value: 76 }, { id: "s", label: "Стенка, мм", value: 5.2 }, { id: "t", label: "Толщина полки, мм", value: 9 }], area: (v) => 2 * v.b * v.t + (v.h - 2 * v.t) * v.s }
    };

    const select = document.getElementById("calc-profile");
    const sizeWrap = document.getElementById("calc-size-wrap");
    const sizeSelect = document.getElementById("calc-size");
    const fields = document.getElementById("calc-fields");
    const lengthInput = document.getElementById("calc-length");
    const qtyInput = document.getElementById("calc-qty");
    const outTotal = document.getElementById("calc-total");
    const outSub = document.getElementById("calc-sub");
    const outOne = document.getElementById("calc-one");
    const outPerMeter = document.getElementById("calc-per-meter");
    const outLen = document.getElementById("calc-total-len");

    const fmt = (n, digits) => n.toLocaleString("ru-RU", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const isAssort = (value) => value.indexOf("as:") === 0;

    function renderFields() {
      const value = select.value;

      if (isAssort(value)) {
        const group = ASSORT[value.slice(3)];
        sizeWrap.hidden = false;
        fields.hidden = true;
        fields.innerHTML = "";
        if (group) {
          const TYPE_NAMES = { "Б": "Б — нормальные", "Ш": "Ш — широкополочные", "К": "К — колонные", "С": "С — специальные", "ДБ": "ДБ — дополнительная серия", "ДК": "ДК — дополнительная колонная" };
          const option = (item) => '<option value="' + item.n + '">' + item.n + " — " + fmt(item.m, item.m < 10 ? 2 : 1) + " кг/м</option>";

          const buckets = new Map();
          group.items.forEach((item) => {
            const match = /^\d+([А-Я]+)\d/.exec(item.n);
            const key = match ? match[1] : "";
            if (!buckets.has(key)) buckets.set(key, []);
            buckets.get(key).push(item);
          });

          if (buckets.size > 1) {
            let html = "";
            buckets.forEach((list, key) => {
              const title = TYPE_NAMES[key] || key || "Профили";
              html += '<optgroup label="' + title + " · " + list.length + '">' + list.map(option).join("") + "</optgroup>";
            });
            sizeSelect.innerHTML = html;
          } else {
            sizeSelect.innerHTML = group.items.map(option).join("");
          }
        }
      } else {
        const profile = PROFILES[value];
        sizeWrap.hidden = true;
        fields.hidden = false;
        fields.innerHTML = "";
        if (profile) {
          profile.fields.forEach((f) => {
            const label = document.createElement("label");
            label.className = "calc__label";
            const caption = document.createElement("span");
            caption.textContent = f.label;
            const input = document.createElement("input");
            input.type = "number";
            input.min = "0";
            input.step = "0.1";
            input.value = f.value;
            input.dataset.field = f.id;
            input.setAttribute("inputmode", "decimal");
            label.append(caption, input);
            fields.append(label);
          });
        }
      }
      calc();
    }

    function readValues() {
      const values = {};
      fields.querySelectorAll("input[data-field]").forEach((input) => {
        const v = parseFloat(input.value);
        values[input.dataset.field] = isNaN(v) || v < 0 ? 0 : v;
      });
      return values;
    }

    function calc() {
      const value = select.value;
      let perMeter = 0;
      let profileName = "";

      if (isAssort(value)) {
        const group = ASSORT[value.slice(3)];
        if (!group) return;
        const item = group.items.find((i) => i.n === sizeSelect.value) || group.items[0];
        if (!item) return;
        perMeter = item.m;
        profileName = item.n;
      } else {
        const profile = PROFILES[value];
        if (!profile) return;
        perMeter = profile.area(readValues()) * 0.00785;
      }

      const length = Math.max(0, parseFloat(lengthInput.value) || 0);
      const qty = Math.max(0, Math.round(parseFloat(qtyInput.value) || 0));
      const one = perMeter * length;
      const total = one * qty;

      outPerMeter.textContent = fmt(perMeter, 2) + " кг/м";
      outOne.textContent = fmt(one, 1) + " кг";
      outLen.textContent = fmt(length * qty, 1) + " м";
      outTotal.textContent = fmt(total, 0);

      const tons = total / 1000;
      outSub.textContent = total > 0
        ? "≈ " + fmt(tons, tons >= 10 ? 1 : 2) + " т · " + qty + " шт по " + fmt(length, 1) + " м" + (profileName ? " · " + profileName : "")
        : "Укажите размеры";
    }

    select.addEventListener("change", renderFields);
    sizeSelect.addEventListener("change", calc);
    [lengthInput, qtyInput].forEach((el) => el.addEventListener("input", calc));
    fields.addEventListener("input", calc);
    renderFields();
  })();


  /* ---------- Угловой сварной шов ---------- */
  (function () {
    const kfEl = document.getElementById("weld-kf");
    const lwEl = document.getElementById("weld-lw");
    const elEl = document.getElementById("weld-electrode");
    const mEl = document.getElementById("weld-method");
    const stEl = document.getElementById("weld-steel");
    if (!kfEl || !lwEl || !elEl || !mEl || !stEl) return;

    const outN = document.getElementById("weld-n");
    const outNote = document.getElementById("weld-note");
    const outNf = document.getElementById("weld-nf");
    const outNfNote = document.getElementById("weld-nf-note");
    const outNz = document.getElementById("weld-nz");
    const outNzNote = document.getElementById("weld-nz-note");

    const fmt = (n, d) => n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

    function calc() {
      const kf = Math.max(0, parseFloat(kfEl.value) || 0);
      const lw = Math.max(0, parseFloat(lwEl.value) || 0);
      const Rwf = parseFloat(elEl.value);
      const [bf, bz] = mEl.value.split(",").map(Number);
      const Run = parseFloat(stEl.value);
      const Rwz = 0.45 * Run;

      const Nf = (bf * kf * lw * Rwf) / 1000;
      const Nz = (bz * kf * lw * Rwz) / 1000;
      const N = Math.min(Nf, Nz);

      outN.textContent = fmt(N, 1) + " кН";
      outNote.textContent = Nf <= Nz ? "определяет металл шва" : "определяет граница сплавления";
      outNf.textContent = fmt(Nf, 1) + " кН";
      outNfNote.textContent = "βf " + fmt(bf, 2) + " · Rwf " + fmt(Rwf, 0) + " МПа";
      outNz.textContent = fmt(Nz, 1) + " кН";
      outNzNote.textContent = "βz " + fmt(bz, 2) + " · Rwz " + fmt(Rwz, 1) + " МПа";
    }

    [kfEl, lwEl].forEach((el) => el.addEventListener("input", calc));
    [elEl, mEl, stEl].forEach((el) => el.addEventListener("change", calc));
    calc();
  })();

  /* ---------- Болтовое соединение ---------- */
  (function () {
    const nEl = document.getElementById("bolt-n");
    const dEl = document.getElementById("bolt-d");
    const cEl = document.getElementById("bolt-class");
    const nsEl = document.getElementById("bolt-ns");
    const tEl = document.getElementById("bolt-t");
    const stEl = document.getElementById("bolt-steel");
    if (!nEl || !dEl || !cEl || !nsEl || !tEl || !stEl) return;

    const outCount = document.getElementById("bolt-count");
    const outLoad = document.getElementById("bolt-load");
    const outShear = document.getElementById("bolt-shear");
    const outShearNote = document.getElementById("bolt-shear-note");
    const outBearing = document.getElementById("bolt-bearing");
    const outBearingNote = document.getElementById("bolt-bearing-note");

    const fmt = (n, d) => n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

    function calc() {
      const N = Math.max(0, parseFloat(nEl.value) || 0);
      const [d, Ab] = dEl.value.split(",").map(Number);
      const Rbs = parseFloat(cEl.value);
      const ns = parseInt(nsEl.value, 10);
      const t = Math.max(0, parseFloat(tEl.value) || 0);
      const Rbp = parseFloat(stEl.value);

      const Nbs = (Rbs * Ab * ns) / 1000;
      const Nbp = (Rbp * d * t) / 1000;
      const Nb = Math.min(Nbs, Nbp);
      const count = Nb > 0 ? Math.ceil(N / Nb) : 0;
      const load = count > 0 ? (N / (count * Nb)) * 100 : 0;

      outCount.textContent = count + " шт";
      outLoad.textContent = "загрузка узла " + fmt(load, 0) + " %";
      outShear.textContent = fmt(Nbs, 1) + " кН";
      outShearNote.textContent = "Rbs " + fmt(Rbs, 0) + " · Ab " + fmt(Ab, 1) + " · ns " + ns;
      outBearing.textContent = fmt(Nbp, 1) + " кН";
      outBearingNote.textContent = "Rbp " + fmt(Rbp, 0) + " · d " + d + " · t " + fmt(t, 0);
    }

    [nEl, tEl].forEach((el) => el.addEventListener("input", calc));
    [dEl, cEl, nsEl, stEl].forEach((el) => el.addEventListener("change", calc));
    calc();
  })();

  /* ---------- Балка: прогиб и подбор сечения ---------- */
  (function () {
    const ASSORT = window.STALPRO_ASSORTMENT || {};
    const select = document.getElementById("beam-profile");
    const span = document.getElementById("beam-span");
    const load = document.getElementById("beam-load");
    if (!select || !span || !load || !ASSORT.ibeam) return;

    const ITEMS = (ASSORT.ibeam ? ASSORT.ibeam.items : []).filter((i) => i.Ix && i.Wx);
    const BY_WX = ITEMS.slice().sort((a, b) => a.Wx - b.Wx);

    const outF = document.getElementById("beam-deflection");
    const outFNote = document.getElementById("beam-deflection-note");
    const outMin = document.getElementById("beam-min");
    const outMinNote = document.getElementById("beam-min-note");
    const outMass = document.getElementById("beam-mass");

    const fmt = (n, d) => n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });

    if (!ITEMS.length) {
      select.innerHTML = '<option value="">Нет данных — обновите страницу</option>';
      select.disabled = true;
      return;
    }

    // порядок сортамента: Б, Ш, К, С, ДБ, ДК — как в ГОСТ
    const TYPE_NAMES = { "Б": "Б — нормальные", "Ш": "Ш — широкополочные", "К": "К — колонные", "С": "С — специальные", "ДБ": "ДБ — дополнительная серия", "ДК": "ДК — дополнительная колонная" };
    const option = (i) => '<option value="' + i.n + '">' + i.n + " — Ix " + fmt(i.Ix, 0) + " см⁴</option>";
    const buckets = new Map();
    ITEMS.forEach((i) => {
      const m = /^\d+([А-Я]+)\d/.exec(i.n);
      const key = m ? m[1] : "";
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i);
    });

    if (buckets.size > 1) {
      let html = "";
      buckets.forEach((list, key) => {
        html += '<optgroup label="' + (TYPE_NAMES[key] || key || "Профили") + " · " + list.length + '">' + list.map(option).join("") + "</optgroup>";
      });
      select.innerHTML = html;
    } else {
      select.innerHTML = ITEMS.map(option).join("");
    }
    if (ITEMS.some((i) => i.n === "20Б1")) select.value = "20Б1";

    const steelEl = document.getElementById("beam-steel");

    function calc() {
      const L = Math.max(0, parseFloat(span.value) || 0);
      const q = Math.max(0, parseFloat(load.value) || 0);
      const Ry = steelEl ? parseFloat(steelEl.value) || 240 : 240;
      if (!L || !q) {
        outF.textContent = "—";
        outMin.textContent = "—";
        outMass.textContent = "—";
        return;
      }

      const item = ITEMS.find((i) => i.n === select.value) || ITEMS[0];
      const Lmm = L * 1000;
      const qNmm = q; // кН/м == Н/мм
      const f = (5 * qNmm * Math.pow(Lmm, 4)) / (384 * 206000 * (item.Ix * 1e4));
      const norm = Lmm / 250;

      outF.textContent = fmt(f, 1) + " мм";
      outF.classList.toggle("is-good", f <= norm);
      outF.classList.toggle("is-bad", f > norm);
      outFNote.textContent = "норма " + fmt(norm, 1) + " мм (L/250) · " + (f <= norm ? "проходит" : "не проходит");

      const M = (q * L * L) / 8; // кН·м
      const Wreq = (M * 1e6) / (Ry * 1000); // см³
      const BEAMS = BY_WX.filter((i) => /^\d+Б\d/.test(i.n));
      const fit = BEAMS.find((i) => {
        if (i.Wx < Wreq) return false;
        const fi = (5 * qNmm * Math.pow(Lmm, 4)) / (384 * 206000 * (i.Ix * 1e4));
        return fi <= norm;
      });
      outMin.textContent = fit ? fit.n : "нет в сортаменте";
      outMinNote.textContent = "W ≥ " + fmt(Wreq, 1) + " см³ при Ry " + fmt(Ry, 0) + " МПа и прогиб ≤ " + fmt(norm, 1) + " мм";
      outMass.textContent = fmt(item.m * L, 0) + " кг";
    }

    [select, span, load, steelEl].filter(Boolean).forEach((el) => {
      el.addEventListener("input", calc);
      el.addEventListener("change", calc);
    });
    calc();
  })();

  /* ---------- Металлоёмкость здания ---------- */
  (function () {
    const ids = ["cap-length", "cap-width", "cap-height", "cap-snow", "cap-wind", "cap-crane"];
    const el = {};
    ids.forEach((id) => { el[id] = document.getElementById(id); });
    const outTons = document.getElementById("cap-tons");
    const outSub = document.getElementById("cap-sub");
    const outRate = document.getElementById("cap-rate-out");
    const outArea = document.getElementById("cap-area-out");
    if (!el["cap-length"] || !outTons) return;

    const fmt = (n, d) => n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
    const val = (id) => Math.max(0, parseFloat(el[id].value) || 0);

    function calc() {
      /* Полный расчёт (этажность, перекрытие, бетонное основание) ведёт assets/bbox3d.js.
         Здесь оставлен только резервный расчёт одноэтажного каркаса на случай,
         если 3D-модуль не загрузился. */
      if (window.STALPRO_BBOX_CALC) return;
      const L = val("cap-length");
      const B = val("cap-width");
      const H = val("cap-height");
      const snow = val("cap-snow");
      const wind = val("cap-wind");
      const crane = val("cap-crane");

      const area = L * B;
      const rate = 26 + 0.6 * B + 6.0 * snow + 4.0 * wind * H + crane;
      const tons = (area * rate) / 1000;
      const spread = tons * 0.15;

      outTons.textContent = fmt(tons, tons >= 100 ? 0 : 1);
      outSub.textContent = "≈\u00a0" + fmt(rate, 0) + "\u00a0кг/м² ×\u00a0" + fmt(area, 0) + "\u00a0м²";
      outRate.textContent = fmt(rate, 0) + "\u00a0кг/м²";
      outArea.textContent = fmt(area, 0) + "\u00a0м²";
      const range = document.getElementById("cap-range");
      if (range) {
        range.textContent = "±" + fmt(spread, 1) + "\u00a0т";
      }
    }

    ids.forEach((id) => {
      el[id].addEventListener("input", calc);
      el[id].addEventListener("change", calc);
    });
    calc();
  })();

  /* ---------- Слайдер «Подход» ---------- */
  document.querySelectorAll("[data-slider], #approach-slider").forEach((slider) => {
    const track = slider.querySelector(".slider__track");
    const slides = Array.from(slider.querySelectorAll(".slider__slide"));
    const dots = Array.from(slider.querySelectorAll(".slider__dot"));
    const prev = slider.querySelector(".slider__nav--prev");
    const next = slider.querySelector(".slider__nav--next");
    if (!track || slides.length < 2) return;

    let index = 0;
    let timer = null;

    const go = (i) => {
      index = (i + slides.length) % slides.length;
      slides.forEach((slide, k) => {
        slide.classList.toggle("is-active", k === index);
        slide.setAttribute("aria-hidden", String(k !== index));
      });
      dots.forEach((dot, k) => dot.classList.toggle("is-active", k === index));
    };

    const stop = () => {
      if (timer) window.clearInterval(timer);
      timer = null;
    };

    const start = () => {
      if (prefersReducedMotion) return;
      stop();
      timer = window.setInterval(() => go(index + 1), 7000);
    };

    if (prev) prev.addEventListener("click", () => { go(index - 1); start(); });
    if (next) next.addEventListener("click", () => { go(index + 1); start(); });
    dots.forEach((dot, k) => dot.addEventListener("click", () => { go(k); start(); }));

    slider.addEventListener("mouseenter", stop);
    slider.addEventListener("mouseleave", start);
    slider.addEventListener("focusin", stop);
    slider.addEventListener("focusout", start);

    // свайп
    let startX = null;
    slider.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener("touchend", (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) { go(index + (dx < 0 ? 1 : -1)); start(); }
      startX = null;
    }, { passive: true });

    go(0);
    start();
  });

  /* ---------- Политика конфиденциальности ---------- */
  const dialog = document.getElementById("privacy-dialog");
  const closeBtn = document.getElementById("privacy-close");

  if (dialog && typeof dialog.showModal === "function") {
    document.querySelectorAll("[data-open-privacy]").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        dialog.showModal();
      });
    });
    if (closeBtn) closeBtn.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  /* ---------- Лайтбокс с галереей ---------- */
  const lightbox = document.getElementById("lightbox");
  const lightboxImage = document.getElementById("lightbox-image");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxCaption = document.getElementById("lightbox-caption");

  if (lightbox && lightboxImage && typeof lightbox.showModal === "function") {
    let items = [];
    let captions = [];
    let index = 0;

    const renderLightbox = () => {
      if (!items[index]) return;
      lightboxImage.src = items[index];
      lightboxImage.alt = captions[index] || "";
      if (lightboxCaption) lightboxCaption.textContent = captions[index] || "";
      if (lightboxCounter) {
        lightboxCounter.textContent = items.length > 1 ? index + 1 + " / " + items.length : "";
      }
      const multi = items.length > 1;
      if (lightboxPrev) lightboxPrev.hidden = !multi;
      if (lightboxNext) lightboxNext.hidden = !multi;
    };

    const openGallery = (element) => {
      const raw = element.getAttribute("data-images") || element.getAttribute("data-full") || "";
      items = raw.split("|").filter(Boolean);
      const caps = (element.getAttribute("data-captions") || "").split("|");
      captions = items.map((_, i) => caps[i] || "");
      index = 0;
      renderLightbox();
      lightbox.showModal();
    };

    const step = (delta) => {
      if (items.length < 2) return;
      index = (index + delta + items.length) % items.length;
      renderLightbox();
    };

    document.querySelectorAll("[data-images], [data-full]").forEach((element) => {
      element.addEventListener("click", () => openGallery(element));
    });

    if (lightboxClose) lightboxClose.addEventListener("click", () => lightbox.close());
    if (lightboxPrev) lightboxPrev.addEventListener("click", () => step(-1));
    if (lightboxNext) lightboxNext.addEventListener("click", () => step(1));
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) lightbox.close();
    });
    lightbox.addEventListener("close", () => {
      lightboxImage.removeAttribute("src");
      items = [];
    });
    document.addEventListener("keydown", (e) => {
      if (!lightbox.open) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });
  }

  /* ---------- Год в подвале ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
