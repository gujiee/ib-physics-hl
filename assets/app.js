/* ==========================================================================
   题库前端脚本
   - 首页：按难度 / 知识点 / 关键词筛选，无需后端
   - 题目页：选择选项 → 立即判定 + 显示解析；答案记在 localStorage 里，刷新不丢
   - 公式统一交给 KaTeX 的 auto-render 处理，支持 $...$、$$...$$、\(...\)
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- 通用：渲染公式 ---------- */

  function renderMath(root) {
    if (typeof window.renderMathInElement !== "function") return;
    try {
      window.renderMathInElement(root || document.body, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true }
        ],
        throwOnError: false,
        ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"]
      });
    } catch (err) {
      console.warn("KaTeX render failed:", err);
    }
  }

  /* ---------- 首页筛选 ---------- */

  function initIndex() {
    var grid = document.querySelector("[data-grid]");
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll("[data-card]"));
    var diffButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter-difficulty]"));
    var topicButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter-topic]"));
    var search = document.querySelector("[data-search]");
    var countEl = document.querySelector("[data-count]");
    var resetBtn = document.querySelector("[data-reset]");
    var emptyEl = document.querySelector("[data-empty]");

    var state = { difficulty: "all", topic: "all", q: "" };

    // 预先算好每个筛选项的题数
    var topicCounts = {};
    var diffCounts = {};
    cards.forEach(function (card) {
      var t = card.getAttribute("data-topic");
      var d = card.getAttribute("data-difficulty");
      topicCounts[t] = (topicCounts[t] || 0) + 1;
      diffCounts[d] = (diffCounts[d] || 0) + 1;
    });
    topicButtons.forEach(function (btn) {
      var key = btn.getAttribute("data-filter-topic");
      var n = key === "all" ? cards.length : topicCounts[key] || 0;
      var badge = btn.querySelector(".n");
      if (badge) badge.textContent = n;
    });
    diffButtons.forEach(function (btn) {
      var key = btn.getAttribute("data-filter-difficulty");
      var n = key === "all" ? cards.length : diffCounts[key] || 0;
      var badge = btn.querySelector(".n");
      if (badge) badge.textContent = n;
    });

    function apply() {
      var q = state.q.trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var okTopic = state.topic === "all" || card.getAttribute("data-topic") === state.topic;
        var okDiff = state.difficulty === "all" || card.getAttribute("data-difficulty") === state.difficulty;
        var okQ = !q || (card.getAttribute("data-text") || "").toLowerCase().indexOf(q) !== -1;
        var visible = okTopic && okDiff && okQ;
        card.hidden = !visible;
        if (visible) shown++;
      });

      if (countEl) countEl.textContent = shown;
      if (emptyEl) emptyEl.hidden = shown !== 0;
      var filtered = state.topic !== "all" || state.difficulty !== "all" || q !== "";
      if (resetBtn) resetBtn.hidden = !filtered;

      diffButtons.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-filter-difficulty") === state.difficulty));
      });
      topicButtons.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-filter-topic") === state.topic));
      });
    }

    diffButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.difficulty = btn.getAttribute("data-filter-difficulty");
        apply();
      });
    });
    topicButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.topic = btn.getAttribute("data-filter-topic");
        apply();
      });
    });
    if (search) {
      search.addEventListener("input", function () {
        state.q = search.value;
        apply();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state = { difficulty: "all", topic: "all", q: "" };
        if (search) search.value = "";
        apply();
      });
    }

    // 支持从 URL 带条件进来，例如 index.html?difficulty=3&topic=waves
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get("difficulty")) state.difficulty = params.get("difficulty");
      if (params.get("topic")) state.topic = params.get("topic");
      if (params.get("q")) {
        state.q = params.get("q");
        if (search) search.value = state.q;
      }
    } catch (e) { /* 老浏览器忽略 */ }

    apply();
  }

  /* ---------- 题目页答题 ---------- */

  var STORE_KEY = "qb.answers.v1";

  function readStore() {
    try {
      return JSON.parse(window.localStorage.getItem(STORE_KEY) || "{}");
    } catch (e) {
      return {};
    }
  }

  function writeStore(obj) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(obj));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  function initQuestion() {
    var main = document.querySelector("[data-question]");
    if (!main) return;

    var id = main.getAttribute("data-question");
    var answer = main.getAttribute("data-answer");
    var opts = Array.prototype.slice.call(main.querySelectorAll("[data-option]"));
    var revealBtn = document.querySelector("[data-reveal]");
    var answerBox = document.querySelector("[data-answer-box]");
    var verdictEl = document.querySelector("[data-verdict]");
    var hintEl = document.querySelector("[data-hint]");

    if (!opts.length) {
      // 结构化大题：没有选项，只需要展开评分细则
      function openAnswer() {
        if (!answerBox) return;
        answerBox.hidden = false;
        if (revealBtn) revealBtn.hidden = true;
        if (hintEl) hintEl.hidden = true;
      }
      if (revealBtn) revealBtn.addEventListener("click", openAnswer);
      document.addEventListener("keydown", function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        var tag = (ev.target && ev.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (ev.key === " " && answerBox && answerBox.hidden) {
          openAnswer();
          ev.preventDefault();
        }
      });
      return;
    }


    var chosen = null;
    var revealed = false;

    function paint() {
      opts.forEach(function (btn) {
        var key = btn.getAttribute("data-option");
        btn.classList.remove("is-selected", "is-correct", "is-wrong");
        if (key === chosen) btn.classList.add("is-selected");
        if (revealed) {
          if (key === answer) btn.classList.add("is-correct");
          else if (key === chosen) btn.classList.add("is-wrong");
          btn.setAttribute("disabled", "disabled");
        } else {
          btn.removeAttribute("disabled");
        }
      });
    }

    function showVerdict() {
      if (!answerBox) return;
      answerBox.hidden = false;
      if (verdictEl) {
        if (!chosen) {
          verdictEl.textContent = "正确答案：" + answer;
          verdictEl.style.color = "";
        } else if (chosen === answer) {
          verdictEl.textContent = "回答正确 — 正确答案：" + answer;
        } else {
          verdictEl.textContent = "回答错误 — 你选了 " + chosen + "，正确答案：" + answer;
        }
      }
      if (revealBtn) revealBtn.hidden = true;
      if (hintEl) hintEl.hidden = true;
    }

    function choose(key) {
      chosen = key;
      revealed = true;
      paint();
      showVerdict();
      var store = readStore();
      store[id] = key;
      writeStore(store);
    }

    opts.forEach(function (btn) {
      btn.addEventListener("click", function () {
        choose(btn.getAttribute("data-option"));
      });
    });

    if (revealBtn) {
      revealBtn.addEventListener("click", function () {
        revealed = true;
        paint();
        showVerdict();
      });
    }

    document.addEventListener("keydown", function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      var key = ev.key.toUpperCase();
      if (key >= "A" && key <= "D") {
        choose(key);
        ev.preventDefault();
      } else if (key >= "1" && key <= "4" && !revealed) {
        choose("ABCD".charAt(Number(key) - 1));
        ev.preventDefault();
      } else if (key === " " && !revealed) {
        revealed = true;
        paint();
        showVerdict();
        ev.preventDefault();
      }
    });

    // 恢复上次作答
    var store = readStore();
    if (store[id] && /^[ABCD]$/.test(store[id])) {
      chosen = store[id];
      revealed = true;
      paint();
      showVerdict();
    } else {
      paint();
    }
  }

  /* ---------- 启动 ---------- */

  function boot() {
    renderMath(document.body);
    initIndex();
    initQuestion();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
