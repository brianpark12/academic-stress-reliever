const STORAGE_KEY = "gradebook.data.v1";
const palette = ["#8fb19a", "#d9a276", "#879fbd", "#bd91ad", "#d0b766", "#79a9a5"];

const elements = {
  subjectList: document.querySelector("#subject-list"),
  subjectTitle: document.querySelector("#subject-title"),
  breadcrumbSubject: document.querySelector("#breadcrumb-subject"),
  averageValue: document.querySelector("#average-value"),
  averageCaption: document.querySelector("#average-caption"),
  averageProgress: document.querySelector("#average-progress"),
  gradeLetter: document.querySelector("#grade-letter"),
  gradedCount: document.querySelector("#graded-count"),
  categoryCount: document.querySelector("#category-count"),
  weightTotal: document.querySelector("#weight-total"),
  weightNote: document.querySelector("#weight-note"),
  categoryList: document.querySelector("#category-list"),
  emptyState: document.querySelector("#empty-state"),
  finalCategory: document.querySelector("#final-category"),
  finalForm: document.querySelector("#final-form"),
  targetGrade: document.querySelector("#target-grade"),
  finalResult: document.querySelector("#final-result"),
  resultScore: document.querySelector("#result-score"),
  resultDetail: document.querySelector("#result-detail"),
  toast: document.querySelector("#toast"),
  categoryDialog: document.querySelector("#category-dialog"),
  gradeDialog: document.querySelector("#grade-dialog"),
  subjectDialog: document.querySelector("#subject-dialog"),
};

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createSubject(name) {
  return { id: makeId(), name, categories: [] };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.subjects) && saved.subjects.length > 0) {
      const subjects = saved.subjects
        .filter((subject) => subject && typeof subject.id === "string" && typeof subject.name === "string" && Array.isArray(subject.categories))
        .map((subject) => ({
          id: subject.id,
          name: subject.name,
          categories: subject.categories
            .filter((category) => category && typeof category.id === "string" && typeof category.name === "string")
            .map((category) => ({
              id: category.id,
              name: category.name,
              weight: Number(category.weight) || 0,
              grades: Array.isArray(category.grades)
                ? category.grades.filter((grade) => grade && typeof grade.id === "string" && Number.isFinite(Number(grade.earned)) && Number(grade.possible) > 0)
                  .map((grade) => ({ id: grade.id, name: String(grade.name || "Untitled grade"), earned: Number(grade.earned), possible: Number(grade.possible) }))
                : [],
            })),
        }));
      if (subjects.length > 0) {
        return { subjects, activeSubjectId: subjects.some((subject) => subject.id === saved.activeSubjectId) ? saved.activeSubjectId : subjects[0].id };
      }
    }
  } catch (error) {
    console.error("Could not load saved gradebook data.", error);
    showToast("Your saved data couldn't be loaded. A fresh gradebook is ready.");
  }
  const subject = createSubject("Biology");
  return { subjects: [subject], activeSubjectId: subject.id };
}

let toastTimeout;
let state = loadData();

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    document.querySelector(".sidebar-footer").innerHTML = '<span class="status-dot"></span> Saved on this device';
  } catch (error) {
    console.error("Could not save gradebook data.", error);
    document.querySelector(".sidebar-footer").textContent = "Could not save changes";
    showToast("Your changes couldn't be saved. Check your browser storage settings.");
  }
}

function showToast(message) {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => elements.toast.classList.remove("visible"), 3200);
}

function activeSubject() {
  return state.subjects.find((subject) => subject.id === state.activeSubjectId) ?? state.subjects[0];
}

function categoryAverage(category) {
  const totalPossible = category.grades.reduce((sum, grade) => sum + grade.possible, 0);
  if (totalPossible === 0) return null;
  const totalEarned = category.grades.reduce((sum, grade) => sum + grade.earned, 0);
  return (totalEarned / totalPossible) * 100;
}

function classAverage(subject, excludedCategoryId = null) {
  const graded = subject.categories
    .filter((category) => category.id !== excludedCategoryId && category.weight > 0 && categoryAverage(category) !== null);
  const totalWeight = graded.reduce((sum, category) => sum + category.weight, 0);
  if (!totalWeight) return null;
  return graded.reduce((sum, category) => sum + categoryAverage(category) * category.weight, 0) / totalWeight;
}

function letterGrade(average) {
  if (average >= 90) return "A";
  if (average >= 80) return "B";
  if (average >= 70) return "C";
  if (average >= 60) return "D";
  return "F";
}

function renderSubjects() {
  elements.subjectList.innerHTML = "";
  state.subjects.forEach((subject) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `subject-item${subject.id === state.activeSubjectId ? " active" : ""}`;
    button.setAttribute("aria-current", subject.id === state.activeSubjectId ? "page" : "false");
    button.innerHTML = '<span class="subject-dot" aria-hidden="true"></span>';
    const name = document.createElement("span");
    name.className = "subject-item-name";
    name.textContent = subject.name;
    button.append(name);
    button.title = subject.name;
    button.addEventListener("click", () => {
      state.activeSubjectId = subject.id;
      saveData();
      render();
    });
    elements.subjectList.append(button);
  });
}

function createIconButton(label, symbol, callback, danger = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `subtle-button${danger ? " danger" : ""}`;
  button.setAttribute("aria-label", label);
  button.title = label;
  button.textContent = symbol;
  button.addEventListener("click", callback);
  return button;
}

function renderCategories(subject) {
  elements.categoryList.innerHTML = "";
  elements.emptyState.hidden = subject.categories.length > 0;
  subject.categories.forEach((category, index) => {
    const average = categoryAverage(category);
    const card = document.createElement("article");
    card.className = "category-card";

    const header = document.createElement("div");
    header.className = "category-header";
    const nameGroup = document.createElement("div");
    nameGroup.className = "category-name-group";
    const accent = document.createElement("span");
    accent.className = "category-accent";
    accent.style.backgroundColor = palette[index % palette.length];
    accent.setAttribute("aria-hidden", "true");
    const title = document.createElement("h3");
    title.className = "category-title";
    title.textContent = category.name;
    const weight = document.createElement("span");
    weight.className = "category-weight";
    weight.textContent = `${formatNumber(category.weight)}% of grade`;
    nameGroup.append(accent, title, weight);

    const controls = document.createElement("div");
    controls.className = "category-controls";
    if (average !== null) {
      const averagePill = document.createElement("span");
      averagePill.className = "category-average";
      averagePill.textContent = `${formatNumber(average)}%`;
      controls.append(averagePill);
    }
    controls.append(
      createIconButton(`Edit ${category.name}`, "✎", () => openCategoryDialog(category)),
      createIconButton(`Delete ${category.name}`, "×", () => deleteCategory(category.id), true),
    );
    header.append(nameGroup, controls);

    const progressTrack = document.createElement("div");
    progressTrack.className = "category-progress";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", `${category.name} average`);
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", average === null ? "0" : String(Math.round(average)));
    const progress = document.createElement("span");
    progress.style.width = `${Math.max(0, Math.min(100, average ?? 0))}%`;
    progress.style.backgroundColor = palette[index % palette.length];
    progressTrack.append(progress);

    const gradeList = document.createElement("div");
    gradeList.className = "grade-list";
    if (category.grades.length === 0) {
      const empty = document.createElement("div");
      empty.className = "category-empty";
      empty.textContent = "No grades yet — add one when you're ready.";
      gradeList.append(empty);
    } else {
      category.grades.forEach((grade) => {
        const row = document.createElement("div");
        row.className = "grade-row";
        const info = document.createElement("div");
        info.className = "grade-info";
        const check = document.createElement("span");
        check.className = "grade-check";
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        const gradeName = document.createElement("span");
        gradeName.className = "grade-name";
        gradeName.textContent = grade.name;
        info.append(check, gradeName);
        const score = document.createElement("div");
        score.className = "grade-score";
        const points = document.createElement("span");
        points.textContent = `${formatNumber(grade.earned)} / ${formatNumber(grade.possible)} pts`;
        const percent = document.createElement("span");
        percent.className = "grade-percent";
        percent.textContent = `${formatNumber((grade.earned / grade.possible) * 100)}%`;
        score.append(points, percent, createIconButton(`Delete ${grade.name}`, "×", () => deleteGrade(category.id, grade.id), true));
        row.append(info, score);
        gradeList.append(row);
      });
    }

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "add-grade-button";
    addButton.innerHTML = "<span>+</span> Add a grade";
    addButton.addEventListener("click", () => openGradeDialog(category));
    card.append(header, progressTrack, gradeList, addButton);
    elements.categoryList.append(card);
  });
}

function formatNumber(number) {
  return Number(number).toLocaleString(undefined, { maximumFractionDigits: 1 });
}

function updateFinalResult() {
  const subject = activeSubject();
  const category = subject.categories.find((item) => item.id === elements.finalCategory.value);
  const target = Number(elements.targetGrade.value);
  elements.finalResult.classList.remove("over-target");
  if (!category) {
    elements.resultScore.innerHTML = "—<span>%</span>";
    elements.resultDetail.textContent = "Add a category to start planning your final.";
    return;
  }
  if (!Number.isFinite(target) || target < 0 || target > 100) {
    elements.resultScore.innerHTML = "—<span>%</span>";
    elements.resultDetail.textContent = "Enter a target between 0% and 100%.";
    return;
  }
  if (category.weight <= 0 || category.weight >= 100) {
    elements.resultScore.innerHTML = "—<span>%</span>";
    elements.resultDetail.textContent = "The final category needs a weight between 0% and 100%.";
    return;
  }
  const currentAverage = classAverage(subject, category.id);
  if (currentAverage === null) {
    elements.resultScore.innerHTML = "—<span>%</span>";
    elements.resultDetail.textContent = "Add a grade in another category to calculate your target.";
    return;
  }
  const needed = (target * 100 - currentAverage * (100 - category.weight)) / category.weight;
  if (needed > 100) {
    elements.finalResult.classList.add("over-target");
    elements.resultScore.innerHTML = "&gt;100<span>%</span>";
    elements.resultDetail.textContent = `You'd need ${formatNumber(needed)}% on the final. Try a lower target or add more grades.`;
  } else if (needed <= 0) {
    elements.resultScore.innerHTML = "0<span>%</span>";
    elements.resultDetail.textContent = "You’ve already reached this target with your current average.";
  } else {
    elements.resultScore.innerHTML = `${formatNumber(needed)}<span>%</span>`;
    elements.resultDetail.textContent = `You need at least ${formatNumber(needed)}% on your final to reach ${formatNumber(target)}%.`;
  }
}

function renderFinalCategories(subject) {
  const previous = elements.finalCategory.value;
  elements.finalCategory.innerHTML = "";
  if (subject.categories.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Add a category first";
    elements.finalCategory.append(option);
  } else {
    subject.categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = `${category.name} (${formatNumber(category.weight)}%)`;
      elements.finalCategory.append(option);
    });
    if (subject.categories.some((category) => category.id === previous)) elements.finalCategory.value = previous;
  }
  updateFinalResult();
}

function renderOverview(subject) {
  const average = classAverage(subject);
  const gradeCount = subject.categories.reduce((sum, category) => sum + category.grades.length, 0);
  const weightTotal = subject.categories.reduce((sum, category) => sum + category.weight, 0);
  elements.averageValue.textContent = average === null ? "—" : formatNumber(average);
  elements.gradeLetter.textContent = average === null ? "—" : letterGrade(average);
  elements.averageCaption.textContent = average === null
    ? "Add your first grade to see your progress."
    : `${formatNumber(average)}% across categories with grades`;
  elements.averageProgress.style.width = `${Math.max(0, Math.min(100, average ?? 0))}%`;
  elements.gradedCount.innerHTML = `${gradeCount} <small>${gradeCount === 1 ? "grade" : "grades"}</small>`;
  elements.categoryCount.textContent = `across ${subject.categories.length} ${subject.categories.length === 1 ? "category" : "categories"}`;
  elements.weightTotal.textContent = formatNumber(weightTotal);
  elements.weightNote.textContent = Math.abs(weightTotal - 100) < 0.05 ? "all set for your final grade" : weightTotal < 100 ? `${formatNumber(100 - weightTotal)}% left to allocate` : `${formatNumber(weightTotal - 100)}% over your total`;
}

function render() {
  const subject = activeSubject();
  if (!subject) return;
  renderSubjects();
  elements.subjectTitle.textContent = subject.name;
  elements.breadcrumbSubject.textContent = subject.name;
  renderOverview(subject);
  renderCategories(subject);
  renderFinalCategories(subject);
}

function openCategoryDialog(category = null) {
  document.querySelector("#category-dialog-title").textContent = category ? "Edit category" : "Add a category";
  document.querySelector("#category-id").value = category?.id ?? "";
  document.querySelector("#category-name").value = category?.name ?? "";
  document.querySelector("#category-weight").value = category ? category.weight : "";
  const occupiedWeight = activeSubject().categories.reduce((sum, item) => sum + item.weight, 0) - (category?.weight ?? 0);
  document.querySelector("#category-weight-hint").textContent = `Other categories use ${formatNumber(occupiedWeight)}% — ${formatNumber(Math.max(0, 100 - occupiedWeight))}% remains.`;
  elements.categoryDialog.showModal();
  document.querySelector("#category-name").focus();
}

function openGradeDialog(category) {
  document.querySelector("#grade-category-id").value = category.id;
  document.querySelector("#grade-dialog-subtitle").textContent = `Add a score to ${category.name} and we'll update your average.`;
  document.querySelector("#grade-name").value = "";
  document.querySelector("#grade-earned").value = "";
  document.querySelector("#grade-possible").value = "";
  elements.gradeDialog.showModal();
  document.querySelector("#grade-name").focus();
}

function openSubjectDialog(subject = null) {
  document.querySelector("#subject-dialog-title").textContent = subject ? "Rename subject" : "Add a subject";
  document.querySelector("#subject-id").value = subject?.id ?? "";
  document.querySelector("#subject-name").value = subject?.name ?? "";
  elements.subjectDialog.showModal();
  document.querySelector("#subject-name").focus();
}

function deleteCategory(categoryId) {
  const subject = activeSubject();
  const category = subject.categories.find((item) => item.id === categoryId);
  if (!category || !window.confirm(`Delete "${category.name}" and all its grades?`)) return;
  subject.categories = subject.categories.filter((item) => item.id !== categoryId);
  saveData();
  render();
  showToast(`${category.name} and its grades were deleted.`);
}

function deleteGrade(categoryId, gradeId) {
  const category = activeSubject().categories.find((item) => item.id === categoryId);
  const grade = category?.grades.find((item) => item.id === gradeId);
  if (!category || !grade || !window.confirm(`Delete the grade "${grade.name}"?`)) return;
  category.grades = category.grades.filter((item) => item.id !== gradeId);
  saveData();
  render();
  showToast("Grade deleted.");
}

document.querySelector("#add-category-button").addEventListener("click", () => openCategoryDialog());
document.querySelector("#empty-add-category").addEventListener("click", () => openCategoryDialog());
document.querySelector("#add-subject-button").addEventListener("click", () => openSubjectDialog());
document.querySelector("#new-subject-button").addEventListener("click", () => openSubjectDialog());
document.querySelector("#rename-subject-button").addEventListener("click", () => openSubjectDialog(activeSubject()));
elements.finalCategory.addEventListener("change", updateFinalResult);
elements.targetGrade.addEventListener("input", updateFinalResult);
elements.finalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  updateFinalResult();
});

document.querySelector("#category-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const id = document.querySelector("#category-id").value;
  const name = document.querySelector("#category-name").value.trim();
  const weight = Number(document.querySelector("#category-weight").value);
  const subject = activeSubject();
  const occupiedWeight = subject.categories.reduce((sum, item) => sum + item.weight, 0) - (subject.categories.find((item) => item.id === id)?.weight ?? 0);
  if (!name || !Number.isFinite(weight) || weight <= 0 || weight > 100) {
    showToast("Enter a category name and a weight between 0% and 100%.");
    return;
  }
  if (occupiedWeight + weight > 100.05) {
    showToast(`That would bring category weights to ${formatNumber(occupiedWeight + weight)}%. The total cannot exceed 100%.`);
    return;
  }
  if (id) {
    const category = subject.categories.find((item) => item.id === id);
    if (category) Object.assign(category, { name, weight });
  } else {
    subject.categories.push({ id: makeId(), name, weight, grades: [] });
  }
  saveData();
  elements.categoryDialog.close();
  render();
  showToast(id ? "Category updated." : "Category added.");
});

document.querySelector("#grade-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const categoryId = document.querySelector("#grade-category-id").value;
  const category = activeSubject().categories.find((item) => item.id === categoryId);
  const earned = Number(document.querySelector("#grade-earned").value);
  const possible = Number(document.querySelector("#grade-possible").value);
  const name = document.querySelector("#grade-name").value.trim() || "Untitled grade";
  if (!category || !Number.isFinite(earned) || !Number.isFinite(possible) || earned < 0 || possible <= 0 || earned > possible) {
    showToast("Enter valid points. Points earned must be between 0 and points possible.");
    return;
  }
  category.grades.push({ id: makeId(), name, earned, possible });
  saveData();
  elements.gradeDialog.close();
  render();
  showToast("Grade added — your average is up to date.");
});

document.querySelector("#subject-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const id = document.querySelector("#subject-id").value;
  const name = document.querySelector("#subject-name").value.trim();
  if (!name) return;
  if (id) {
    const subject = state.subjects.find((item) => item.id === id);
    if (subject) subject.name = name;
  } else {
    const subject = createSubject(name);
    state.subjects.push(subject);
    state.activeSubjectId = subject.id;
  }
  saveData();
  elements.subjectDialog.close();
  render();
  showToast(id ? "Subject renamed." : "Subject added.");
});

document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

render();
