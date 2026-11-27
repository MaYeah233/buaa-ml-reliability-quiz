/**
 * 《可靠性中的机器学习》刷题系统主逻辑
 * 支持 5 题型、8 课次×6 来源多维筛选、离线 KaTeX 渲染、50 题 AI 参考蓝色不计分提醒、打印与云同步
 */
(function () {
  "use strict";

  var meta = window.QUIZ_META || { lessons: [], sources: [], types: [], v2Repo: {} };
  var allQuestions = window.QUIZ_QUESTIONS || [];
  var aiRefs = window.QUIZ_AI_REFS || {};
  var storage = window.QuizStorage;
  var state = storage.loadState();

  var sourceMap = {};
  (meta.sources || []).forEach(function (s) { sourceMap[s.id] = s; });

  var lessonMap = {};
  (meta.lessons || []).forEach(function (l) { lessonMap[l.id] = l; });

  var typeLabelMap = {
    judge: "判断题",
    single: "单选题",
    multi: "多选题",
    concept: "简答与讨论",
    calc: "计算解析"
  };

  var runtime = {
    filtered: [],
    currentIndex: 0,
    randomSeeds: {},
    multiPending: {},
    subjectiveRevealed: {},
    filterCollapsed: false
  };

  var el = {
    lessonChips: document.getElementById("lessonChips"),
    sourceChips: document.getElementById("sourceChips"),
    typeChips: document.getElementById("typeChips"),
    statusChips: document.getElementById("statusChips"),
    orderChips: document.getElementById("orderChips"),
    searchInput: document.getElementById("searchInput"),
    filterPanel: document.getElementById("filterPanel"),
    toggleFilterBtn: document.getElementById("toggleFilterBtn"),
    shuffleBtn: document.getElementById("shuffleBtn"),
    resetFilteredBtn: document.getElementById("resetFilteredBtn"),
    matchCountText: document.getElementById("matchCountText"),

    progressFill: document.getElementById("progressFill"),
    progressCounter: document.getElementById("progressCounter"),
    wrongPill: document.getElementById("wrongPill"),
    correctPill: document.getElementById("correctPill"),
    ungradedPill: document.getElementById("ungradedPill"),

    questionArea: document.getElementById("questionArea"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    nextUnansweredBtn: document.getElementById("nextUnansweredBtn"),

    printModalBtn: document.getElementById("printModalBtn"),
    printModal: document.getElementById("printModal"),
    closePrintModalBtn: document.getElementById("closePrintModalBtn"),
    printSummaryText: document.getElementById("printSummaryText"),
    printQuestionsOnlyBtn: document.getElementById("printQuestionsOnlyBtn"),
    printWithAnswersBtn: document.getElementById("printWithAnswersBtn"),
    printSheet: document.getElementById("printSheet"),

    themeBtn: document.getElementById("themeBtn"),
    syncModalBtn: document.getElementById("syncModalBtn"),
    syncDot: document.getElementById("syncDot"),
    syncBtnLabel: document.getElementById("syncBtnLabel"),

    drawerBtn: document.getElementById("drawerBtn"),
    drawer: document.getElementById("navDrawer"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    navGrid: document.getElementById("navGrid"),
    backdrop: document.getElementById("backdrop"),

    syncModal: document.getElementById("syncModal"),
    closeSyncModalBtn: document.getElementById("closeSyncModalBtn"),
    envStatusText: document.getElementById("envStatusText"),
    passphraseInput: document.getElementById("passphraseInput"),
    savePassphraseBtn: document.getElementById("savePassphraseBtn"),
    syncNowBtn: document.getElementById("syncNowBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    importMergeBtn: document.getElementById("importMergeBtn"),
    importOverwriteBtn: document.getElementById("importOverwriteBtn"),
    resetAllBtn: document.getElementById("resetAllBtn"),
    syncModalMsg: document.getElementById("syncModalMsg")
  };

  function applyTheme(theme) {
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      el.themeBtn.textContent = "🌙 暗黑";
    } else {
      document.documentElement.removeAttribute("data-theme");
      el.themeBtn.textContent = "☀️ 浅色";
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMathIn(container) {
    if (!container || !window.katex) return;
    var nodes = container.querySelectorAll(".latex");
    Array.prototype.forEach.call(nodes, function (node) {
      var tex = node.getAttribute("data-tex") || node.textContent || "";
      var display = node.getAttribute("data-display") === "true";
      try {
        window.katex.render(tex, node, {
          displayMode: display,
          throwOnError: false,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml"
        });
      } catch (err) {
        node.classList.add("katex-error");
      }
    });
  }

  function getRecord(qid) {
    return state.records[qid] || null;
  }

  function isDoneStatus(status) {
    return status === "correct" || status === "wrong" || status === "mastered" || status === "review" || status === "ungraded";
  }

  function isCorrectStatus(status) {
    return status === "correct" || status === "mastered";
  }

  function isWrongStatus(status) {
    return status === "wrong" || status === "review";
  }

  function isUngradedStatus(status) {
    return status === "ungraded";
  }

  function isUngradedQuestion(q) {
    return q.answerStatus === "missing" || Boolean(q.ambiguous);
  }

  function getAiRef(q) {
    return q.answerStatus === "missing" ? (aiRefs[q.id] || null) : null;
  }

  function formatRefHtml(rawHtml) {
    return String(rawHtml || "").replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, "$1");
  }

  function formatOptionAnswerLabel(type, ans) {
    if (ans === null || ans === undefined) return "未提供";
    if (type === "judge") return ans === true ? "√ 对" : "× 错";
    if (Array.isArray(ans)) return ans.join("");
    return String(ans);
  }

  function buildFilterChips() {
    var lessonHtml = '<button class="chip" data-lesson="all">全部 (' + allQuestions.length + ")</button>";
    (meta.lessons || []).forEach(function (l) {
      var lid = Number(l.id);
      var cnt = allQuestions.filter(function (q) {
        return Array.isArray(q.lessons) && q.lessons.indexOf(lid) >= 0;
      }).length;
      lessonHtml += '<button class="chip" data-lesson="' + escapeHtml(l.id) + '">' + escapeHtml(l.short) + " (" + cnt + ")</button>";
    });
    el.lessonChips.innerHTML = lessonHtml;

    var srcHtml = '<button class="chip" data-source="all">全部</button>';
    (meta.sources || []).forEach(function (s) {
      var cnt = allQuestions.filter(function (q) {
        return Array.isArray(q.sources) && q.sources.indexOf(s.id) >= 0;
      }).length;
      srcHtml += '<button class="chip" data-source="' + escapeHtml(s.id) + '">' + escapeHtml(s.short) + " (" + cnt + ")</button>";
    });
    el.sourceChips.innerHTML = srcHtml;

    var typeHtml = '<button class="chip" data-type="all">全部</button>';
    (meta.types || []).forEach(function (t) {
      var cnt = allQuestions.filter(function (q) { return q.type === t.id; }).length;
      typeHtml += '<button class="chip" data-type="' + escapeHtml(t.id) + '">' + escapeHtml(t.name) + " (" + cnt + ")</button>";
    });
    el.typeChips.innerHTML = typeHtml;

    updateFilterChipStates();
  }

  function updateFilterChipStates() {
    var f = state.filter;
    Array.prototype.forEach.call(el.lessonChips.querySelectorAll(".chip"), function (btn) {
      btn.classList.toggle("selected", btn.getAttribute("data-lesson") === f.lesson);
    });
    Array.prototype.forEach.call(el.sourceChips.querySelectorAll(".chip"), function (btn) {
      btn.classList.toggle("selected", btn.getAttribute("data-source") === f.source);
    });
    Array.prototype.forEach.call(el.typeChips.querySelectorAll(".chip"), function (btn) {
      btn.classList.toggle("selected", btn.getAttribute("data-type") === f.type);
    });
    Array.prototype.forEach.call(el.statusChips.querySelectorAll(".chip"), function (btn) {
      btn.classList.toggle("selected", btn.getAttribute("data-status") === f.status);
    });
    Array.prototype.forEach.call(el.orderChips.querySelectorAll(".chip"), function (btn) {
      btn.classList.toggle("selected", btn.getAttribute("data-order") === f.order);
    });
    el.shuffleBtn.style.display = f.order === "random" ? "inline-flex" : "none";
    el.searchInput.value = f.query || "";
  }

  function computeFiltered(preserveQuestionId) {
    var f = state.filter;
    var qLower = String(f.query || "").trim().toLowerCase();
    var lessonNum = f.lesson !== "all" ? Number(f.lesson) : null;

    var list = allQuestions.filter(function (q) {
      if (lessonNum !== null && (!Array.isArray(q.lessons) || q.lessons.indexOf(lessonNum) < 0)) return false;
      if (f.source !== "all" && (!Array.isArray(q.sources) || q.sources.indexOf(f.source) < 0)) return false;
      if (f.type !== "all" && q.type !== f.type) return false;

      var rec = getRecord(q.id);
      var st = rec ? rec.status : null;
      if (f.status === "unanswered" && isDoneStatus(st)) return false;
      if (f.status === "wrong" && !isWrongStatus(st)) return false;
      if (f.status === "starred" && !(rec && rec.starred)) return false;
      if (f.status === "ai_ref" && q.answerStatus !== "missing") return false;
      if (f.status === "review_note" && !q.reviewNoteHtml) return false;

      if (qLower) {
        if (!q.search || q.search.indexOf(qLower) === -1) return false;
      }
      return true;
    });

    if (f.order === "random") {
      list = list.slice().sort(function (a, b) {
        if (runtime.randomSeeds[a.id] === undefined) runtime.randomSeeds[a.id] = Math.random();
        if (runtime.randomSeeds[b.id] === undefined) runtime.randomSeeds[b.id] = Math.random();
        return runtime.randomSeeds[a.id] - runtime.randomSeeds[b.id];
      });
    }

    runtime.filtered = list;
    el.matchCountText.textContent = "匹配 " + list.length + " 题";

    if (list.length === 0) {
      runtime.currentIndex = 0;
    } else if (preserveQuestionId) {
      var idx = -1;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === preserveQuestionId) { idx = i; break; }
      }
      runtime.currentIndex = idx >= 0 ? idx : 0;
    } else if (runtime.currentIndex >= list.length) {
      runtime.currentIndex = 0;
    }
  }

  function updateStatsBar() {
    var list = runtime.filtered;
    var total = list.length;
    var done = 0;
    var ok = 0;
    var err = 0;
    var ungraded = 0;
    list.forEach(function (q) {
      var rec = getRecord(q.id);
      if (!rec) return;
      if (isDoneStatus(rec.status)) done++;
      if (isCorrectStatus(rec.status)) ok++;
      if (isWrongStatus(rec.status)) err++;
      if (isUngradedStatus(rec.status)) ungraded++;
    });

    var pos = total > 0 ? runtime.currentIndex + 1 : 0;
    var pct = total > 0 ? Math.round((pos / total) * 100) : 0;
    el.progressFill.style.width = pct + "%";
    el.progressCounter.textContent = pos + " / " + total;
    el.wrongPill.textContent = "✕ " + err;
    el.correctPill.textContent = "✓ " + ok;
    el.ungradedPill.textContent = "ℹ " + ungraded;
    el.drawerBtn.textContent = "题号板 (" + done + "/" + total + ")";
  }

  function renderCurrentQuestion() {
    updateStatsBar();
    var list = runtime.filtered;
    if (list.length === 0) {
      el.questionArea.innerHTML =
        '<div class="empty-state">' +
        "<p>当前筛选条件下没有匹配题目。</p>" +
        '<button class="primary-btn" id="clearFiltersBtn">恢复全部题目</button>' +
        "</div>";
      var clearBtn = document.getElementById("clearFiltersBtn");
      if (clearBtn) {
        clearBtn.addEventListener("click", function () {
          state.filter = { lesson: "all", source: "all", type: "all", status: "all", order: state.filter.order, query: "" };
          storage.saveState(state);
          updateFilterChipStates();
          computeFiltered(null);
          renderCurrentQuestion();
        });
      }
      el.prevBtn.disabled = true;
      el.nextBtn.disabled = true;
      el.nextUnansweredBtn.disabled = true;
      return;
    }

    var q = list[runtime.currentIndex];
    state.lastQuestionId = q.id;
    storage.saveState(state);

    var rec = getRecord(q.id);
    var starred = Boolean(rec && rec.starred);
    var isAnswered = Boolean(rec && isDoneStatus(rec.status));
    var lessonBadges = (q.lessons || []).map(function (ln) {
      var lObj = lessonMap[String(ln)];
      return lObj ? lObj.short : "第" + ln + "讲";
    }).join(" / ");
    var srcBadges = (q.sources || []).map(function (sid) {
      var sObj = sourceMap[sid];
      return sObj ? sObj.short : sid;
    }).join(" + ");

    var html = '<div class="question-card">';
    html += '<div class="q-header">';
    html += '<div class="q-meta-left">';
    html += '<span class="q-index">第 ' + (runtime.currentIndex + 1) + " 题</span>";
    html += '<span class="badge type-' + escapeHtml(q.type) + '">' + escapeHtml(typeLabelMap[q.type] || q.type) + "</span>";
    html += '<span class="badge">' + escapeHtml(lessonBadges) + "</span>";
    if (q.kp) {
      html += '<span class="badge">' + escapeHtml(q.kp) + "</span>";
    }
    html += '<span class="badge">' + escapeHtml(srcBadges) + "</span>";
    if (q.sources && q.sources.length > 1) {
      html += '<span class="badge">合并 ' + q.sources.length + " 源</span>";
    }
    if (q.answerStatus === "missing") {
      html += '<span class="badge ai-ref-badge">AI补充参考 · 不计分</span>';
    }
    if (q.ambiguous) {
      html += '<span class="badge ambig-badge">选项歧义 · 不计分</span>';
    }
    html += "</div>";
    html += '<div class="q-actions">';
    html += '<button class="star-btn' + (starred ? " starred" : "") + '" id="starBtn" title="快捷键 S">' + (starred ? "★ 已收藏" : "☆ 收藏") + "</button>";
    if (isAnswered || (rec && rec.draft)) {
      html += '<button class="text-btn" id="redoBtn" title="清除本题作答状态">重做本题</button>';
    }
    html += "</div></div>";

    html += '<h2 class="q-stem">' + q.stemHtml + "</h2>";

    if (q.conditionsHtml) {
      html += '<div class="q-conditions"><div class="q-conditions-label">题目条件</div>' + q.conditionsHtml + "</div>";
    }

    if (q.questionNote) {
      html += '<div class="q-note-banner warn"><strong>提示：</strong>' + q.questionNote + "</div>";
    }

    if (q.answerStatus === "missing" && isAnswered) {
      html += '<div class="q-note-banner info"><strong>ℹ AI 补充参考提示（不计分）：</strong>原资料未提供官方答案，本题<strong>不计入</strong>顶部正确/错误统计与错题本。以下用蓝色标示你的选择与基于课程 PPT 整理的参考答案，仅供对照。</div>';
    } else if (q.ambiguous && isAnswered) {
      html += '<div class="q-note-banner warn"><strong>ℹ 歧义题提示（不计分）：</strong>本题存在等价选项，提交不计分且不入错题本，请参考下方审查补注。</div>';
    }

    if (q.type === "judge") {
      html += renderJudge(q, rec);
    } else if (q.type === "single") {
      html += renderSingle(q, rec);
    } else if (q.type === "multi") {
      html += renderMulti(q, rec);
    } else if (q.type === "concept" || q.type === "calc") {
      html += renderSubjective(q, rec);
    }

    html += renderMetaFooter(q);
    html += "</div>";

    el.questionArea.innerHTML = html;
    renderMathIn(el.questionArea);
    bindQuestionEvents(q, rec);

    el.prevBtn.disabled = runtime.currentIndex <= 0;
    el.nextBtn.disabled = runtime.currentIndex >= list.length - 1;
    el.nextUnansweredBtn.disabled = list.length <= 1;
  }

  function renderJudge(q, rec) {
    var answered = Boolean(rec && isDoneStatus(rec.status));
    var userAns = rec ? rec.userAnswer : null;
    var isAiMode = q.answerStatus === "missing";
    var aiRef = getAiRef(q);
    var refAnswer = isAiMode ? (aiRef ? aiRef.answer : null) : q.answer;
    var items = [
      { val: true, key: "√", label: "对（正确）" },
      { val: false, key: "×", label: "错（错误）" }
    ];

    var html = '<div class="options-list">';
    items.forEach(function (it) {
      var cls = "option-card";
      var pill = "";
      var userTag = "";
      if (answered) {
        var isRefChoice = (refAnswer === it.val);
        var isUserChoice = (userAns === it.val);
        if (isAiMode) {
          if (isRefChoice) {
            cls += " is-ai-ref";
            pill = '<span class="result-pill info">ℹ AI参考答案</span>';
          } else if (isUserChoice) {
            cls += " is-ungraded-user";
            pill = '<span class="result-pill info">已选（不计分）</span>';
          }
          if (isUserChoice) userTag = '<span class="option-tag-user">（你的选择 · 不计分）</span>';
        } else {
          if (isRefChoice) {
            cls += " is-correct";
            pill = '<span class="result-pill ok">✓ 正确答案</span>';
          } else if (isUserChoice) {
            cls += " is-wrong";
            pill = '<span class="result-pill err">✕ 不正确</span>';
          }
          if (isUserChoice) userTag = '<span class="option-tag-user">（你的回答）</span>';
        }
      }
      html += '<button class="' + cls + '" data-judge="' + String(it.val) + '"' + (answered ? " disabled" : "") + ">";
      html += '<div class="option-top"><div class="option-main"><span class="option-key">' + it.key + "</span><span>" + it.label + userTag + "</span></div>" + pill + "</div>";
      html += "</button>";
    });
    html += "</div>";

    if (answered) {
      html += renderExplanationBox(q);
    }
    return html;
  }

  function renderSingle(q, rec) {
    var answered = Boolean(rec && isDoneStatus(rec.status));
    var userAns = rec ? rec.userAnswer : null;
    var isAiMode = q.answerStatus === "missing";
    var isAmbig = Boolean(q.ambiguous);
    var aiRef = getAiRef(q);
    var refAnswer = isAiMode ? (aiRef ? aiRef.answer : null) : q.answer;

    var html = '<div class="options-list">';
    (q.options || []).forEach(function (opt) {
      var cls = "option-card";
      var pill = "";
      var userTag = "";

      if (answered) {
        var isRight = (opt.key === refAnswer);
        var isUser = (opt.key === userAns);
        if (isAiMode) {
          if (isRight) {
            cls += " is-ai-ref";
            pill = '<span class="result-pill info">ℹ AI参考答案</span>';
          } else if (isUser) {
            cls += " is-ungraded-user";
            pill = '<span class="result-pill info">已选（不计分）</span>';
          }
          if (isUser) userTag = '<span class="option-tag-user">（你的选择 · 不计分）</span>';
        } else if (isAmbig) {
          if (isUser) {
            cls += " is-ungraded-user";
            pill = '<span class="result-pill info">已选（歧义不计分）</span>';
            userTag = '<span class="option-tag-user">（你的选择）</span>';
          }
        } else {
          if (isRight) {
            cls += " is-correct";
            pill = '<span class="result-pill ok">✓ 正确答案</span>';
          } else if (isUser) {
            cls += " is-wrong";
            pill = '<span class="result-pill err">✕ 不正确</span>';
          }
          if (isUser) userTag = '<span class="option-tag-user">（你的回答）</span>';
        }
      }

      html += '<button class="' + cls + '" data-opt="' + escapeHtml(opt.key) + '"' + (answered ? " disabled" : "") + ">";
      html += '<div class="option-top"><div class="option-main"><span class="option-key">' + escapeHtml(opt.key) + ".</span><span>" + opt.textHtml + userTag + "</span></div>" + pill + "</div>";
      html += "</button>";
    });
    html += "</div>";

    if (answered) {
      html += renderExplanationBox(q);
    }
    return html;
  }

  function renderMulti(q, rec) {
    var answered = Boolean(rec && isDoneStatus(rec.status));
    var selectedArr = answered && Array.isArray(rec.userAnswer)
      ? rec.userAnswer
      : (runtime.multiPending[q.id] || []);
    var isAiMode = q.answerStatus === "missing";
    var aiRef = getAiRef(q);
    var refArr = isAiMode
      ? (aiRef && Array.isArray(aiRef.answer) ? aiRef.answer : [])
      : (Array.isArray(q.answer) ? q.answer : []);

    var ansSet = {};
    refArr.forEach(function (k) { ansSet[k] = true; });
    var selSet = {};
    selectedArr.forEach(function (k) { selSet[k] = true; });

    var html = '<div class="options-list">';
    (q.options || []).forEach(function (opt) {
      var isSel = Boolean(selSet[opt.key]);
      var isAns = Boolean(ansSet[opt.key]);
      var cls = "option-card";
      var pill = "";
      var userTag = "";

      if (!answered) {
        if (isSel) cls += " selected-pending";
      } else if (isAiMode) {
        if (isAns) {
          cls += " is-ai-ref";
          pill = isSel
            ? '<span class="result-pill info">ℹ AI参考·已选（不计分）</span>'
            : '<span class="result-pill info">ℹ AI参考·应选</span>';
        } else if (isSel) {
          cls += " is-ungraded-user";
          pill = '<span class="result-pill info">误选（不计分）</span>';
        }
        if (isSel) userTag = '<span class="option-tag-user">（已选 · 不计分）</span>';
      } else {
        if (isSel && isAns) {
          cls += " is-correct";
          pill = '<span class="result-pill ok">✓ 正确已选</span>';
        } else if (!isSel && isAns) {
          cls += " is-missed";
          pill = '<span class="result-pill missed">⚠ 漏选</span>';
        } else if (isSel && !isAns) {
          cls += " is-wrong";
          pill = '<span class="result-pill err">✕ 错选</span>';
        }
        if (isSel) userTag = '<span class="option-tag-user">（已选）</span>';
      }

      html += '<button class="' + cls + '" data-multi="' + escapeHtml(opt.key) + '"' + (answered ? " disabled" : "") + ">";
      html += '<div class="option-top"><div class="option-main">';
      if (!answered) {
        html += '<span class="multi-check">' + (isSel ? "✓" : "") + "</span>";
      }
      html += '<span class="option-key">' + escapeHtml(opt.key) + ".</span><span>" + opt.textHtml + userTag + "</span></div>" + pill + "</div>";
      html += "</button>";
    });
    html += "</div>";

    if (!answered) {
      html += '<div class="multi-submit-bar">';
      html += '<button class="primary-btn" id="submitMultiBtn"' + (selectedArr.length === 0 ? " disabled" : "") + ">提交多选答案</button>";
      html += '<span style="font-size:0.82rem;color:var(--text-muted)">已选 ' + selectedArr.length + " 项" + (isAiMode ? "（AI参考题，提交不计分）" : "（多选需全对得分）") + "</span>";
      html += "</div>";
    } else {
      html += renderExplanationBox(q);
    }
    return html;
  }

  function renderSubjective(q, rec) {
    var draft = rec && rec.draft ? rec.draft : "";
    var isRated = Boolean(rec && (rec.status === "mastered" || rec.status === "review"));
    var isShown = Boolean(runtime.subjectiveRevealed[q.id] || isRated);

    var html = '<div class="subjective-box">';
    html += '<textarea class="draft-textarea" id="subjectiveDraft" placeholder="可选：先写下你的推导思路、核心公式或计算结果（自动保存草稿，不批改）...">' + escapeHtml(draft) + "</textarea>";

    if (!isShown) {
      html += '<div><button class="primary-btn" id="revealSubjectiveBtn">显示参考答案与解析</button></div>';
    } else {
      html += '<div class="subjective-answer-card">';
      html += '<div class="explanation-head"><span class="explanation-title">参考答案与解析</span><span class="badge">' + escapeHtml(typeLabelMap[q.type] || q.type) + "</span></div>";
      html += '<div class="explanation-body">' + (q.answerHtml || "<p>暂无解析。</p>") + "</div>";
      if (q.reviewNoteHtml) {
        html += '<div class="review-note-box">' + q.reviewNoteHtml + "</div>";
      }
      html += '<div class="self-rate-bar">';
      html += '<span style="font-size:0.82rem;color:var(--text-muted)">自我评估：</span>';
      html += '<button class="rate-btn mastered' + (rec && rec.status === "mastered" ? " active" : "") + '" id="rateMasteredBtn">✓ 已掌握</button>';
      html += '<button class="rate-btn review' + (rec && rec.status === "review" ? " active" : "") + '" id="rateReviewBtn">↻ 标记待复习（入错题本）</button>';
      html += "</div>";
      html += "</div>";
    }

    html += "</div>";
    return html;
  }

  function renderExplanationBox(q) {
    var aiRef = getAiRef(q);
    var isAiMode = q.answerStatus === "missing";
    var cls = "explanation-box" + (isAiMode ? " ai-ref-card" : "");
    var html = '<div class="' + cls + '">';

    if (isAiMode && aiRef) {
      html += '<div class="explanation-head">';
      html += '<span class="explanation-title">ℹ AI 补充参考答案与解析（不计分 · 标准答案参考：' + escapeHtml(formatOptionAnswerLabel(q.type, aiRef.answer)) + "）</span>";
      html += '<span class="badge ai-ref-badge">' + escapeHtml(aiRef.pptRef) + "</span>";
      html += "</div>";
      html += '<div class="explanation-body">';
      html += '<div class="platform-explanation"><strong>AI 补充解析：</strong>' + aiRef.explanationHtml + "</div>";
      if (q.answerHtml) {
        html += '<details class="alternate-source"><summary>查看原题库保留记录（原无官方答案）</summary>' + q.answerHtml + "</details>";
      }
      html += "</div>";
    } else {
      html += '<div class="explanation-head">';
      html += '<span class="explanation-title">参考答案与解析' + (q.type === "multi" && q.answer ? "（标准答案：" + escapeHtml(q.answer.join("")) + "）" : "") + "</span>";
      html += "</div>";
      html += '<div class="explanation-body">' + (q.answerHtml || "<p>暂无解析。</p>") + "</div>";
      if (q.reviewNoteHtml) {
        html += '<div class="review-note-box">' + q.reviewNoteHtml + "</div>";
      }
    }

    html += "</div>";
    return html;
  }

  function renderMetaFooter(q) {
    var hasV2 = Array.isArray(q.sources) && q.sources.indexOf("v2") >= 0;
    if (!q.knowledge && (!q.refs || q.refs.length === 0) && !hasV2) return "";
    var html = '<div class="q-meta-footer">';
    if (q.knowledge) {
      html += '<div class="q-knowledge-row"><strong>知识点：</strong>' + escapeHtml(q.knowledge) + "</div>";
    }
    html += '<div class="q-refs-list">';
    if (hasV2 && meta.v2Repo && meta.v2Repo.url) {
      html += '<div><strong>原卷面答案 v2 出处：</strong><a href="' + escapeHtml(meta.v2Repo.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(meta.v2Repo.name) + "（" + escapeHtml(meta.v2Repo.label) + "）</a></div>";
    }
    (q.refs || []).forEach(function (r) {
      html += "<div>" + formatRefHtml(r) + "</div>";
    });
    html += "</div></div>";
    return html;
  }

  function saveAnswerRecord(qid, status, userAnswer) {
    var prev = state.records[qid] || { draft: "", starred: false, wrongCount: 0 };
    state.records[qid] = {
      status: status,
      userAnswer: userAnswer,
      draft: prev.draft || "",
      starred: Boolean(prev.starred),
      wrongCount: isWrongStatus(status) ? (prev.wrongCount || 0) + 1 : (prev.wrongCount || 0),
      updatedAt: Date.now()
    };
    storage.saveState(state);
    storage.schedulePush(state);
  }

  function submitObjectiveChoice(q, userAnswer) {
    if (isUngradedQuestion(q)) {
      saveAnswerRecord(q.id, "ungraded", userAnswer);
    } else {
      var ok = false;
      if (q.type === "judge" || q.type === "single") {
        ok = userAnswer === q.answer;
      } else if (q.type === "multi") {
        var expected = (Array.isArray(q.answer) ? q.answer : []).slice().sort();
        ok = Array.isArray(userAnswer) && userAnswer.length === expected.length && userAnswer.every(function (v, i) { return v === expected[i]; });
      }
      saveAnswerRecord(q.id, ok ? "correct" : "wrong", userAnswer);
    }
    renderCurrentQuestion();
  }

  function bindQuestionEvents(q) {
    var starBtn = document.getElementById("starBtn");
    if (starBtn) {
      starBtn.addEventListener("click", function () {
        toggleStarCurrent();
      });
    }

    var redoBtn = document.getElementById("redoBtn");
    if (redoBtn) {
      redoBtn.addEventListener("click", function () {
        var prev = state.records[q.id];
        if (prev) {
          state.records[q.id] = {
            status: null,
            userAnswer: null,
            draft: "",
            starred: Boolean(prev.starred),
            wrongCount: prev.wrongCount || 0,
            updatedAt: Date.now()
          };
          storage.saveState(state);
          storage.schedulePush(state);
        }
        delete runtime.multiPending[q.id];
        delete runtime.subjectiveRevealed[q.id];
        renderCurrentQuestion();
      });
    }

    if (q.type === "judge") {
      Array.prototype.forEach.call(el.questionArea.querySelectorAll("[data-judge]"), function (btn) {
        btn.addEventListener("click", function () {
          var val = btn.getAttribute("data-judge") === "true";
          submitObjectiveChoice(q, val);
        });
      });
    }

    if (q.type === "single") {
      Array.prototype.forEach.call(el.questionArea.querySelectorAll("[data-opt]"), function (btn) {
        btn.addEventListener("click", function () {
          var key = btn.getAttribute("data-opt");
          submitObjectiveChoice(q, key);
        });
      });
    }

    if (q.type === "multi") {
      Array.prototype.forEach.call(el.questionArea.querySelectorAll("[data-multi]"), function (btn) {
        btn.addEventListener("click", function () {
          var key = btn.getAttribute("data-multi");
          var cur = (runtime.multiPending[q.id] || []).slice();
          var pos = cur.indexOf(key);
          if (pos >= 0) cur.splice(pos, 1);
          else cur.push(key);
          cur.sort();
          runtime.multiPending[q.id] = cur;
          renderCurrentQuestion();
        });
      });

      var submitMultiBtn = document.getElementById("submitMultiBtn");
      if (submitMultiBtn) {
        submitMultiBtn.addEventListener("click", function () {
          submitMultiCurrent();
        });
      }
    }

    if (q.type === "concept" || q.type === "calc") {
      var draftEl = document.getElementById("subjectiveDraft");
      if (draftEl) {
        var saveDraftVal = function () {
          var val = draftEl.value;
          var prev = state.records[q.id] || { status: null, userAnswer: null, starred: false, wrongCount: 0 };
          if (prev.draft !== val) {
            state.records[q.id] = {
              status: prev.status,
              userAnswer: prev.userAnswer,
              draft: val,
              starred: Boolean(prev.starred),
              wrongCount: prev.wrongCount || 0,
              updatedAt: Date.now()
            };
            storage.saveState(state);
            storage.schedulePush(state);
          }
        };
        var draftTimer = null;
        draftEl.addEventListener("input", function () {
          if (draftTimer) clearTimeout(draftTimer);
          draftTimer = setTimeout(saveDraftVal, 350);
        });
        draftEl.addEventListener("blur", saveDraftVal);
      }

      var revealBtn = document.getElementById("revealSubjectiveBtn");
      if (revealBtn) {
        revealBtn.addEventListener("click", function () {
          runtime.subjectiveRevealed[q.id] = true;
          renderCurrentQuestion();
        });
      }

      var rateMasteredBtn = document.getElementById("rateMasteredBtn");
      if (rateMasteredBtn) {
        rateMasteredBtn.addEventListener("click", function () {
          saveAnswerRecord(q.id, "mastered", "mastered");
          renderCurrentQuestion();
        });
      }

      var rateReviewBtn = document.getElementById("rateReviewBtn");
      if (rateReviewBtn) {
        rateReviewBtn.addEventListener("click", function () {
          saveAnswerRecord(q.id, "review", "review");
          renderCurrentQuestion();
        });
      }
    }
  }

  function submitMultiCurrent() {
    var q = runtime.filtered[runtime.currentIndex];
    if (!q || q.type !== "multi") return;
    var selected = (runtime.multiPending[q.id] || []).slice().sort();
    if (selected.length === 0) return;
    delete runtime.multiPending[q.id];
    submitObjectiveChoice(q, selected);
  }

  function toggleStarCurrent() {
    var q = runtime.filtered[runtime.currentIndex];
    if (!q) return;
    var prev = state.records[q.id] || { status: null, userAnswer: null, draft: "", wrongCount: 0 };
    state.records[q.id] = {
      status: prev.status,
      userAnswer: prev.userAnswer,
      draft: prev.draft || "",
      starred: !prev.starred,
      wrongCount: prev.wrongCount || 0,
      updatedAt: Date.now()
    };
    storage.saveState(state);
    storage.schedulePush(state);
    renderCurrentQuestion();
  }

  function renderDrawer() {
    var html = "";
    runtime.filtered.forEach(function (q, idx) {
      var rec = getRecord(q.id);
      var st = rec ? rec.status : null;
      var cls = "nav-cell";
      if (isCorrectStatus(st)) cls += " ok";
      else if (isWrongStatus(st)) cls += " err";
      else if (isUngradedStatus(st)) cls += " info";
      if (idx === runtime.currentIndex) cls += " current";
      if (rec && rec.starred) cls += " starred";
      html += '<button class="' + cls + '" data-nav-idx="' + idx + '" title="第 ' + (idx + 1) + ' 题">' + (idx + 1) + "</button>";
    });
    el.navGrid.innerHTML = html;

    Array.prototype.forEach.call(el.navGrid.querySelectorAll(".nav-cell"), function (cell) {
      cell.addEventListener("click", function () {
        runtime.currentIndex = parseInt(cell.getAttribute("data-nav-idx"), 10);
        closeAllOverlays();
        renderCurrentQuestion();
      });
    });
  }

  function openDrawer() {
    renderDrawer();
    el.drawer.classList.add("open");
    el.backdrop.classList.add("open");
  }

  function openPrintModal() {
    var list = runtime.filtered;
    var aiCnt = list.filter(function (q) { return q.answerStatus === "missing"; }).length;
    el.printSummaryText.textContent = "当前筛选共匹配 " + list.length + " 题" + (aiCnt ? "（其中含 " + aiCnt + " 道 AI 补充参考题）" : "") + "。";
    el.printQuestionsOnlyBtn.disabled = list.length === 0;
    el.printWithAnswersBtn.disabled = list.length === 0;
    el.printModal.classList.add("open");
    el.backdrop.classList.add("open");
  }

  function triggerPrint(includeAnswers) {
    var list = runtime.filtered;
    if (!list.length) return;
    var html = '<div class="print-header">';
    html += "<h1>《可靠性中的机器学习》刷题打印卷（" + list.length + " 题" + (includeAnswers ? " · 含参考答案" : " · 仅题目") + "）</h1>";
    html += "<p>卷面参考答案 v2 出处：abinacruellaz-dot/reliability-ml-exam-answers；线上小测已匿名化整理。</p>";
    html += "</div>";

    list.forEach(function (q, i) {
      var lessonStr = (q.lessons || []).map(function (n) { return "第" + n + "讲"; }).join("/");
      html += '<article class="print-item">';
      html += '<div class="print-meta">第 ' + (i + 1) + " 题 · " + escapeHtml(typeLabelMap[q.type] || q.type) + " · " + escapeHtml(lessonStr) + (q.kp ? " · " + escapeHtml(q.kp) : "") + (q.answerStatus === "missing" ? " · AI补充参考(不计分)" : "") + "</div>";
      html += '<div class="print-stem">' + q.stemHtml + "</div>";
      if (q.conditionsHtml) {
        html += '<div class="q-conditions"><div class="q-conditions-label">题目条件</div>' + q.conditionsHtml + "</div>";
      }
      if (q.type === "judge") {
        html += '<div class="print-opts"><div class="print-opt">A. 对　　B. 错</div></div>';
      } else if (q.options && q.options.length) {
        html += '<div class="print-opts">';
        q.options.forEach(function (opt) {
          html += '<div class="print-opt">' + escapeHtml(opt.key) + ". " + opt.textHtml + "</div>";
        });
        html += "</div>";
      } else if (!includeAnswers) {
        html += '<div class="print-space"></div>';
      }
      if (includeAnswers) {
        var aiRef = getAiRef(q);
        html += '<div class="print-ans">';
        if (q.answerStatus === "missing" && aiRef) {
          html += "<div><strong>AI 补充参考答案（不计分 · " + escapeHtml(aiRef.pptRef) + "）：</strong>" + escapeHtml(formatOptionAnswerLabel(q.type, aiRef.answer)) + "</div>";
          html += "<div>" + aiRef.explanationHtml + "</div>";
        } else {
          html += q.answerHtml || "";
          if (q.reviewNoteHtml) html += '<div style="margin-top:6px">' + q.reviewNoteHtml + "</div>";
        }
        html += "</div>";
      }
      html += "</article>";
    });

    el.printSheet.innerHTML = html;
    renderMathIn(el.printSheet);
    closeAllOverlays();
    setTimeout(function () {
      window.print();
    }, 60);
  }

  function openSyncModal() {
    var cfg = storage.loadSyncCfg();
    var info = storage.getSyncInfo();
    el.passphraseInput.value = cfg.passphrase || "";
    el.envStatusText.textContent = info.statusText;
    var phpReady = info.env === "php";
    el.passphraseInput.disabled = !phpReady;
    el.savePassphraseBtn.disabled = !phpReady;
    el.syncNowBtn.disabled = !phpReady || !cfg.passphrase;
    el.syncModalMsg.textContent = phpReady
      ? "检测到宝塔 PHP 接口已就绪，输入同一口令即可在电脑和手机间自动合并同步。"
      : (info.env === "offline"
        ? "当前为本地 file:// 离线打开模式，进度自动保存在当前浏览器中，可通过下方按钮导出/导入 JSON 备份。"
        : "当前为纯静态站点（未检测到 api/sync.php），进度保存在本地浏览器中，可使用下方 JSON 导出/导入跨设备迁移。");
    el.syncModal.classList.add("open");
    el.backdrop.classList.add("open");
  }

  function closeAllOverlays() {
    el.drawer.classList.remove("open");
    el.syncModal.classList.remove("open");
    el.printModal.classList.remove("open");
    el.backdrop.classList.remove("open");
  }

  function updateSyncBadge(info) {
    el.syncDot.className = "sync-dot";
    if (info.busy) {
      el.syncDot.classList.add("busy");
      el.syncBtnLabel.textContent = "同步中";
    } else if (info.env === "php") {
      var cfg = storage.loadSyncCfg();
      if (cfg.passphrase) {
        el.syncDot.classList.add("ok");
        el.syncBtnLabel.textContent = "云同步";
      } else {
        el.syncBtnLabel.textContent = "同步/备份";
      }
    } else if (info.env === "offline") {
      el.syncDot.classList.add("offline");
      el.syncBtnLabel.textContent = "离线保存";
    } else {
      el.syncBtnLabel.textContent = "备份/同步";
    }
    if (el.syncModal.classList.contains("open")) {
      el.envStatusText.textContent = info.statusText;
    }
  }

  function resolveInitialQuestionId() {
    if (window.location && window.location.hash && window.location.hash.length > 1) {
      var target = decodeURIComponent(window.location.hash.slice(1)).trim().toUpperCase();
      for (var i = 0; i < allQuestions.length; i++) {
        var q = allQuestions[i];
        if (q.id.toUpperCase() === target) return q.id;
      }
    }
    return state.lastQuestionId;
  }

  function bindGlobalEvents() {
    el.toggleFilterBtn.addEventListener("click", function () {
      runtime.filterCollapsed = !runtime.filterCollapsed;
      el.filterPanel.classList.toggle("collapsed", runtime.filterCollapsed);
      el.toggleFilterBtn.classList.toggle("active", !runtime.filterCollapsed);
    });

    el.themeBtn.addEventListener("click", function () {
      state.theme = state.theme === "light" ? "dark" : "light";
      applyTheme(state.theme);
      storage.saveState(state);
    });

    el.lessonChips.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-lesson]");
      if (!btn) return;
      state.filter.lesson = btn.getAttribute("data-lesson");
      storage.saveState(state);
      updateFilterChipStates();
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    el.sourceChips.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-source]");
      if (!btn) return;
      state.filter.source = btn.getAttribute("data-source");
      storage.saveState(state);
      updateFilterChipStates();
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    el.typeChips.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-type]");
      if (!btn) return;
      state.filter.type = btn.getAttribute("data-type");
      storage.saveState(state);
      updateFilterChipStates();
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    el.statusChips.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-status]");
      if (!btn) return;
      state.filter.status = btn.getAttribute("data-status");
      storage.saveState(state);
      updateFilterChipStates();
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    el.orderChips.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-order]");
      if (!btn) return;
      state.filter.order = btn.getAttribute("data-order");
      storage.saveState(state);
      updateFilterChipStates();
      computeFiltered(state.lastQuestionId);
      renderCurrentQuestion();
    });

    el.shuffleBtn.addEventListener("click", function () {
      runtime.randomSeeds = {};
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    var searchTimer = null;
    el.searchInput.addEventListener("input", function () {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.filter.query = el.searchInput.value;
        storage.saveState(state);
        computeFiltered(null);
        runtime.currentIndex = 0;
        renderCurrentQuestion();
      }, 180);
    });

    el.resetFilteredBtn.addEventListener("click", function () {
      if (runtime.filtered.length === 0) return;
      if (!window.confirm("确定清空当前筛选出的 " + runtime.filtered.length + " 道题的作答记录吗？（收藏和主观题草稿会保留）")) {
        return;
      }
      runtime.filtered.forEach(function (q) {
        var prev = state.records[q.id];
        if (prev) {
          state.records[q.id] = {
            status: null,
            userAnswer: null,
            draft: prev.draft || "",
            starred: Boolean(prev.starred),
            wrongCount: 0,
            updatedAt: Date.now()
          };
        }
        delete runtime.multiPending[q.id];
        delete runtime.subjectiveRevealed[q.id];
      });
      storage.saveState(state);
      storage.schedulePush(state);
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
    });

    el.prevBtn.addEventListener("click", function () {
      if (runtime.currentIndex > 0) {
        runtime.currentIndex--;
        renderCurrentQuestion();
      }
    });

    el.nextBtn.addEventListener("click", function () {
      if (runtime.currentIndex < runtime.filtered.length - 1) {
        runtime.currentIndex++;
        renderCurrentQuestion();
      }
    });

    el.nextUnansweredBtn.addEventListener("click", function () {
      var list = runtime.filtered;
      if (list.length === 0) return;
      for (var offset = 1; offset <= list.length; offset++) {
        var idx = (runtime.currentIndex + offset) % list.length;
        var rec = getRecord(list[idx].id);
        if (!rec || !isDoneStatus(rec.status)) {
          runtime.currentIndex = idx;
          renderCurrentQuestion();
          return;
        }
      }
      window.alert("当前筛选列表中所有题目均已作答！");
    });

    el.drawerBtn.addEventListener("click", openDrawer);
    el.closeDrawerBtn.addEventListener("click", closeAllOverlays);
    el.printModalBtn.addEventListener("click", openPrintModal);
    el.closePrintModalBtn.addEventListener("click", closeAllOverlays);
    el.printQuestionsOnlyBtn.addEventListener("click", function () { triggerPrint(false); });
    el.printWithAnswersBtn.addEventListener("click", function () { triggerPrint(true); });
    el.syncModalBtn.addEventListener("click", openSyncModal);
    el.closeSyncModalBtn.addEventListener("click", closeAllOverlays);
    el.backdrop.addEventListener("click", closeAllOverlays);

    el.savePassphraseBtn.addEventListener("click", function () {
      var pass = el.passphraseInput.value.trim();
      var cfg = storage.loadSyncCfg();
      cfg.passphrase = pass;
      storage.saveSyncCfg(cfg);
      el.syncNowBtn.disabled = !pass;
      if (!pass) {
        el.syncModalMsg.textContent = "已清除同步口令。";
        updateSyncBadge(storage.getSyncInfo());
        return;
      }
      el.syncModalMsg.textContent = "正在拉取并合并云端进度…";
      storage.syncWithCloud(state, pass).then(function (res) {
        if (res.ok) {
          state = res.state;
          computeFiltered(state.lastQuestionId);
          renderCurrentQuestion();
          el.syncModalMsg.textContent = "云端同步成功！本地与云端记录已按最新时间合并。";
        } else {
          el.syncModalMsg.textContent = "同步请求失败，请确认服务器 api/data 目录可写且已开启 PHP。";
        }
        updateSyncBadge(storage.getSyncInfo());
      });
    });

    el.syncNowBtn.addEventListener("click", function () {
      el.syncModalMsg.textContent = "正在同步…";
      storage.syncWithCloud(state).then(function (res) {
        if (res.ok) {
          state = res.state;
          computeFiltered(state.lastQuestionId);
          renderCurrentQuestion();
          el.syncModalMsg.textContent = "已完成双向合并同步。";
        } else {
          el.syncModalMsg.textContent = "同步失败，请稍后重试。";
        }
      });
    });

    el.exportJsonBtn.addEventListener("click", function () {
      storage.exportJson(state);
      el.syncModalMsg.textContent = "已导出进度 JSON 文件。";
    });

    function handleImport(mode) {
      var file = el.importJsonInput.files && el.importJsonInput.files[0];
      if (!file) {
        el.syncModalMsg.textContent = "请先选择一个之前导出的 .json 进度文件。";
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || typeof parsed !== "object" || !parsed.records) {
            throw new Error("格式不正确");
          }
          if (mode === "overwrite") {
            state = storage.sanitizeState(parsed);
          } else {
            state = storage.mergeStates(state, parsed);
          }
          storage.saveState(state);
          storage.schedulePush(state);
          applyTheme(state.theme);
          updateFilterChipStates();
          computeFiltered(state.lastQuestionId);
          renderCurrentQuestion();
          el.syncModalMsg.textContent = (mode === "overwrite" ? "已覆盖恢复" : "已合并导入") + "进度，共 " + Object.keys(state.records).length + " 条题目记录。";
        } catch (err) {
          el.syncModalMsg.textContent = "导入失败：JSON 文件格式无效。";
        }
      };
      reader.readAsText(file, "utf-8");
    }

    el.importMergeBtn.addEventListener("click", function () { handleImport("merge"); });
    el.importOverwriteBtn.addEventListener("click", function () { handleImport("overwrite"); });

    el.resetAllBtn.addEventListener("click", function () {
      if (!window.confirm("高危操作：确定清空全部题目进度、收藏和草稿吗？此操作不可撤销。")) return;
      var curTheme = state.theme;
      state = storage.defaultState();
      state.theme = curTheme;
      runtime.multiPending = {};
      runtime.subjectiveRevealed = {};
      storage.saveState(state);
      storage.schedulePush(state);
      updateFilterChipStates();
      computeFiltered(null);
      runtime.currentIndex = 0;
      renderCurrentQuestion();
      el.syncModalMsg.textContent = "已清空全部本地进度。";
    });

    window.addEventListener("hashchange", function () {
      var targetId = resolveInitialQuestionId();
      if (targetId) {
        computeFiltered(targetId);
        renderCurrentQuestion();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
          e.target.blur();
        }
        closeAllOverlays();
        return;
      }
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
        return;
      }
      if (el.syncModal.classList.contains("open") || el.drawer.classList.contains("open") || el.printModal.classList.contains("open")) {
        return;
      }

      var q = runtime.filtered[runtime.currentIndex];
      if (!q) return;
      var rec = getRecord(q.id);
      var answered = Boolean(rec && isDoneStatus(rec.status));

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        el.prevBtn.click();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        el.nextBtn.click();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        toggleStarCurrent();
      } else if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        openDrawer();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (q.type === "multi" && !answered) {
          submitMultiCurrent();
        } else if ((q.type === "concept" || q.type === "calc") && !runtime.subjectiveRevealed[q.id] && !answered) {
          runtime.subjectiveRevealed[q.id] = true;
          renderCurrentQuestion();
        } else if (runtime.currentIndex < runtime.filtered.length - 1) {
          runtime.currentIndex++;
          renderCurrentQuestion();
        }
      } else if (!answered) {
        var kUpper = e.key.toUpperCase();
        if (q.type === "judge") {
          if (e.key === "1" || kUpper === "T") {
            submitObjectiveChoice(q, true);
          } else if (e.key === "2" || kUpper === "F") {
            submitObjectiveChoice(q, false);
          }
        } else if (q.type === "single" || q.type === "multi") {
          var map = { "1": "A", "2": "B", "3": "C", "4": "D", "A": "A", "B": "B", "C": "C", "D": "D" };
          var optKey = map[kUpper];
          if (optKey && q.options && q.options.some(function (o) { return o.key === optKey; })) {
            if (q.type === "single") {
              submitObjectiveChoice(q, optKey);
            } else {
              var cur = (runtime.multiPending[q.id] || []).slice();
              var idx = cur.indexOf(optKey);
              if (idx >= 0) cur.splice(idx, 1);
              else cur.push(optKey);
              cur.sort();
              runtime.multiPending[q.id] = cur;
              renderCurrentQuestion();
            }
          }
        }
      }
    });
  }

  function init() {
    applyTheme(state.theme);
    buildFilterChips();
    computeFiltered(resolveInitialQuestionId());
    bindGlobalEvents();
    renderCurrentQuestion();

    storage.onSyncChange(updateSyncBadge);
    storage.probeEnvironment().then(function (env) {
      if (env === "php") {
        var cfg = storage.loadSyncCfg();
        if (cfg.passphrase) {
          storage.syncWithCloud(state).then(function (res) {
            if (res.ok) {
              state = res.state;
              computeFiltered(state.lastQuestionId);
              renderCurrentQuestion();
            }
          });
        }
      }
    });
  }

  init();
})();
