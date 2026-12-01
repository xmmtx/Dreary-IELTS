(function () {
  "use strict";

  const STORAGE_KEY = "dreary-ielts:language";
  const SUPPORTED = ["zh-CN", "zh-TW", "en"];
  const LANGUAGE_BADGES = { "zh-CN": "简体", "zh-TW": "繁體", en: "EN" };
  const dictionaries = {};
  let activeLocale = "en";

  function readStoredLocale() {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.includes(value) ? value : "";
    } catch (error) {
      return "";
    }
  }

  function detectLocale() {
    const saved = readStoredLocale();
    if (saved) return saved;
    const browserLocale = (navigator.language || "en").toLowerCase();
    if (browserLocale.startsWith("zh-tw") || browserLocale.startsWith("zh-hk")) return "zh-TW";
    if (browserLocale.startsWith("zh")) return "zh-CN";
    return "en";
  }

  async function loadDictionary(locale) {
    if (dictionaries[locale]) return dictionaries[locale];
    try {
      const response = await fetch("/locales/" + locale + ".json", { cache: "no-cache" });
      if (!response.ok) throw new Error("Unable to load locale " + locale);
      dictionaries[locale] = await response.json();
    } catch (error) {
      if (locale !== "en") return loadDictionary("en");
      dictionaries.en = {};
    }
    return dictionaries[locale] || dictionaries.en;
  }

  function lookup(path) {
    const parts = path.split(".");
    let value = dictionaries[activeLocale];
    for (const part of parts) {
      if (!value || typeof value !== "object" || !(part in value)) return undefined;
      value = value[part];
    }
    return typeof value === "string" ? value : undefined;
  }

  function translate(key, values) {
    let value = lookup(key);
    if (value === undefined && activeLocale !== "en") {
      value = lookupIn(dictionaries.en, key);
    }
    if (value === undefined) return key;
    const replacements = values || {};
    return value.replace(/\{\{(\w+)\}\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(replacements, name) ? String(replacements[name]) : match;
    });
  }

  function lookupIn(dictionary, path) {
    let value = dictionary;
    for (const part of path.split(".")) {
      if (!value || typeof value !== "object" || !(part in value)) return undefined;
      value = value[part];
    }
    return typeof value === "string" ? value : undefined;
  }

  function applyTranslations(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach(function (element) {
      element.textContent = translate(element.getAttribute("data-i18n"));
    });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach(function (element) {
      element.setAttribute("placeholder", translate(element.getAttribute("data-i18n-placeholder")));
    });
    scope.querySelectorAll("[data-i18n-attr]").forEach(function (element) {
      const pairs = element.getAttribute("data-i18n-attr").split(",");
      pairs.forEach(function (pair) {
        const parts = pair.trim().split(":");
        if (parts.length === 2) element.setAttribute(parts[0].trim(), translate(parts[1].trim()));
      });
    });
    document.documentElement.lang = activeLocale;
    updateLanguagePickers();
  }

  function updateLanguagePickers() {
    document.querySelectorAll("[data-language-picker]").forEach(function (picker) {
      const current = picker.querySelector("[data-language-current]");
      if (current) current.textContent = LANGUAGE_BADGES[activeLocale] || LANGUAGE_BADGES.en;
      picker.querySelectorAll("[data-language-option]").forEach(function (option) {
        option.setAttribute("aria-selected", option.dataset.locale === activeLocale ? "true" : "false");
      });
    });
  }

  function pickerOptions(picker) {
    return Array.from(picker.querySelectorAll("[data-language-option]"));
  }

  function menuCloseDelay(menu) {
    const style = window.getComputedStyle(menu);
    const toMilliseconds = function (value) {
      const amount = Number.parseFloat(value) || 0;
      return value.trim().endsWith("ms") ? amount : amount * 1000;
    };
    const durations = style.transitionDuration.split(",").map(toMilliseconds);
    const delays = style.transitionDelay.split(",").map(toMilliseconds);
    return Math.max.apply(null, durations.map(function (duration, index) {
      return duration + delays[index % delays.length];
    })) + 24;
  }

  function setPickerOpen(picker, open, returnFocus, immediate) {
    const trigger = picker.querySelector(".language-trigger");
    const menu = picker.querySelector(".language-menu");
    if (!trigger || !menu) return;
    if (picker.closeTimer) window.clearTimeout(picker.closeTimer);

    if (open) {
      menu.hidden = false;
      picker.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      if (immediate) picker.classList.add("without-motion");
      if (immediate) menu.setAttribute("data-open", "true");
      window.requestAnimationFrame(function () {
        if (immediate) window.requestAnimationFrame(function () { picker.classList.remove("without-motion"); });
        else if (picker.classList.contains("is-open")) menu.setAttribute("data-open", "true");
      });
      return;
    }

    if (immediate) picker.classList.add("without-motion");
    picker.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    menu.removeAttribute("data-open");
    if (immediate) {
      menu.hidden = true;
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { picker.classList.remove("without-motion"); });
      });
    } else {
      picker.closeTimer = window.setTimeout(function () {
        if (!picker.classList.contains("is-open")) menu.hidden = true;
      }, menuCloseDelay(menu));
    }
    if (returnFocus) trigger.focus();
  }

  function wireLanguagePickers() {
    document.querySelectorAll("[data-language-picker]").forEach(function (picker) {
      const trigger = picker.querySelector(".language-trigger");
      const menu = picker.querySelector(".language-menu");
      const options = pickerOptions(picker);
      if (!trigger || !menu) return;

      trigger.addEventListener("click", function (event) {
        setPickerOpen(picker, trigger.getAttribute("aria-expanded") !== "true", false, event.detail === 0);
      });
      trigger.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && trigger.getAttribute("aria-expanded") === "true") {
          event.preventDefault();
          setPickerOpen(picker, false, true, true);
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        setPickerOpen(picker, true, false, true);
        const selected = options.find(function (option) { return option.dataset.locale === activeLocale; });
        (selected || options[0])?.focus();
      });

      options.forEach(function (option, index) {
        option.addEventListener("click", function (event) {
          setPickerOpen(picker, false, true, event.detail === 0);
          setLanguage(option.dataset.locale);
        });
        option.addEventListener("keydown", function (event) {
          let nextIndex = index;
          if (event.key === "ArrowDown") nextIndex = (index + 1) % options.length;
          else if (event.key === "ArrowUp") nextIndex = (index - 1 + options.length) % options.length;
          else if (event.key === "Home") nextIndex = 0;
          else if (event.key === "End") nextIndex = options.length - 1;
          else if (event.key === "Escape") {
            event.preventDefault();
            setPickerOpen(picker, false, true, true);
            return;
          } else if (event.key === "Tab") {
            setPickerOpen(picker, false, false, true);
            return;
          } else return;
          event.preventDefault();
          options[nextIndex].focus();
        });
      });
    });

    document.addEventListener("pointerdown", function (event) {
      document.querySelectorAll("[data-language-picker].is-open").forEach(function (picker) {
        if (!picker.contains(event.target)) setPickerOpen(picker, false);
      });
    });
  }

  async function setLanguage(locale) {
    if (!SUPPORTED.includes(locale)) return;
    activeLocale = locale;
    updateLanguagePickers();
    await loadDictionary(locale);
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch (error) {
      // The app remains usable when browser storage is disabled.
    }
    applyTranslations();
    window.dispatchEvent(new CustomEvent("dreary:languagechange", { detail: { locale: locale } }));
  }

  const ready = (async function () {
    activeLocale = detectLocale();
    updateLanguagePickers();
    await loadDictionary(activeLocale);
    if (!dictionaries[activeLocale] || Object.keys(dictionaries[activeLocale]).length === 0) {
      activeLocale = "en";
      await loadDictionary("en");
    }
    applyTranslations();
  })();

  wireLanguagePickers();

  window.drearyI18n = {
    ready: ready,
    t: translate,
    setLanguage: setLanguage,
    getLanguage: function () { return activeLocale; },
    supported: SUPPORTED.slice()
  };
})();
