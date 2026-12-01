(function () {
  "use strict";

  const PREFS_KEY = "dreary-ielts:preferences";
  const ANSWER_PREFIX = "dreary-ielts:answers:";
  const FONT_SIZES = ["small", "medium", "large"];
  const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5];
  const $ = function (selector) { return document.querySelector(selector); };
  const app = $("#listening-app");
  const audio = new Audio();
  audio.preload = "metadata";

  function readJson(key, fallback) {
    try {
      const value = window.localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // Storage can be unavailable in private or restricted browser sessions.
    }
  }

  const savedPreferences = readJson(PREFS_KEY, {});
  const preferences = savedPreferences && typeof savedPreferences === "object" ? savedPreferences : {};
  const state = {
    exercises: [],
    activeId: "",
    version: preferences.version === "full" ? "full" : "prep",
    fontSize: FONT_SIZES.includes(preferences.fontSize) ? preferences.fontSize : "medium",
    playbackRate: PLAYBACK_RATES.includes(Number(preferences.playbackRate)) ? Number(preferences.playbackRate) : 1,
    searchQuery: "",
    answers: [],
    checked: false
  };

  function i18n() {
    return window.drearyI18n;
  }

  function t(key, values) {
    return i18n() ? i18n().t(key, values) : key;
  }

  function savePreferences() {
    writeJson(PREFS_KEY, {
      exerciseId: state.activeId,
      version: state.version,
      fontSize: state.fontSize,
      playbackRate: state.playbackRate
    });
  }

  function activeExercise() {
    return state.exercises.find(function (exercise) {
      return exercise.id === state.activeId;
    }) || state.exercises[0] || null;
  }

  function activeVersion() {
    const exercise = activeExercise();
    return exercise && exercise.versions ? exercise.versions[state.version] : null;
  }

  function localizedTitle(exercise) {
    if (!exercise) return "";
    const locale = i18n() ? i18n().getLanguage() : "en";
    return (exercise.localizedTitles && exercise.localizedTitles[locale]) || exercise.title;
  }

  function exerciseSubtitle(exercise) {
    const locale = i18n() ? i18n().getLanguage() : "en";
    return locale === "en" ? t("library.track") : (exercise.title || t("library.track"));
  }

  function answerKey(exerciseId, version) {
    return ANSWER_PREFIX + exerciseId + ":" + version;
  }

  function loadAnswers(exerciseId, version) {
    const result = readJson(answerKey(exerciseId, version), []);
    return Array.isArray(result) ? result : [];
  }

  function saveAnswers() {
    const inputs = Array.from(document.querySelectorAll(".gap-input"));
    state.answers = inputs.map(function (input) { return input.value; });
    const exercise = activeExercise();
    if (exercise) writeJson(answerKey(exercise.id, state.version), state.answers);
    updateCompletionCount();
  }

  function updateCompletionCount() {
    const inputs = Array.from(document.querySelectorAll(".gap-input"));
    const completed = inputs.filter(function (input) { return input.value.trim().length > 0; }).length;
    $("#completion-count").innerHTML = completed + " / " + inputs.length + " <span>" + t("footer.complete") + "</span>";
  }

  function renderExerciseList() {
    const list = $("#exercise-list");
    if (!list) return;
    list.replaceChildren();
    const query = state.searchQuery.trim().toLocaleLowerCase();
    const indexQuery = query.replace(/^(?:#|no\.?\s*)/i, "").trim().replace(/^0+(?=\d)/, "");
    const isIndexSearch = /^\d+$/.test(indexQuery);
    const filtered = state.exercises.filter(function (exercise) {
      if (!query) return true;
      if (isIndexSearch) return String(exercise.index).includes(indexQuery);
      const titles = [exercise.title].concat(Object.values(exercise.localizedTitles || {})).join(" ");
      return titles.toLocaleLowerCase().includes(query);
    });
    $("#library-count").textContent = t("library.count", { count: filtered.length });

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-search";
      empty.textContent = t("library.noResults");
      list.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach(function (exercise) {
      const button = document.createElement("button");
      button.className = "exercise-item" + (exercise.id === state.activeId ? " is-active" : "");
      button.type = "button";
      button.setAttribute("aria-current", exercise.id === state.activeId ? "true" : "false");
      button.dataset.exerciseId = exercise.id;

      const number = document.createElement("span");
      number.className = "exercise-number";
      number.textContent = String(exercise.index).padStart(2, "0");
      const copy = document.createElement("span");
      copy.className = "exercise-copy";
      const title = document.createElement("span");
      title.className = "exercise-title";
      title.textContent = localizedTitle(exercise);
      const subtitle = document.createElement("span");
      subtitle.className = "exercise-subtitle";
      subtitle.textContent = exerciseSubtitle(exercise);
      copy.append(title, subtitle);
      const activeMark = document.createElement("span");
      activeMark.className = "exercise-active-mark";
      activeMark.setAttribute("aria-hidden", "true");
      activeMark.textContent = "·";
      button.append(number, copy, activeMark);
      button.addEventListener("click", function () {
        loadExercise(exercise.id);
        closeSidebar();
      });
      const item = document.createElement("div");
      item.setAttribute("role", "listitem");
      item.appendChild(button);
      fragment.appendChild(item);
    });
    list.appendChild(fragment);
  }

  function renderLyrics() {
    const container = $("#lyric-lines");
    const version = activeVersion();
    if (!container) return;
    container.replaceChildren();
    container.classList.remove("font-small", "font-medium", "font-large");
    container.classList.add("font-" + state.fontSize);
    const shouldRecheck = state.checked;
    state.answers = loadAnswers(state.activeId, state.version);
    clearFeedback();

    if (!version || !Array.isArray(version.lyrics) || version.lyrics.length === 0) {
      const placeholder = document.createElement("p");
      placeholder.className = "lyrics-placeholder";
      placeholder.textContent = t("listening.noExercises");
      container.appendChild(placeholder);
      updateCompletionCount();
      return;
    }

    let gapIndex = 0;
    version.lyrics.forEach(function (lineText, lineIndex) {
      const paragraph = document.createElement("p");
      paragraph.className = "lyric-line";
      const lineNumber = document.createElement("span");
      lineNumber.className = "lyric-line-number";
      lineNumber.setAttribute("aria-hidden", "true");
      lineNumber.textContent = String(lineIndex + 1).padStart(2, "0");
      paragraph.appendChild(lineNumber);

      const placeholderPattern = /\{\{([^{}]+)\}\}/g;
      let cursor = 0;
      let match;
      while ((match = placeholderPattern.exec(lineText)) !== null) {
        if (match.index > cursor) paragraph.appendChild(document.createTextNode(lineText.slice(cursor, match.index)));
        const answer = match[1].trim();
        const wrap = document.createElement("span");
        wrap.className = "gap-wrap";
        const input = document.createElement("input");
        input.className = "gap-input";
        input.type = "text";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.autocapitalize = "off";
        input.dataset.answer = answer;
        input.dataset.gapIndex = String(gapIndex);
        input.style.setProperty("--gap-width", Math.max(76, Math.min(170, answer.length * 12 + 28)) + "px");
        input.value = state.answers[gapIndex] || "";
        input.setAttribute("aria-label", t("lyrics.blank", { number: gapIndex + 1 }));
        const reveal = document.createElement("span");
        reveal.className = "answer-reveal";
        reveal.hidden = true;
        reveal.textContent = t("feedback.correctWord", { answer: answer });
        wrap.append(input, reveal);
        paragraph.appendChild(wrap);
        bindGapInput(input);
        gapIndex += 1;
        cursor = placeholderPattern.lastIndex;
      }
      if (cursor < lineText.length) paragraph.appendChild(document.createTextNode(lineText.slice(cursor)));
      container.appendChild(paragraph);
    });

    $("#paper-version-label").textContent = t(state.version === "full" ? "player.fullTag" : "player.prepTag");
    updateCompletionCount();
    if (shouldRecheck) {
      checkAnswers();
    } else if (state.answers.some(function (answer) { return String(answer).trim(); })) {
      showFeedback(t("feedback.draft"), "");
    }
  }

  function bindGapInput(input) {
    input.addEventListener("input", function () {
      if (state.checked) {
        state.checked = false;
        clearFeedback();
        document.querySelectorAll(".gap-input").forEach(function (gap) {
          gap.classList.remove("is-correct", "is-incorrect");
          gap.removeAttribute("aria-invalid");
          const reveal = gap.parentElement.querySelector(".answer-reveal");
          if (reveal) reveal.hidden = true;
        });
      }
      saveAnswers();
      showFeedback(t("feedback.draft"), "");
    });

    input.addEventListener("keydown", function (event) {
      const inputs = Array.from(document.querySelectorAll(".gap-input"));
      const index = inputs.indexOf(input);
      const next = inputs[index + 1];
      const scrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      if (event.key === "Enter") {
        event.preventDefault();
        (next || inputs[0]).focus();
        (next || inputs[0]).scrollIntoView({ behavior: scrollBehavior, block: "center" });
      } else if (event.key === "Tab" && !event.shiftKey && next) {
        event.preventDefault();
        next.focus();
        next.scrollIntoView({ behavior: scrollBehavior, block: "center" });
      }
    });
  }

  function clearFeedback() {
    const feedback = $("#answer-feedback");
    feedback.textContent = "";
    feedback.classList.remove("is-success", "is-error", "is-visible");
  }

  function showFeedback(message, tone) {
    const feedback = $("#answer-feedback");
    feedback.textContent = message;
    feedback.classList.remove("is-success", "is-error");
    feedback.classList.add("is-visible");
    if (tone) feedback.classList.add("is-" + tone);
  }

  function normalizeAnswer(value) {
    return value.trim().toLocaleLowerCase().replace(/[’]/g, "'").replace(/[.,!?;:"'()]/g, "");
  }

  function checkAnswers() {
    const inputs = Array.from(document.querySelectorAll(".gap-input"));
    if (inputs.length === 0) return;
    let correct = 0;
    inputs.forEach(function (input) {
      const expected = normalizeAnswer(input.dataset.answer || "");
      const actual = normalizeAnswer(input.value || "");
      const isCorrect = actual.length > 0 && actual === expected;
      const reveal = input.parentElement.querySelector(".answer-reveal");
      input.classList.toggle("is-correct", isCorrect);
      input.classList.toggle("is-incorrect", !isCorrect);
      input.setAttribute("aria-invalid", isCorrect ? "false" : "true");
      if (reveal) reveal.hidden = isCorrect;
      if (isCorrect) correct += 1;
    });
    state.checked = true;
    saveAnswers();
    if (correct === inputs.length) {
      showFeedback(t("feedback.allCorrect", { total: inputs.length }), "success");
    } else {
      showFeedback(t("feedback.result", { correct: correct, total: inputs.length }), "error");
    }
  }

  function clearAnswers() {
    const exercise = activeExercise();
    if (!exercise) return;
    state.checked = false;
    state.answers = [];
    try {
      window.localStorage.removeItem(answerKey(exercise.id, state.version));
    } catch (error) {
      // Keep the current exercise usable when browser storage is disabled.
    }
    document.querySelectorAll(".gap-input").forEach(function (input) {
      input.value = "";
      input.removeAttribute("aria-invalid");
      input.classList.remove("is-correct", "is-incorrect");
      const reveal = input.parentElement.querySelector(".answer-reveal");
      if (reveal) reveal.hidden = true;
    });
    clearFeedback();
    updateCompletionCount();
  }

  function loadExercise(exerciseId) {
    const exercise = state.exercises.find(function (item) { return item.id === exerciseId; });
    if (!exercise) return;
    if (exercise.id === state.activeId) return;
    state.activeId = exercise.id;
    state.answers = loadAnswers(exercise.id, state.version);
    state.checked = false;
    renderExercise(true);
  }

  function renderExercise(animate) {
    const exercise = activeExercise();
    if (!exercise) return;
    $("#current-track-index").textContent = String(exercise.index).padStart(2, "0");
    $("#current-track-title").textContent = localizedTitle(exercise);
    $("#track-position").textContent = t("footer.position", {
      title: localizedTitle(exercise),
      version: t(state.version === "full" ? "player.full" : "player.prep"),
      current: exercise.index,
      total: state.exercises.length
    });
    document.querySelectorAll(".version-button").forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.version === state.version ? "true" : "false");
    });
    $(".version-switch").dataset.activeVersion = state.version;
    renderExerciseList();
    renderLyrics();
    configureAudio();
    savePreferences();
    updateDynamicLabels();
    if (animate) animatePracticeSwitch();
  }

  function animatePracticeSwitch() {
    if (!Element.prototype.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    [
      { element: $("#current-track-title"), duration: 220, delay: 0, from: "translateX(7px)" },
      { element: $(".lyrics-paper"), duration: 320, delay: 24, from: "translateY(10px) scale(0.992)" },
      { element: $("#track-position"), duration: 240, delay: 36, from: "translateY(4px)" }
    ].forEach(function (item) {
      if (!item.element) return;
      item.element.getAnimations().forEach(function (animation) { animation.cancel(); });
      item.element.animate([
        { opacity: 0, transform: item.from },
        { opacity: 1, transform: "translate(0, 0) scale(1)" }
      ], {
        duration: item.duration,
        delay: item.delay,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)"
      });
    });
  }

  function setVersion(version) {
    if (version !== "full" && version !== "prep") return;
    if (!activeExercise() || !activeExercise().versions[version]) return;
    if (state.version === version) return;
    state.version = version;
    state.answers = loadAnswers(state.activeId, version);
    state.checked = false;
    renderExercise(true);
  }

  function closeSidebar() {
    app.classList.remove("sidebar-open");
    $("#menu-toggle").setAttribute("aria-expanded", "false");
  }

  function toggleSidebar() {
    const isOpen = app.classList.toggle("sidebar-open");
    $("#menu-toggle").setAttribute("aria-expanded", isOpen ? "true" : "false");
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.floor(seconds);
    const minutes = Math.floor(whole / 60);
    const remainder = String(whole % 60).padStart(2, "0");
    return minutes + ":" + remainder;
  }

  function mediaStart() {
    const version = activeVersion();
    return version && Number.isFinite(Number(version.startSec)) ? Number(version.startSec) : 0;
  }

  function configuredEndSec() {
    const version = activeVersion();
    if (!version) return 0;

    const endTime = version.endTime;
    if (endTime && typeof endTime === "object") {
      const minutes = endTime.minutes === undefined || endTime.minutes === null || endTime.minutes === "" ? 0 : Number(endTime.minutes);
      const seconds = endTime.seconds === undefined || endTime.seconds === null || endTime.seconds === "" ? 0 : Number(endTime.seconds);
      if (Number.isFinite(minutes) && minutes >= 0 && Number.isFinite(seconds) && seconds >= 0) {
        const totalSeconds = Math.floor(minutes * 60 + seconds);
        if (totalSeconds > 0) return totalSeconds;
      }
    }

    const seconds = Number(version.endSec);
    return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  }

  function mediaEnd() {
    const start = mediaStart();
    const end = configuredEndSec();
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (end > start) return duration > 0 ? Math.min(end, duration) : end;
    return duration;
  }

  function updateProgress() {
    const start = mediaStart();
    const end = mediaEnd();
    const duration = Math.max(0, end - start);
    const current = Math.max(0, audio.currentTime - start);
    const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
    const scrubber = $("#audio-scrubber");
    scrubber.value = String(Math.round(ratio * 1000));
    scrubber.style.setProperty("--progress", (ratio * 100) + "%");
    $("#current-time").textContent = formatTime(current);
    $("#total-time").textContent = formatTime(duration);
  }

  function configureAudio() {
    const version = activeVersion();
    const source = version && typeof version.audio === "string" ? version.audio.trim() : "";
    audio.pause();

    if (!source) {
      audio.removeAttribute("src");
      audio.load();
      setAudioControlsEnabled(false);
      updateProgress();
      return;
    }

    audio.src = source;
    audio.playbackRate = state.playbackRate;
    audio.load();
    setAudioControlsEnabled(true);
    updateProgress();
  }

  function setAudioControlsEnabled(enabled) {
    ["play-button", "rewind-button", "forward-button", "restart-button", "playback-speed-trigger", "audio-scrubber"].forEach(function (id) {
      $("#" + id).disabled = !enabled;
    });
  }

  function updatePlaybackRateControl() {
    const label = state.playbackRate === 1 ? "1.0×" : String(state.playbackRate) + "×";
    $("#playback-speed-current").textContent = label;
    document.querySelectorAll("#playback-speed-options [data-speed]").forEach(function (option) {
      option.setAttribute("aria-selected", Number(option.dataset.speed) === state.playbackRate ? "true" : "false");
    });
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

  function setSpeedMenuOpen(open, returnFocus, immediate) {
    const picker = $("#speed-control");
    const trigger = $("#playback-speed-trigger");
    const menu = $("#playback-speed-options");
    if (!picker || !trigger || !menu) return;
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

  function choosePlaybackRate(rate) {
    const value = Number(rate);
    if (!PLAYBACK_RATES.includes(value)) return;
    state.playbackRate = value;
    audio.playbackRate = value;
    updatePlaybackRateControl();
    savePreferences();
  }

  function wirePlaybackRatePicker() {
    const picker = $("#speed-control");
    const trigger = $("#playback-speed-trigger");
    const options = Array.from(picker.querySelectorAll("[data-speed]"));

    trigger.addEventListener("click", function (event) {
      setSpeedMenuOpen(trigger.getAttribute("aria-expanded") !== "true", false, event.detail === 0);
    });
    trigger.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && trigger.getAttribute("aria-expanded") === "true") {
        event.preventDefault();
        event.stopPropagation();
        setSpeedMenuOpen(false, true, true);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      setSpeedMenuOpen(true, false, true);
      const selected = options.find(function (option) { return Number(option.dataset.speed) === state.playbackRate; });
      (selected || options[0])?.focus();
    });

    options.forEach(function (option, index) {
      option.addEventListener("click", function (event) {
        choosePlaybackRate(option.dataset.speed);
        setSpeedMenuOpen(false, true, event.detail === 0);
      });
      option.addEventListener("keydown", function (event) {
        let nextIndex = index;
        if (event.key === "ArrowDown") nextIndex = (index + 1) % options.length;
        else if (event.key === "ArrowUp") nextIndex = (index - 1 + options.length) % options.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = options.length - 1;
        else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setSpeedMenuOpen(false, true, true);
          return;
        } else if (event.key === "Tab") {
          setSpeedMenuOpen(false, false, true);
          return;
        } else return;
        event.preventDefault();
        options[nextIndex].focus();
      });
    });

    document.addEventListener("pointerdown", function (event) {
      if (picker.classList.contains("is-open") && !picker.contains(event.target)) {
        setSpeedMenuOpen(false, false, false);
      }
    });
  }

  function setPlaybackPosition(seconds) {
    if (!audio.src) return;
    const start = mediaStart();
    const end = mediaEnd() || (Number.isFinite(audio.duration) ? audio.duration : 0);
    const upper = Math.max(start, end);
    audio.currentTime = Math.min(upper, Math.max(start, seconds));
    updateProgress();
  }

  async function togglePlayback() {
    if (!audio.src) return;
    if (audio.paused) {
      try {
        await audio.play();
      } catch (error) {
        console.error("Unable to play listening audio.", error);
        updateDynamicLabels();
      }
    } else {
      audio.pause();
    }
  }

  function setFontSize() {
    const current = FONT_SIZES.indexOf(state.fontSize);
    state.fontSize = FONT_SIZES[(current + 1) % FONT_SIZES.length];
    $("#lyric-lines").classList.remove("font-small", "font-medium", "font-large");
    $("#lyric-lines").classList.add("font-" + state.fontSize);
    savePreferences();
    updateDynamicLabels();
  }

  function wireEvents() {
    $("#exercise-search").addEventListener("input", function (event) {
      state.searchQuery = event.target.value;
      renderExerciseList();
    });
    $("#random-exercise").addEventListener("click", function () {
      if (state.exercises.length === 0) return;
      const options = state.exercises.filter(function (exercise) { return exercise.id !== state.activeId; });
      const pool = options.length > 0 ? options : state.exercises;
      const choice = pool[Math.floor(Math.random() * pool.length)];
      loadExercise(choice.id);
    });
    document.querySelectorAll(".version-button").forEach(function (button) {
      button.addEventListener("click", function () { setVersion(button.dataset.version); });
    });
    $("#play-button").addEventListener("click", togglePlayback);
    $("#rewind-button").addEventListener("click", function () { setPlaybackPosition(audio.currentTime - 5); });
    $("#forward-button").addEventListener("click", function () { setPlaybackPosition(audio.currentTime + 5); });
    $("#restart-button").addEventListener("click", function () { setPlaybackPosition(mediaStart()); });
    wirePlaybackRatePicker();
    $("#audio-scrubber").addEventListener("input", function (event) {
      const start = mediaStart();
      const end = mediaEnd();
      if (end <= start) return;
      const ratio = Number(event.target.value) / 1000;
      setPlaybackPosition(start + (end - start) * ratio);
    });
    $("#check-answers").addEventListener("click", checkAnswers);
    $("#clear-answers").addEventListener("click", clearAnswers);
    $("#font-size-button").addEventListener("click", setFontSize);
    $("#menu-toggle").addEventListener("click", toggleSidebar);
    $("#sidebar-backdrop").addEventListener("click", closeSidebar);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeSidebar();
      if (event.code !== "Space") return;
      const target = event.target;
      const isTyping = target && (target.matches("input, textarea, select, button, a, [contenteditable='true']") || target.closest("[contenteditable='true']"));
      if (isTyping) return;
      event.preventDefault();
      togglePlayback();
    });
    window.addEventListener("dreary:languagechange", function () {
      renderExerciseList();
      if (activeExercise()) {
        $("#current-track-title").textContent = localizedTitle(activeExercise());
        $("#track-position").textContent = t("footer.position", {
          title: localizedTitle(activeExercise()),
          version: t(state.version === "full" ? "player.full" : "player.prep"),
          current: activeExercise().index,
          total: state.exercises.length
        });
        renderLyrics();
        $("#paper-version-label").textContent = t(state.version === "full" ? "player.fullTag" : "player.prepTag");
        animatePracticeSwitch();
      }
      updateDynamicLabels();
    });
    audio.addEventListener("loadedmetadata", function () {
      const start = mediaStart();
      if (start > 0 && audio.currentTime < start) audio.currentTime = start;
      updateProgress();
    });
    audio.addEventListener("timeupdate", function () {
      const end = configuredEndSec();
      if (end > mediaStart() && audio.currentTime >= end) {
        audio.pause();
        audio.currentTime = mediaStart();
      }
      updateProgress();
    });
    audio.addEventListener("play", function () {
      updateDynamicLabels();
    });
    audio.addEventListener("pause", function () {
      updateDynamicLabels();
    });
    audio.addEventListener("ended", function () {
      updateDynamicLabels();
      updateProgress();
    });
    audio.addEventListener("error", function () {
      if (!audio.src) return;
      console.error("Unable to load listening audio.", audio.error);
    });
  }

  function updateDynamicLabels() {
    const playLabel = audio.paused ? t("player.play") : t("player.pause");
    $("#play-label").textContent = playLabel;
    $("#play-button").classList.toggle("is-playing", !audio.paused);
    $("#play-button").setAttribute("aria-label", playLabel);
    $("#play-button").title = playLabel;
    $("#rewind-button").setAttribute("aria-label", t("player.rewind"));
    $("#rewind-button").title = t("player.rewind");
    $("#forward-button").setAttribute("aria-label", t("player.forward"));
    $("#forward-button").title = t("player.forward");
    $("#restart-button").setAttribute("aria-label", t("player.restart"));
    $("#restart-button").title = t("player.restart");
    $("#menu-toggle").setAttribute("aria-label", t("library.title"));
    $("#sidebar-backdrop").setAttribute("aria-label", t("library.title"));
    $("#font-size-button").setAttribute("aria-label", t("footer.font") + ": " + t("font." + state.fontSize));
  }

  async function initialize() {
    if (i18n()) await i18n().ready;
    updatePlaybackRateControl();
    try {
      const response = await fetch("/data/listening.json", { cache: "no-cache" });
      if (!response.ok) throw new Error("Unable to load exercise data");
      const data = await response.json();
      const exerciseFiles = Array.isArray(data.exercises) ? data.exercises : [];
      state.exercises = await Promise.all(exerciseFiles.map(async function (file) {
        if (typeof file !== "string" || !file.startsWith("/data/listening/") || !file.endsWith(".json")) {
          throw new Error("Invalid exercise file reference");
        }
        const exerciseResponse = await fetch(file, { cache: "no-cache" });
        if (!exerciseResponse.ok) throw new Error("Unable to load exercise file: " + file);
        return exerciseResponse.json();
      }));
      if (state.exercises.length === 0) throw new Error("Exercise library is empty");
      const preferredId = preferences.exerciseId;
      state.activeId = state.exercises.some(function (exercise) { return exercise.id === preferredId; })
        ? preferredId
        : state.exercises[0].id;
      const exercise = activeExercise();
      if (!exercise.versions[state.version]) state.version = "prep";
      renderExercise();
    } catch (error) {
      $("#current-track-title").textContent = t("listening.loadError");
      $("#current-track-index").textContent = "—";
      $("#exercise-list").textContent = t("listening.loadError");
      $("#lyric-lines").textContent = t("listening.loadError");
      setAudioControlsEnabled(false);
    }
  }

  wireEvents();
  initialize();
})();
