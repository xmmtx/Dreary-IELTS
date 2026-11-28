(function () {
  "use strict";

  const STORAGE_KEY = "dreary-ielts:language";
  const SUPPORTED = ["zh-CN", "zh-TW", "en"];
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
    const selector = document.getElementById("language-select");
    if (selector) selector.value = activeLocale;
  }

  async function setLanguage(locale) {
    if (!SUPPORTED.includes(locale)) return;
    activeLocale = locale;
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
    await loadDictionary(activeLocale);
    if (!dictionaries[activeLocale] || Object.keys(dictionaries[activeLocale]).length === 0) {
      activeLocale = "en";
      await loadDictionary("en");
    }
    applyTranslations();
  })();

  document.addEventListener("change", function (event) {
    if (event.target && event.target.id === "language-select") setLanguage(event.target.value);
  });

  window.drearyI18n = {
    ready: ready,
    t: translate,
    setLanguage: setLanguage,
    getLanguage: function () { return activeLocale; },
    supported: SUPPORTED.slice()
  };
})();
