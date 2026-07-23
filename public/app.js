const elements = {
  app: document.querySelector("#app"),
  homeScreen: document.querySelector("#home-screen"),
  quizScreen: document.querySelector("#quiz-screen"),
  resultsScreen: document.querySelector("#results-screen"),
  loadingScreen: document.querySelector("#loading-screen"),
  errorScreen: document.querySelector("#error-screen"),
  categoryGrid: document.querySelector("#category-grid"),
  headerStat: document.querySelector("#header-stat"),
  questionCategory: document.querySelector("#question-category"),
  questionText: document.querySelector("#question-text"),
  quizCounter: document.querySelector("#quiz-counter"),
  liveScore: document.querySelector("#live-score"),
  progressFill: document.querySelector("#progress-fill"),
  answers: document.querySelector("#answers"),
  feedback: document.querySelector("#feedback"),
  continueButton: document.querySelector("#continue-button"),
  resultGauge: document.querySelector("#result-gauge"),
  resultPercent: document.querySelector("#result-percent"),
  resultTitle: document.querySelector("#result-title"),
  resultSummary: document.querySelector("#result-summary"),
  resultCorrect: document.querySelector("#result-correct"),
  resultWrong: document.querySelector("#result-wrong"),
  resultTotal: document.querySelector("#result-total"),
  chapterResults: document.querySelector("#chapter-results"),
  chapterResultsList: document.querySelector("#chapter-results-list"),
  mistakesSection: document.querySelector("#mistakes-section"),
  mistakesList: document.querySelector("#mistakes-list")
};

const categoryColors = [
  "#46e7e1",
  "#5aa7ff",
  "#ffc85a",
  "#a58cff",
  "#4ee6a2",
  "#ff8e72",
  "#72c4ff",
  "#ef80d2",
  "#a5e05d"
];

const state = {
  data: null,
  selectedCategoryId: null,
  selectedCategoryName: "",
  questions: [],
  currentIndex: 0,
  correctCount: 0,
  mistakes: [],
  categoryStats: {},
  answered: false,
  advanceTimer: null
};

function showScreen(screen) {
  [elements.homeScreen, elements.quizScreen, elements.resultsScreen, elements.loadingScreen, elements.errorScreen]
    .forEach((item) => item.classList.toggle("is-hidden", item !== screen));
  window.scrollTo({ top: 0, behavior: "smooth" });
  elements.app.focus({ preventScroll: true });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getSavedBest(categoryId) {
  const value = Number(localStorage.getItem(`uas-quiz-best:${categoryId}`));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function renderCategories() {
  const totalQuestions = state.data.categories.reduce((sum, category) => sum + category.questions.length, 0);
  elements.headerStat.textContent = `${totalQuestions} întrebări`;
  elements.categoryGrid.innerHTML = state.data.categories.map((category, index) => {
    const best = getSavedBest(category.id);
    const bestLabel = best === null ? "" : `<span class="category-best">Record ${best}%</span>`;
    return `
      <button class="category-card" type="button" data-category-id="${escapeHtml(category.id)}" style="--accent: ${categoryColors[index % categoryColors.length]}">
        <span class="category-number">${String(index + 1).padStart(2, "0")}</span>
        <h3>${escapeHtml(category.name)}</h3>
        <span class="category-meta">${category.questions.length} întrebări ${bestLabel}</span>
      </button>
    `;
  }).join("");

  elements.categoryGrid.querySelectorAll(".category-card").forEach((button) => {
    button.addEventListener("click", () => startCategory(button.dataset.categoryId));
  });
}

function startCategory(categoryId) {
  const category = state.data.categories.find((item) => item.id === categoryId);
  if (!category) return;
  beginQuiz(category.questions, category.name, category.id);
}

function startAllCategories() {
  const questions = state.data.categories.flatMap((category) =>
    shuffleQuestions(category.questions)
      .slice(0, 20)
      .map((question) => ({ ...question, categoryName: category.name }))
  );
  beginQuiz(shuffleQuestions(questions), "Test complet", "test-complet");
}

function shuffleQuestions(questions) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

function beginQuiz(questions, name, id) {
  clearTimeout(state.advanceTimer);
  state.selectedCategoryId = id;
  state.selectedCategoryName = name;
  state.questions = questions;
  state.currentIndex = 0;
  state.correctCount = 0;
  state.mistakes = [];
  state.categoryStats = {};
  for (const question of questions) {
    const categoryName = question.categoryName || name;
    if (!state.categoryStats[categoryName]) {
      state.categoryStats[categoryName] = { correct: 0, wrong: 0, total: 0 };
    }
    state.categoryStats[categoryName].total++;
  }
  state.answered = false;
  showScreen(elements.quizScreen);
  renderQuestion();
}

function renderQuestion() {
  const question = state.questions[state.currentIndex];
  state.answered = false;
  elements.feedback.className = "feedback is-hidden";
  elements.feedback.textContent = "";
  elements.continueButton.classList.add("is-hidden");
  elements.questionCategory.textContent = question.categoryName || state.selectedCategoryName;
  elements.questionText.textContent = question.question;
  elements.quizCounter.textContent = `Întrebarea ${state.currentIndex + 1} din ${state.questions.length}`;
  elements.liveScore.textContent = `${state.correctCount} corecte`;
  elements.progressFill.style.width = `${((state.currentIndex + 1) / state.questions.length) * 100}%`;

  elements.answers.innerHTML = question.options.map((option, index) => `
    <button class="answer-button" type="button" data-answer-index="${index}">
      <span class="answer-letter">${String.fromCharCode(65 + index)}</span>
      <span>${escapeHtml(option)}</span>
    </button>
  `).join("");

  elements.answers.querySelectorAll(".answer-button").forEach((button) => {
    button.addEventListener("click", () => answerQuestion(Number(button.dataset.answerIndex)));
  });
}

function answerQuestion(selectedIndex) {
  if (state.answered) return;
  state.answered = true;

  const question = state.questions[state.currentIndex];
  const isCorrect = selectedIndex === question.correctIndex;
  const categoryName = question.categoryName || state.selectedCategoryName;
  const categoryStat = state.categoryStats[categoryName];
  const buttons = [...elements.answers.querySelectorAll(".answer-button")];
  buttons.forEach((button) => {
    button.disabled = true;
  });

  buttons[question.correctIndex].classList.add("correct");

  if (isCorrect) {
    state.correctCount++;
    categoryStat.correct++;
    elements.liveScore.textContent = `${state.correctCount} corecte`;
    elements.feedback.className = "feedback success";
    elements.feedback.textContent = "Corect! Trecem la următoarea întrebare.";
    state.advanceTimer = window.setTimeout(advanceQuiz, 650);
    return;
  }

  categoryStat.wrong++;
  buttons[selectedIndex].classList.add("wrong");
  state.mistakes.push({
    question: question.question,
    selectedAnswer: question.options[selectedIndex],
    correctAnswer: question.options[question.correctIndex],
    categoryName: question.categoryName || state.selectedCategoryName
  });
  elements.feedback.className = "feedback error";
  elements.feedback.innerHTML = `<strong>Răspuns greșit.</strong> Varianta corectă era: ${escapeHtml(question.options[question.correctIndex])}`;
  elements.continueButton.classList.remove("is-hidden");
  elements.continueButton.focus();
}

function advanceQuiz() {
  clearTimeout(state.advanceTimer);
  if (state.currentIndex >= state.questions.length - 1) {
    finishQuiz();
    return;
  }
  state.currentIndex++;
  renderQuestion();
}

function finishQuiz() {
  const total = state.questions.length;
  const wrong = total - state.correctCount;
  const percent = Math.round((state.correctCount / total) * 100);
  const previousBest = getSavedBest(state.selectedCategoryId) || 0;
  if (percent > previousBest) {
    localStorage.setItem(`uas-quiz-best:${state.selectedCategoryId}`, String(percent));
  }

  elements.resultGauge.style.setProperty("--score-angle", `${percent * 3.6}deg`);
  elements.resultPercent.textContent = `${percent}%`;
  elements.resultCorrect.textContent = state.correctCount;
  elements.resultWrong.textContent = wrong;
  elements.resultTotal.textContent = total;
  elements.resultTitle.textContent = percent >= 90 ? "Excelent!" : percent >= 70 ? "Foarte bine!" : percent >= 50 ? "Ești pe drumul bun" : "Mai exersăm";
  elements.resultSummary.textContent = `Ai răspuns corect la ${state.correctCount} din ${total} întrebări din „${state.selectedCategoryName}”.`;

  const categoryEntries = Object.entries(state.categoryStats);
  if (categoryEntries.length > 1) {
    elements.chapterResults.classList.remove("is-hidden");
    elements.chapterResultsList.innerHTML = categoryEntries.map(([categoryName, stats]) => {
      const categoryPercent = Math.round((stats.correct / stats.total) * 100);
      return `
        <div class="chapter-result-row">
          <div class="chapter-result-name">
            <strong>${escapeHtml(categoryName)}</strong>
            <span>${categoryPercent}%</span>
          </div>
          <div class="chapter-result-numbers">
            <span class="chapter-correct">${stats.correct} corecte</span>
            <span class="chapter-wrong">${stats.wrong} greșite</span>
          </div>
          <div class="chapter-result-track">
            <span style="width: ${categoryPercent}%"></span>
          </div>
        </div>
      `;
    }).join("");
  } else {
    elements.chapterResults.classList.add("is-hidden");
    elements.chapterResultsList.innerHTML = "";
  }

  if (state.mistakes.length) {
    elements.mistakesSection.classList.remove("is-hidden");
    elements.mistakesList.innerHTML = state.mistakes.map((mistake, index) => `
      <article class="mistake-card">
        <h3>${index + 1}. ${escapeHtml(mistake.question)}</h3>
        <p>Răspunsul tău: ${escapeHtml(mistake.selectedAnswer)}</p>
        <p class="correct-answer">Răspuns corect: ${escapeHtml(mistake.correctAnswer)}</p>
      </article>
    `).join("");
  } else {
    elements.mistakesSection.classList.add("is-hidden");
    elements.mistakesList.innerHTML = "";
  }

  renderCategories();
  showScreen(elements.resultsScreen);
}

function goHome() {
  clearTimeout(state.advanceTimer);
  showScreen(elements.homeScreen);
}

document.querySelector("#home-button").addEventListener("click", goHome);
document.querySelector("#exit-quiz-button").addEventListener("click", goHome);
document.querySelector("#results-home-button").addEventListener("click", goHome);
document.querySelector("#start-all-button").addEventListener("click", startAllCategories);
document.querySelector("#continue-button").addEventListener("click", advanceQuiz);
document.querySelector("#retry-button").addEventListener("click", () => {
  beginQuiz(state.questions, state.selectedCategoryName, state.selectedCategoryId);
});

window.addEventListener("keydown", (event) => {
  if (elements.quizScreen.classList.contains("is-hidden") || state.answered) return;
  const answerIndex = ["1", "2", "3", "a", "b", "c"].indexOf(event.key.toLowerCase()) % 3;
  if (answerIndex >= 0) answerQuestion(answerIndex);
});

async function initialize() {
  try {
    const response = await fetch("/questions.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    renderCategories();
    showScreen(elements.homeScreen);
  } catch (error) {
    console.error(error);
    showScreen(elements.errorScreen);
  }
}

initialize();
