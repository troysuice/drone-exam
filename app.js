/**
 * 遙控無人機學科測驗模擬系統 (CAA Drone Exam Simulator)
 * Complete Application Logic
 */

class DroneExamApp {
  constructor() {
    this.questions = window.DRONE_QUESTIONS || [];
    this.currentView = 'home';
    
    // Persistent Storage
    this.mistakes = this.loadStorage('drone_mistakes', []);
    this.favorites = this.loadStorage('drone_favorites', []);
    this.examHistory = this.loadStorage('drone_exam_history', []);
    this.soundEnabled = this.loadStorage('drone_sound', true);
    this.theme = this.loadStorage('drone_theme', 'light');
    this.fontSize = this.loadStorage('drone_font_size', 'normal');

    // Exam State
    this.examQuestions = [];
    this.examAnswers = {};     // index -> selected option ('A', 'B', 'C', 'D')
    this.examFlags = {};       // index -> boolean
    this.examCurrentIdx = 0;
    this.examTimer = null;
    this.examTimeRemaining = 3600; // 60 minutes = 3600 seconds
    this.examTimeSpent = 0;
    this.examResult = null;
    this.reviewFilter = 'all';

    // Practice State
    this.practiceChapter = 'all';
    this.practiceQuestions = [];
    this.practiceCurrentIdx = 0;
    this.practiceAnswers = {}; // id -> selected option
    this.practiceShuffle = false;

    // Audio Context (Synthesizer for feedback)
    this.audioCtx = null;

    this.init();
  }

  // Helper: Load from localStorage
  loadStorage(key, defaultVal) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultVal;
    } catch (e) {
      console.warn('Storage read error:', e);
      return defaultVal;
    }
  }

  // Helper: Save to localStorage
  saveStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.warn('Storage write error:', e);
    }
  }

  // Helper: Escape HTML special characters
  escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Helper: Render explanation callout box
  renderExplanationBox(explanation, variant = 'info') {
    if (!explanation) return '';
    const styles = {
      error: 'mt-3 p-4 rounded-xl bg-white/80 dark:bg-slate-900/50 border border-rose-200 dark:border-rose-800/70 text-slate-800 dark:text-slate-100',
      info: 'mt-3 p-4 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 text-slate-800 dark:text-slate-100',
      mistake: 'mt-3 p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-slate-800 dark:text-slate-100'
    };
    const titleStyles = {
      error: 'text-rose-700 dark:text-rose-300',
      info: 'text-blue-700 dark:text-blue-300',
      mistake: 'text-amber-700 dark:text-amber-300'
    };
    return `
      <div class="${styles[variant] || styles.info} space-y-2">
        <div class="option-text font-bold ${titleStyles[variant] || titleStyles.info} flex items-center gap-1.5">
          <span>💡</span>
          <span>標準答案說明</span>
        </div>
        <div class="question-text font-normal leading-relaxed">${this.escapeHtml(explanation)}</div>
      </div>
    `;
  }

  async init() {
    // If questions were not loaded via questions.js, try fetching questions.json
    if (!this.questions || this.questions.length === 0) {
      try {
        const resp = await fetch('questions.json');
        if (resp.ok) {
          this.questions = await resp.json();
        }
      } catch (err) {
        console.error('Failed to load questions.json', err);
      }
    }

    // Apply saved theme & font size
    this.applyTheme(this.theme);
    this.applyFontSize(this.fontSize);
    this.updateSoundIcon();

    // Render Home Overview
    this.renderHomeOverview();
    this.updateBadges();

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => this.handleKeydown(e));
  }

  // ================= THEME & SETTINGS =================

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    this.saveStorage('drone_theme', this.theme);
    this.applyTheme(this.theme);
  }

  applyTheme(theme) {
    const root = document.documentElement;
    const sunIcon = document.getElementById('theme-icon-sun');
    const moonIcon = document.getElementById('theme-icon-moon');
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      if (sunIcon) sunIcon.classList.remove('hidden');
      if (moonIcon) moonIcon.classList.add('hidden');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      if (sunIcon) sunIcon.classList.add('hidden');
      if (moonIcon) moonIcon.classList.remove('hidden');
    }
  }

  cycleFontSize() {
    const sizes = ['normal', 'large', 'xl'];
    const labels = { 'normal': 'A', 'large': 'A+', 'xl': 'A++' };
    const curIdx = sizes.indexOf(this.fontSize);
    this.fontSize = sizes[(curIdx + 1) % sizes.length];
    this.saveStorage('drone_font_size', this.fontSize);
    this.applyFontSize(this.fontSize);
    document.getElementById('font-size-label').textContent = labels[this.fontSize];
  }

  applyFontSize(size) {
    document.body.classList.remove('font-size-normal', 'font-size-large', 'font-size-xl');
    document.body.classList.add(`font-size-${size}`);
    const labels = { 'normal': 'A', 'large': 'A+', 'xl': 'A++' };
    const lbl = document.getElementById('font-size-label');
    if (lbl) lbl.textContent = labels[size] || 'A';
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    this.saveStorage('drone_sound', this.soundEnabled);
    this.updateSoundIcon();
  }

  updateSoundIcon() {
    const onIcon = document.getElementById('sound-icon-on');
    const offIcon = document.getElementById('sound-icon-off');
    if (!onIcon || !offIcon) return;
    if (this.soundEnabled) {
      onIcon.classList.remove('hidden');
      offIcon.classList.add('hidden');
    } else {
      onIcon.classList.add('hidden');
      offIcon.classList.remove('hidden');
    }
  }

  playSound(type) {
    if (!this.soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      const now = this.audioCtx.currentTime;

      if (type === 'correct') {
        // Cheerful major chord arpeggio
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.16); // G5
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'wrong') {
        // Low gentle buzz
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.linearRampToValueAtTime(120, now + 0.15);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'pass') {
        // Success fanfare
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(880.00, now + 0.12); // A5
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      }
    } catch (e) {
      // Audio not permitted or supported, silently ignore
    }
  }

  // ================= NAVIGATION =================

  navigate(viewId) {
    // If leaving exam mode while test is running, ask confirmation
    if (this.currentView === 'exam' && viewId !== 'exam' && this.examTimer) {
      if (!confirm('測驗正在進行中，離開將會終止本次考試。確定要返回嗎？')) {
        return;
      }
      this.stopExamTimer();
    }

    this.currentView = viewId;
    const views = ['home', 'exam', 'result', 'practice', 'mistakes', 'favorites', 'search'];
    views.forEach(v => {
      const el = document.getElementById(`view-${v}`);
      if (el) {
        if (v === viewId) el.classList.remove('hidden');
        else el.classList.add('hidden');
      }
    });

    // Update Nav buttons styling
    const navItems = ['home', 'exam', 'practice', 'mistakes', 'favorites', 'search'];
    navItems.forEach(n => {
      const btn = document.getElementById(`nav-btn-${n}`);
      if (btn) {
        if (n === viewId) {
          btn.className = 'nav-btn px-3 py-2 rounded-lg text-sm font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-slate-700/60';
        } else {
          btn.className = 'nav-btn px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700/40 relative';
        }
      }
    });

    // Trigger views specific renders
    if (viewId === 'home') this.renderHomeOverview();
    if (viewId === 'mistakes') this.renderMistakesView();
    if (viewId === 'favorites') this.renderFavoritesView();
    if (viewId === 'search') this.onSearchInput();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  updateBadges() {
    const mistBadge = document.getElementById('nav-mistakes-badge');
    const mobMistBadge = document.getElementById('mob-mistakes-badge');
    const statMist = document.getElementById('stat-mistake-count');
    const mistViewCount = document.getElementById('mistakes-count-badge');

    const mCount = this.mistakes.length;
    if (statMist) statMist.textContent = `${mCount} 題`;
    if (mistViewCount) mistViewCount.textContent = mCount;
    if (mistBadge) {
      mistBadge.textContent = mCount;
      mistBadge.classList.toggle('hidden', mCount === 0);
    }
    if (mobMistBadge) {
      mobMistBadge.textContent = mCount;
      mobMistBadge.classList.toggle('hidden', mCount === 0);
    }

    const favBadge = document.getElementById('nav-fav-badge');
    const statFav = document.getElementById('stat-favorite-count');
    const favViewCount = document.getElementById('favorites-count-badge');

    const fCount = this.favorites.length;
    if (statFav) statFav.textContent = `${fCount} 題`;
    if (favViewCount) favViewCount.textContent = fCount;
    if (favBadge) {
      favBadge.textContent = fCount;
      favBadge.classList.toggle('hidden', fCount === 0);
    }
  }

  // ================= HOME OVERVIEW =================

  renderHomeOverview() {
    document.getElementById('stat-total-questions').textContent = `${this.questions.length} 題`;
    this.updateBadges();

    // Highest score
    const highestEl = document.getElementById('stat-highest-score');
    if (this.examHistory.length > 0) {
      const maxScore = Math.max(...this.examHistory.map(h => h.score));
      highestEl.textContent = `${maxScore} 分`;
      highestEl.className = maxScore >= 80 ? 'text-2xl font-bold text-emerald-600 dark:text-emerald-400' : 'text-2xl font-bold text-amber-500';
    } else {
      highestEl.textContent = '-- 分';
    }

    // Chapter Cards
    const chContainer = document.getElementById('home-chapter-cards');
    if (chContainer) {
      const chapterMeta = [
        { id: 1, label: '第一章', title: '民用航空法及相關法規', count: 146, icon: '⚖️', color: 'blue' },
        { id: 2, label: '第二章', title: '基礎飛行原理', count: 234, icon: '✈️', color: 'indigo' },
        { id: 3, label: '第三章', title: '氣象', count: 129, icon: '⛅', color: 'sky' },
        { id: 4, label: '第四章', title: '緊急處置與飛行決策', count: 79, icon: '🚨', color: 'emerald' },
      ];

      chContainer.innerHTML = chapterMeta.map(c => `
        <div class="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer bg-slate-50 dark:bg-slate-700/30" onclick="app.startPracticeWithChapter(${c.id})">
          <div class="text-2xl mb-2">${c.icon}</div>
          <span class="text-xs font-bold text-blue-600 dark:text-blue-400">${c.label}</span>
          <h4 class="font-bold text-sm text-slate-800 dark:text-slate-100 line-clamp-1 mb-1">${c.title}</h4>
          <div class="text-xs text-slate-400">${c.count} 題 · 點擊刷題 ➔</div>
        </div>
      `).join('');
    }

    // Exam History List
    const histContainer = document.getElementById('home-history-list');
    if (histContainer) {
      if (this.examHistory.length === 0) {
        histContainer.innerHTML = '<p class="text-sm text-slate-400 py-3 text-center">尚無模擬考試紀錄，點擊上方按鈕開始您的第一次測驗！</p>';
      } else {
        const sorted = [...this.examHistory].reverse().slice(0, 5);
        histContainer.innerHTML = sorted.map((h, i) => `
          <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-100 dark:border-slate-700">
            <div class="flex items-center gap-3">
              <span class="px-2.5 py-1 rounded-md text-xs font-bold ${h.passed ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300'}">
                ${h.passed ? '合格' : '不合格'}
              </span>
              <div>
                <span class="text-sm font-bold text-slate-800 dark:text-slate-200">${h.score} 分</span>
                <span class="text-xs text-slate-400 ml-2">耗時 ${h.timeSpent}</span>
              </div>
            </div>
            <div class="text-xs text-slate-400 font-mono">
              ${new Date(h.date).toLocaleDateString()} ${new Date(h.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        `).join('');
      }
    }
  }

  clearExamHistory() {
    if (this.examHistory.length === 0) return;
    if (confirm('確定要清空所有的模擬測驗歷史紀錄嗎？')) {
      this.examHistory = [];
      this.saveStorage('drone_exam_history', []);
      this.renderHomeOverview();
    }
  }

  // ================= MOCK EXAM SYSTEM =================

  startMockExam() {
    if (this.questions.length === 0) {
      alert('題庫尚未載入完成，請稍候再試。');
      return;
    }

    // Draw 40 questions proportionally from the 4 chapters
    // CAA standard test: 40 questions total (each 2.5 pts = 100 max)
    // Ch1: 10 questions, Ch2: 16 questions, Ch3: 9 questions, Ch4: 5 questions = 40 questions
    const ch1 = this.questions.filter(q => q.chapterId === 1);
    const ch2 = this.questions.filter(q => q.chapterId === 2);
    const ch3 = this.questions.filter(q => q.chapterId === 3);
    const ch4 = this.questions.filter(q => q.chapterId === 4);

    const sample = (arr, n) => [...arr].sort(() => 0.5 - Math.random()).slice(0, n);

    const qSet = [
      ...sample(ch1, 10),
      ...sample(ch2, 16),
      ...sample(ch3, 9),
      ...sample(ch4, 5)
    ].sort(() => 0.5 - Math.random()); // Shuffle 40 questions

    this.examQuestions = qSet;
    this.examAnswers = {};
    this.examFlags = {};
    this.examCurrentIdx = 0;
    this.examTimeRemaining = 3600; // 60 mins
    this.examTimeSpent = 0;

    this.startExamTimer();
    this.navigate('exam');
    this.renderExamQuestion();
  }

  startExamTimer() {
    this.stopExamTimer();
    const timerEl = document.getElementById('exam-timer');
    this.examTimer = setInterval(() => {
      this.examTimeRemaining--;
      this.examTimeSpent++;

      const mins = Math.floor(this.examTimeRemaining / 60);
      const secs = this.examTimeRemaining % 60;
      if (timerEl) {
        timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        if (this.examTimeRemaining <= 300) {
          timerEl.className = 'text-xl sm:text-2xl font-black font-mono tracking-wider text-rose-500 animate-pulse';
        } else {
          timerEl.className = 'text-xl sm:text-2xl font-black font-mono tracking-wider text-slate-900 dark:text-white';
        }
      }

      if (this.examTimeRemaining <= 0) {
        this.stopExamTimer();
        alert('時間結束！系統將自動交卷結算成績。');
        this.finishExamNow();
      }
    }, 1000);
  }

  stopExamTimer() {
    if (this.examTimer) {
      clearInterval(this.examTimer);
      this.examTimer = null;
    }
  }

  renderExamQuestion() {
    const q = this.examQuestions[this.examCurrentIdx];
    if (!q) return;

    // Progress
    const progressText = document.getElementById('exam-progress-text');
    const progressBar = document.getElementById('exam-progress-bar');
    if (progressText) progressText.textContent = `${this.examCurrentIdx + 1} / ${this.examQuestions.length}`;
    if (progressBar) progressBar.style.width = `${((this.examCurrentIdx + 1) / this.examQuestions.length) * 100}%`;

    // Metadata
    document.getElementById('exam-q-chapter').textContent = `${q.chapterLabel} ${q.chapterTitle}`;
    document.getElementById('exam-q-id').textContent = `ID: ${q.id}`;
    document.getElementById('exam-q-text').textContent = `${this.examCurrentIdx + 1}. ${q.question}`;

    // Flag status
    const isFlagged = !!this.examFlags[this.examCurrentIdx];
    const flagBtn = document.getElementById('exam-flag-btn');
    const flagIndicator = document.getElementById('exam-q-flagged-indicator');
    if (flagBtn) {
      if (isFlagged) {
        flagBtn.className = 'px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 font-semibold text-sm flex items-center gap-1.5 transition';
        document.getElementById('exam-flag-text').textContent = '已標記';
      } else {
        flagBtn.className = 'px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-sm flex items-center gap-1.5 transition';
        document.getElementById('exam-flag-text').textContent = '標記待查';
      }
    }
    if (flagIndicator) {
      flagIndicator.classList.toggle('hidden', !isFlagged);
    }

    // Options rendering
    const container = document.getElementById('exam-options-container');
    const currentAnswer = this.examAnswers[this.examCurrentIdx];

    const optKeys = ['A', 'B', 'C', 'D'];
    container.innerHTML = optKeys.map(key => {
      const isSelected = currentAnswer === key;
      const cardClass = isSelected
        ? 'border-2 border-blue-600 bg-blue-50 dark:bg-blue-900/40 text-blue-900 dark:text-blue-100 shadow-sm'
        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-slate-200';
      const badgeClass = isSelected
        ? 'bg-blue-600 text-white font-bold'
        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold';

      return `
        <div onclick="app.selectExamAnswer('${key}')" class="option-card p-4 rounded-xl ${cardClass} flex items-start gap-3.5 transition">
          <span class="w-8 h-8 rounded-lg ${badgeClass} flex items-center justify-center shrink-0 text-sm">
            ${key}
          </span>
          <div class="option-text flex-1 pt-1 font-medium leading-relaxed">
            ${q.options[key]}
          </div>
        </div>
      `;
    }).join('');

    // Prev / Next button states
    const prevBtn = document.getElementById('exam-btn-prev');
    const nextBtn = document.getElementById('exam-btn-next');
    if (prevBtn) prevBtn.disabled = this.examCurrentIdx === 0;
    if (nextBtn) {
      if (this.examCurrentIdx === this.examQuestions.length - 1) {
        nextBtn.innerHTML = '交卷確認 🏁';
        nextBtn.className = 'px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md transition flex items-center gap-2';
      } else {
        nextBtn.innerHTML = '下一題 ➡️';
        nextBtn.className = 'px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-500/20 transition flex items-center gap-2';
      }
    }
  }

  selectExamAnswer(optKey) {
    this.examAnswers[this.examCurrentIdx] = optKey;
    this.renderExamQuestion();
  }

  toggleExamFlag() {
    this.examFlags[this.examCurrentIdx] = !this.examFlags[this.examCurrentIdx];
    this.renderExamQuestion();
  }

  prevExamQuestion() {
    if (this.examCurrentIdx > 0) {
      this.examCurrentIdx--;
      this.renderExamQuestion();
    }
  }

  nextExamQuestion() {
    if (this.examCurrentIdx < this.examQuestions.length - 1) {
      this.examCurrentIdx++;
      this.renderExamQuestion();
    } else {
      this.confirmSubmitExam();
    }
  }

  // ================= SHEET MODAL (答題卡) =================

  openSheetModal() {
    const modal = document.getElementById('modal-sheet');
    const container = document.getElementById('sheet-grid-container');
    if (!modal || !container) return;

    container.innerHTML = this.examQuestions.map((q, idx) => {
      const isCurrent = idx === this.examCurrentIdx;
      const isAnswered = this.examAnswers[idx] !== undefined;
      const isFlagged = !!this.examFlags[idx];

      let bgClass = 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300';
      if (isAnswered) {
        bgClass = 'bg-blue-600 text-white shadow-sm';
      }
      if (isFlagged) {
        bgClass = 'bg-amber-400 text-amber-950 font-bold border-2 border-amber-500';
      }
      if (isCurrent) {
        bgClass += ' ring-2 ring-offset-2 ring-blue-500';
      }

      return `
        <button onclick="app.jumpExamQuestion(${idx})" class="grid-cell py-3 text-sm rounded-xl font-bold ${bgClass} hover:opacity-90 relative">
          ${idx + 1}
          ${isFlagged ? '<span class="absolute -top-1 -right-1 text-[10px]">🚩</span>' : ''}
        </button>
      `;
    }).join('');

    modal.classList.remove('hidden');
  }

  closeSheetModal() {
    const modal = document.getElementById('modal-sheet');
    if (modal) modal.classList.add('hidden');
  }

  jumpExamQuestion(idx) {
    this.examCurrentIdx = idx;
    this.closeSheetModal();
    this.renderExamQuestion();
  }

  // ================= SUBMIT EXAM & RESULTS =================

  confirmSubmitExam() {
    const modal = document.getElementById('modal-submit-confirm');
    if (!modal) return;

    const answeredCount = Object.keys(this.examAnswers).length;
    const unansweredCount = this.examQuestions.length - answeredCount;
    const flaggedCount = Object.values(this.examFlags).filter(Boolean).length;

    document.getElementById('confirm-answered-count').textContent = `${answeredCount} 題`;
    document.getElementById('confirm-unanswered-count').textContent = `${unansweredCount} 題`;
    document.getElementById('confirm-flagged-count').textContent = `${flaggedCount} 題`;

    modal.classList.remove('hidden');
  }

  closeSubmitModal() {
    const modal = document.getElementById('modal-submit-confirm');
    if (modal) modal.classList.add('hidden');
  }

  finishExamNow() {
    this.closeSubmitModal();
    this.stopExamTimer();

    // Grade Exam: 40 questions, each 2.5 pts = 100 pts.
    let correctCount = 0;
    const wrongQuestions = [];
    const chapterStats = {
      1: { name: '第一章 民航法規', total: 0, correct: 0 },
      2: { name: '第二章 飛行原理', total: 0, correct: 0 },
      3: { name: '第三章 氣象', total: 0, correct: 0 },
      4: { name: '第四章 緊急處置', total: 0, correct: 0 }
    };

    this.examQuestions.forEach((q, idx) => {
      const userAns = this.examAnswers[idx];
      const isCorrect = userAns === q.answer;

      if (chapterStats[q.chapterId]) {
        chapterStats[q.chapterId].total++;
        if (isCorrect) chapterStats[q.chapterId].correct++;
      }

      if (isCorrect) {
        correctCount++;
      } else {
        wrongQuestions.push(q);
        // Automatically add to mistakes list if not present
        if (!this.mistakes.includes(q.id)) {
          this.mistakes.push(q.id);
        }
      }
    });

    this.saveStorage('drone_mistakes', this.mistakes);
    this.updateBadges();

    const score = Math.round(correctCount * 2.5);
    const passed = score >= 80; // 80 points passing standard
    const unansweredCount = this.examQuestions.length - Object.keys(this.examAnswers).length;
    const wrongCount = this.examQuestions.length - correctCount;

    // Time spent formatted
    const spentMins = Math.floor(this.examTimeSpent / 60);
    const spentSecs = this.examTimeSpent % 60;
    const timeSpentStr = `${String(spentMins).padStart(2, '0')}:${String(spentSecs).padStart(2, '0')}`;

    // Save Exam Record
    const record = {
      date: new Date().toISOString(),
      score,
      passed,
      correctCount,
      wrongCount,
      timeSpent: timeSpentStr
    };
    this.examHistory.push(record);
    this.saveStorage('drone_exam_history', this.examHistory);

    // Play sound
    this.playSound(passed ? 'pass' : 'wrong');

    // Setup result view data
    this.examResult = {
      score,
      passed,
      correctCount,
      wrongCount,
      unansweredCount,
      timeSpentStr,
      chapterStats
    };

    this.renderResultView();
    this.navigate('result');
  }

  renderResultView() {
    if (!this.examResult) return;
    const { score, passed, correctCount, wrongCount, unansweredCount, timeSpentStr, chapterStats } = this.examResult;

    const badgeEl = document.getElementById('result-status-badge');
    const scoreEl = document.getElementById('result-score');
    const msgEl = document.getElementById('result-summary-message');

    if (scoreEl) scoreEl.textContent = score;
    if (document.getElementById('result-correct-count')) document.getElementById('result-correct-count').textContent = `${correctCount} 題`;
    if (document.getElementById('result-wrong-count')) document.getElementById('result-wrong-count').textContent = `${wrongCount} 題`;
    if (document.getElementById('result-unanswered-count')) document.getElementById('result-unanswered-count').textContent = `${unansweredCount} 題`;
    if (document.getElementById('result-time-spent')) document.getElementById('result-time-spent').textContent = timeSpentStr;

    if (passed) {
      badgeEl.textContent = '測驗結果：合格通過 🎉';
      badgeEl.className = 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold mb-4 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300';
      scoreEl.className = 'text-6xl sm:text-7xl font-black tracking-tight text-emerald-600 dark:text-emerald-400';
      msgEl.textContent = '民航局及格標準為 80 分（需答對 32 題以上）。恭喜您具備通過正式測驗之優異實力！';
    } else {
      badgeEl.textContent = '測驗結果：未達合格標準 ❌';
      badgeEl.className = 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold mb-4 bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 border border-rose-300';
      scoreEl.className = 'text-6xl sm:text-7xl font-black tracking-tight text-rose-600 dark:text-rose-400';
      msgEl.textContent = '及格標準為 80 分。所有答錯的題目已自動記錄至「錯題本」，建議多加練習弱點章節後再次挑戰！';
    }

    // Render Chapter Breakdown Bars
    const chContainer = document.getElementById('result-chapter-breakdown');
    if (chContainer) {
      chContainer.innerHTML = Object.keys(chapterStats).map(cid => {
        const item = chapterStats[cid];
        const pct = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
        let barColor = 'bg-emerald-500';
        if (pct < 70) barColor = 'bg-rose-500';
        else if (pct < 80) barColor = 'bg-amber-500';

        return `
          <div class="space-y-1.5">
            <div class="flex justify-between text-xs font-semibold">
              <span class="text-slate-700 dark:text-slate-300">${item.name}（${item.correct} / ${item.total} 題）</span>
              <span class="${pct >= 80 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'} font-bold">${pct}%</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
              <div class="${barColor} h-3 rounded-full transition-all duration-500" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Render Detailed Question Review
    this.filterReview('all');
  }

  filterReview(filter) {
    this.reviewFilter = filter;
    const filterBtns = {
      'all': document.getElementById('review-filter-all'),
      'wrong': document.getElementById('review-filter-wrong'),
      'flagged': document.getElementById('review-filter-flagged')
    };

    Object.keys(filterBtns).forEach(k => {
      const btn = filterBtns[k];
      if (btn) {
        if (k === filter) {
          btn.className = 'px-3 py-1.5 rounded-lg bg-blue-600 text-white';
        } else {
          btn.className = 'px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200';
        }
      }
    });

    const listEl = document.getElementById('result-review-list');
    if (!listEl) return;

    const filtered = this.examQuestions.map((q, idx) => ({
      q,
      idx,
      userAns: this.examAnswers[idx],
      isFlagged: !!this.examFlags[idx],
      isCorrect: this.examAnswers[idx] === q.answer
    })).filter(item => {
      if (filter === 'wrong') return !item.isCorrect;
      if (filter === 'flagged') return item.isFlagged;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<p class="text-sm text-slate-400 py-6 text-center">無符合條件的試題。</p>';
      return;
    }

    listEl.innerHTML = filtered.map(item => {
      const { q, idx, userAns, isCorrect, isFlagged } = item;
      const statusBadge = isCorrect
        ? '<span class="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">✓ 正確 (+2.5分)</span>'
        : (userAns ? '<span class="px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">✗ 答錯</span>' : '<span class="px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">未作答</span>');

      return `
        <div class="p-5 rounded-2xl border ${isCorrect ? 'border-slate-200 dark:border-slate-700' : 'border-rose-200 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/10'} space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm text-slate-800 dark:text-slate-200">第 ${idx + 1} 題</span>
              <span class="text-xs text-slate-400">(${q.chapterLabel} · ${q.id})</span>
              ${statusBadge}
            </div>
            ${isFlagged ? '<span class="text-xs text-amber-500 font-semibold">🚩 標記待查</span>' : ''}
          </div>

          <p class="question-text font-bold text-slate-900 dark:text-white">${q.question}</p>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 question-text pt-1">
            ${['A', 'B', 'C', 'D'].map(key => {
              const isOptionCorrect = q.answer === key;
              const isUserChoice = userAns === key;
              let cls = 'bg-slate-50 dark:bg-slate-700/40 text-slate-700 dark:text-slate-300 border border-transparent';
              if (isOptionCorrect) {
                cls = 'bg-emerald-100/70 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-400';
              } else if (isUserChoice && !isCorrect) {
                cls = 'bg-rose-100/70 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 font-bold border border-rose-400 line-through';
              }

              return `
                <div class="p-3 rounded-xl ${cls} flex items-start gap-2">
                  <span class="font-bold shrink-0">${key}.</span>
                  <span>${q.options[key]}</span>
                  ${isOptionCorrect ? '<span class="ml-auto text-emerald-600 dark:text-emerald-400 text-sm font-bold shrink-0 self-center">正解</span>' : ''}
                  ${isUserChoice && !isCorrect ? '<span class="ml-auto text-rose-600 dark:text-rose-400 text-sm font-bold shrink-0 self-center">你的選擇</span>' : ''}
                </div>
              `;
            }).join('')}
          </div>
          ${!isCorrect ? this.renderExplanationBox(q.explanation, 'mistake') : ''}
        </div>
      `;
    }).join('');
  }

  // ================= PRACTICE SYSTEM (CHAPTER PRACTICE) =================

  startPractice() {
    this.navigate('practice');
    this.onPracticeChapterChange();
  }

  startPracticeWithChapter(chapterId) {
    this.navigate('practice');
    const select = document.getElementById('practice-chapter-select');
    if (select) select.value = String(chapterId);
    this.onPracticeChapterChange();
  }

  startPracticeWithMistakes() {
    if (this.mistakes.length === 0) {
      alert('目前錯題本中尚無題目！');
      return;
    }
    const filtered = this.questions.filter(q => this.mistakes.includes(q.id));
    this.practiceQuestions = filtered;
    this.practiceCurrentIdx = 0;
    this.practiceAnswers = {};
    this.navigate('practice');
    this.renderPracticeQuestion();
    document.getElementById('practice-chapter-select').value = 'all';
  }

  startPracticeWithFavorites() {
    if (this.favorites.length === 0) {
      alert('目前尚未收藏任何題目！');
      return;
    }
    const filtered = this.questions.filter(q => this.favorites.includes(q.id));
    this.practiceQuestions = filtered;
    this.practiceCurrentIdx = 0;
    this.practiceAnswers = {};
    this.navigate('practice');
    this.renderPracticeQuestion();
    document.getElementById('practice-chapter-select').value = 'all';
  }

  onPracticeChapterChange() {
    const val = document.getElementById('practice-chapter-select').value;
    this.practiceChapter = val;

    let list = val === 'all'
      ? [...this.questions]
      : this.questions.filter(q => String(q.chapterId) === val);

    if (this.practiceShuffle) {
      list = list.sort(() => 0.5 - Math.random());
    }

    this.practiceQuestions = list;
    this.practiceCurrentIdx = 0;
    this.practiceAnswers = {};
    this.renderPracticeQuestion();
  }

  togglePracticeShuffle() {
    this.practiceShuffle = document.getElementById('practice-shuffle-toggle').checked;
    this.onPracticeChapterChange();
  }

  renderPracticeQuestion() {
    const totalCount = this.practiceQuestions.length;
    if (totalCount === 0) {
      document.getElementById('practice-q-text').textContent = '無符合之試題。';
      document.getElementById('practice-options-container').innerHTML = '';
      return;
    }

    const q = this.practiceQuestions[this.practiceCurrentIdx];
    document.getElementById('practice-current-idx').textContent = this.practiceCurrentIdx + 1;
    document.getElementById('practice-total-count').textContent = totalCount;

    document.getElementById('practice-q-chapter').textContent = `${q.chapterLabel} ${q.chapterTitle}`;
    document.getElementById('practice-q-id').textContent = `ID: ${q.id}`;
    document.getElementById('practice-q-text').textContent = `${this.practiceCurrentIdx + 1}. ${q.question}`;

    // Favorite icon status
    const isFav = this.favorites.includes(q.id);
    const favIcon = document.getElementById('practice-fav-icon');
    if (favIcon) {
      favIcon.textContent = isFav ? '★' : '☆';
      favIcon.className = isFav ? 'text-xl font-bold text-amber-500' : 'text-xl text-slate-400';
    }

    // Render options
    const container = document.getElementById('practice-options-container');
    const feedbackBox = document.getElementById('practice-feedback-box');
    const answeredOpt = this.practiceAnswers[q.id];

    if (!answeredOpt) {
      feedbackBox.classList.add('hidden');
    }

    const optKeys = ['A', 'B', 'C', 'D'];
    container.innerHTML = optKeys.map(key => {
      let cardCls = 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 text-slate-800 dark:text-slate-200';
      let badgeCls = 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold';

      if (answeredOpt) {
        if (key === q.answer) {
          cardCls = 'border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-bold';
          badgeCls = 'bg-emerald-500 text-white font-bold';
        } else if (key === answeredOpt && answeredOpt !== q.answer) {
          cardCls = 'border-2 border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 font-bold';
          badgeCls = 'bg-rose-500 text-white font-bold';
        } else {
          cardCls = 'opacity-60 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800';
        }
      }

      return `
        <div onclick="app.selectPracticeAnswer('${key}')" class="option-card p-4 rounded-xl ${cardCls} flex items-start gap-3.5 transition">
          <span class="w-8 h-8 rounded-lg ${badgeCls} flex items-center justify-center shrink-0 text-sm">
            ${key}
          </span>
          <div class="option-text flex-1 pt-1 font-medium leading-relaxed">
            ${q.options[key]}
          </div>
          ${answeredOpt && key === q.answer ? '<span class="text-emerald-600 dark:text-emerald-400 font-bold text-xs self-center">✓ 正確答案</span>' : ''}
          ${answeredOpt && key === answeredOpt && answeredOpt !== q.answer ? '<span class="text-rose-600 dark:text-rose-400 font-bold text-xs self-center">✗ 您的選擇</span>' : ''}
        </div>
      `;
    }).join('');

    // If already answered, show feedback
    if (answeredOpt) {
      const isCorrect = answeredOpt === q.answer;
      feedbackBox.classList.remove('hidden');
      if (isCorrect) {
        feedbackBox.className = 'p-4 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-900 dark:text-emerald-100 space-y-1';
        feedbackBox.innerHTML = `
          <div class="font-bold flex items-center gap-2">
            <span>🎉 回答正確！正解為【${q.answer}】</span>
          </div>
        `;
      } else {
        feedbackBox.className = 'p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-900/30 text-rose-900 dark:text-rose-100 space-y-2';
        feedbackBox.innerHTML = `
          <div class="font-bold flex items-center gap-2">
            <span>❌ 答錯了！正解為【${q.answer}】</span>
          </div>
          ${this.renderExplanationBox(q.explanation, 'error')}
          <div class="text-xs text-rose-700 dark:text-rose-300 pt-1">此題已自動納入「錯題本」，考前可專門複習。</div>
        `;
      }
    }
  }

  selectPracticeAnswer(key) {
    const q = this.practiceQuestions[this.practiceCurrentIdx];
    if (!q) return;

    this.practiceAnswers[q.id] = key;
    const isCorrect = key === q.answer;

    if (isCorrect) {
      this.playSound('correct');
    } else {
      this.playSound('wrong');
      if (!this.mistakes.includes(q.id)) {
        this.mistakes.push(q.id);
        this.saveStorage('drone_mistakes', this.mistakes);
        this.updateBadges();
      }
    }

    this.renderPracticeQuestion();
  }

  prevPracticeQuestion() {
    if (this.practiceCurrentIdx > 0) {
      this.practiceCurrentIdx--;
      this.renderPracticeQuestion();
    }
  }

  nextPracticeQuestion() {
    if (this.practiceCurrentIdx < this.practiceQuestions.length - 1) {
      this.practiceCurrentIdx++;
      this.renderPracticeQuestion();
    }
  }

  openPracticeJumpModal() {
    const total = this.practiceQuestions.length;
    const input = prompt(`請輸入想跳轉的題號 (1 ~ ${total})：`, String(this.practiceCurrentIdx + 1));
    if (input !== null) {
      const idx = parseInt(input, 10);
      if (!isNaN(idx) && idx >= 1 && idx <= total) {
        this.practiceCurrentIdx = idx - 1;
        this.renderPracticeQuestion();
      } else {
        alert('輸入的題號超出範圍！');
      }
    }
  }

  togglePracticeFavorite() {
    const q = this.practiceQuestions[this.practiceCurrentIdx];
    if (!q) return;

    if (this.favorites.includes(q.id)) {
      this.favorites = this.favorites.filter(id => id !== q.id);
    } else {
      this.favorites.push(q.id);
    }
    this.saveStorage('drone_favorites', this.favorites);
    this.updateBadges();
    this.renderPracticeQuestion();
  }

  // ================= MISTAKES SYSTEM =================

  renderMistakesView() {
    this.updateBadges();
    const listEl = document.getElementById('mistakes-list');
    const practiceBtn = document.getElementById('btn-practice-mistakes');
    if (!listEl) return;

    if (this.mistakes.length === 0) {
      listEl.innerHTML = `
        <div class="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center space-y-3">
          <div class="text-4xl">🎉</div>
          <h3 class="text-lg font-bold text-slate-800 dark:text-slate-100">太棒了！目前沒有任何錯題</h3>
          <p class="text-sm text-slate-400">在模擬考試或分章練習中答錯的題目，都會自動出現在這裡供您複習。</p>
        </div>
      `;
      if (practiceBtn) practiceBtn.disabled = true;
      return;
    }

    if (practiceBtn) practiceBtn.disabled = false;

    const mistakeQuestions = this.questions.filter(q => this.mistakes.includes(q.id));
    listEl.innerHTML = mistakeQuestions.map((q, idx) => `
      <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-rose-600 dark:text-rose-400">${q.chapterLabel} · ID: ${q.id}</span>
          <button onclick="app.removeMistake('${q.id}')" class="text-xs text-slate-400 hover:text-emerald-600 font-semibold flex items-center gap-1 transition">
            <span>✓ 已熟練（移除）</span>
          </button>
        </div>
        <p class="question-text font-bold text-slate-900 dark:text-white">${q.question}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 question-text pt-1">
          ${['A', 'B', 'C', 'D'].map(key => `
            <div class="p-3 rounded-xl ${key === q.answer ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-400' : 'bg-slate-50 dark:bg-slate-700/40 text-slate-600 dark:text-slate-300'} flex items-start gap-2">
              <span class="font-bold shrink-0">${key}.</span>
              <span>${q.options[key]}</span>
              ${key === q.answer ? '<span class="ml-auto text-emerald-600 dark:text-emerald-400 text-sm font-bold shrink-0 self-center">正解</span>' : ''}
            </div>
          `).join('')}
        </div>
        ${this.renderExplanationBox(q.explanation, 'mistake')}
      </div>
    `).join('');
  }

  removeMistake(id) {
    this.mistakes = this.mistakes.filter(m => m !== id);
    this.saveStorage('drone_mistakes', this.mistakes);
    this.renderMistakesView();
  }

  clearAllMistakes() {
    if (this.mistakes.length === 0) return;
    if (confirm('確定要清空所有的錯題紀錄嗎？')) {
      this.mistakes = [];
      this.saveStorage('drone_mistakes', []);
      this.renderMistakesView();
    }
  }

  // ================= FAVORITES SYSTEM =================

  renderFavoritesView() {
    this.updateBadges();
    const listEl = document.getElementById('favorites-list');
    const practiceBtn = document.getElementById('btn-practice-favorites');
    if (!listEl) return;

    if (this.favorites.length === 0) {
      listEl.innerHTML = `
        <div class="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center space-y-3">
          <div class="text-4xl">⭐</div>
          <h3 class="text-lg font-bold text-slate-800 dark:text-slate-100">目前尚未收藏題目</h3>
          <p class="text-sm text-slate-400">在章節練習時點擊星星圖示，就能把重要題目收藏至此。</p>
        </div>
      `;
      if (practiceBtn) practiceBtn.disabled = true;
      return;
    }

    if (practiceBtn) practiceBtn.disabled = false;

    const favQuestions = this.questions.filter(q => this.favorites.includes(q.id));
    listEl.innerHTML = favQuestions.map((q, idx) => `
      <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-amber-500">${q.chapterLabel} · ID: ${q.id}</span>
          <button onclick="app.removeFavorite('${q.id}')" class="text-xs text-slate-400 hover:text-amber-500 font-semibold flex items-center gap-1 transition">
            <span>★ 取消收藏</span>
          </button>
        </div>
        <p class="question-text font-bold text-slate-900 dark:text-white">${q.question}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 question-text pt-1">
          ${['A', 'B', 'C', 'D'].map(key => `
            <div class="p-3 rounded-xl ${key === q.answer ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-bold border border-amber-400' : 'bg-slate-50 dark:bg-slate-700/40 text-slate-600 dark:text-slate-300'} flex items-start gap-2">
              <span class="font-bold shrink-0">${key}.</span>
              <span>${q.options[key]}</span>
              ${key === q.answer ? '<span class="ml-auto text-amber-600 dark:text-amber-400 text-sm font-bold shrink-0 self-center">正解</span>' : ''}
            </div>
          `).join('')}
        </div>
        ${this.renderExplanationBox(q.explanation, 'mistake')}
      </div>
    `).join('');
  }

  removeFavorite(id) {
    this.favorites = this.favorites.filter(f => f !== id);
    this.saveStorage('drone_favorites', this.favorites);
    this.renderFavoritesView();
  }

  clearAllFavorites() {
    if (this.favorites.length === 0) return;
    if (confirm('確定要清空所有的收藏題目嗎？')) {
      this.favorites = [];
      this.saveStorage('drone_favorites', []);
      this.renderFavoritesView();
    }
  }

  // ================= SEARCH SYSTEM =================

  onSearchInput() {
    const input = document.getElementById('search-input');
    const chSelect = document.getElementById('search-chapter-filter');
    const countEl = document.getElementById('search-count');
    const listEl = document.getElementById('search-results-list');
    if (!listEl) return;

    const query = (input ? input.value : '').trim().toLowerCase();
    const chapterFilter = chSelect ? chSelect.value : 'all';

    let results = this.questions;
    if (chapterFilter !== 'all') {
      results = results.filter(q => String(q.chapterId) === chapterFilter);
    }
    if (query) {
      results = results.filter(q => {
        const textMatch = q.question.toLowerCase().includes(query);
        const optMatch = Object.values(q.options).some(o => o.toLowerCase().includes(query));
        const idMatch = q.id.toLowerCase().includes(query);
        const expMatch = (q.explanation || '').toLowerCase().includes(query);
        return textMatch || optMatch || idMatch || expMatch;
      });
    }

    if (countEl) countEl.textContent = results.length;

    if (results.length === 0) {
      listEl.innerHTML = '<p class="text-sm text-slate-400 py-10 text-center">查無相符試題，請嘗試其他關鍵字。</p>';
      return;
    }

    // Limit to max 50 for performance
    const renderList = results.slice(0, 50);
    listEl.innerHTML = renderList.map(q => `
      <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
        <div class="flex items-center justify-between text-xs">
          <span class="font-bold text-blue-600 dark:text-blue-400">${q.chapterLabel} ${q.chapterTitle}</span>
          <span class="text-slate-400 font-mono">ID: ${q.id}</span>
        </div>
        <p class="question-text font-bold text-slate-900 dark:text-white">${q.question}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 question-text pt-1">
          ${['A', 'B', 'C', 'D'].map(key => `
            <div class="p-3 rounded-xl ${key === q.answer ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-400' : 'bg-slate-50 dark:bg-slate-700/40 text-slate-600 dark:text-slate-300'} flex items-start gap-2">
              <span class="font-bold shrink-0">${key}.</span>
              <span>${q.options[key]}</span>
              ${key === q.answer ? '<span class="ml-auto text-emerald-600 dark:text-emerald-400 text-sm font-bold shrink-0 self-center">正解</span>' : ''}
            </div>
          `).join('')}
        </div>
        ${this.renderExplanationBox(q.explanation, 'info')}
      </div>
    `).join('') + (results.length > 50 ? `<div class="text-center text-xs text-slate-400 py-3">僅顯示前 50 筆結果（共 ${results.length} 筆），請輸入更精確的關鍵字。</div>` : '');
  }

  // ================= KEYBOARD SHORTCUTS =================

  handleKeydown(e) {
    if (this.currentView === 'exam') {
      if (e.key === 'ArrowLeft') {
        this.prevExamQuestion();
      } else if (e.key === 'ArrowRight') {
        this.nextExamQuestion();
      } else if (['1', 'a', 'A'].includes(e.key)) {
        this.selectExamAnswer('A');
      } else if (['2', 'b', 'B'].includes(e.key)) {
        this.selectExamAnswer('B');
      } else if (['3', 'c', 'C'].includes(e.key)) {
        this.selectExamAnswer('C');
      } else if (['4', 'd', 'D'].includes(e.key)) {
        this.selectExamAnswer('D');
      }
    } else if (this.currentView === 'practice') {
      if (e.key === 'ArrowLeft') {
        this.prevPracticeQuestion();
      } else if (e.key === 'ArrowRight') {
        this.nextPracticeQuestion();
      }
    }
  }
}

// Global instance
const app = new DroneExamApp();
window.app = app;
