const editorSessions = new Map();
let activeEditorId = "";

function editorField(label, name, value, attributes = "") {
  return `<label>${label}<input data-bind="${name}" value="${escapeHtml(value)}" ${attributes}></label>`;
}

function editorText(label, name, value, attributes = "") {
  return `<label>${label}<textarea data-bind="${name}" ${attributes}>${escapeHtml(value)}</textarea></label>`;
}

function editorAction(label, action, value = "", disabled = false) {
  return `<button type="button" class="pill outline" data-editor="${action}" data-value="${value}" ${disabled ? "disabled" : ""}>${label}</button>`;
}

function editorMoves(type, id, index, length) {
  return `${editorAction("Move Up", type + "-up", id, index === 0)}
    ${editorAction("Move Down", type + "-down", id, index === length - 1)}
    ${editorAction("Remove", type + "-remove", id)}`;
}

function renderEditorAccess() {
  app.innerHTML = `<div class="inner">${header()}<main class="wrap"><section class="empty">
    <h1>Course editor</h1>
    <p>The account <strong>${escapeHtml(account.user.username)}</strong> needs instructor access to create or edit courses.</p>
    <p><a class="pill outline" href="#/profile/settings">Account Settings</a></p>
  </section></main></div>`;
}

function renderEditor(id) {
  const original = id === "new" ? null : courseById(id);
  if (id !== "new" && !original && !editorSessions.has(id)) {
    renderMissing("Course Not Found");
    return;
  }
  const draft = editorSessions.get(id) ?? {
    course: original ? structuredClone(original) : newCourse(),
    dirty: false,
    saving: false,
  };
  editorSessions.set(id, draft);
  activeEditorId = id;
  const course = draft.course;
  const moduleOptions = (selected) =>
    course.modules
      .map(
        (module) =>
          `<option value="${module.id}" ${module.id === selected ? "selected" : ""}>${escapeHtml(module.title || "Untitled module")}</option>`,
      )
      .join("");
  const lessons = (module) =>
    course.lessons.filter((lesson) => lesson.module === module);
  const field = (label, name, value, attributes = "") =>
    editorField(label, "course." + name, value, attributes);
  app.innerHTML = `<div class="inner">${header("profile")}<main class="editor">
    <a class="back" href="#/profile/courses">← Back to My Courses</a>
    <div class="editor-heading"><div><h1>${original || course.revision ? "Edit Course" : "Create Course"}</h1>
    <p>${libraryMode === "local" ? "Changes are stored in this browser." : "Published changes are available when you open this site on another device."}</p></div>
    <span class="course-state">${course.status}</span></div>
    <form id="course-editor">
      <fieldset ${draft.saving ? "disabled" : ""}>
        <section class="editor-section"><h2>Course Details</h2>
          <div class="edit-grid">${field("Course Title", "name", course.name, "required maxlength=100")}
            <label>Category<select data-bind="course.category">${categories
              .slice(1)
              .map(
                ([key, name]) =>
                  `<option value="${key}" ${key === course.category ? "selected" : ""}>${name}</option>`,
              )
              .join("")}</select></label>
            ${field("Duration in Weeks", "weeks", course.weeks, "type=number min=1 max=104 required")}
            <label>Cover<select data-bind="course.cover-preset">
              <option value="" ${!COURSE_COVERS.includes(course.cover) ? "selected" : ""}>Custom Image</option>
              ${COURSE_COVERS.map((cover) => {
                const label = cover
                  .replace(/^catalog-/, "")
                  .replaceAll("-", " ");
                return `<option value="${cover}" ${course.cover === cover ? "selected" : ""}>${label[0].toUpperCase() + label.slice(1)}</option>`;
              }).join("")}
            </select></label>
          </div>
          <div class="cover-editor">
            <label>Custom Cover URL<input data-bind="course.cover" type="url" maxlength="750" placeholder="https://" value="${COURSE_COVERS.includes(course.cover) ? "" : escapeHtml(course.cover)}"></label>
            <img class="cover-preview" src="${cover(course)}" alt="Cover preview">
          </div>
          ${editorText("Course Description", "course.intro", course.intro, "maxlength=3000 rows=5")}
          ${editorText("Learning Outcomes (one per line)", "course.outcomes", course.outcomes.join("\n"), "rows=3")}
        </section>
        <section class="editor-section"><div class="section-head"><h2>Modules and Lessons</h2>${editorAction("+ Add Module", "module-add", "", course.modules.length >= 16)}</div>
          ${course.modules
            .map(
              (module, index) => `<article class="editor-module">
            <div class="edit-row"><strong>Module ${index + 1}</strong><div class="edit-buttons">${editorMoves("module", module.id, index, course.modules.length)}</div></div>
            ${editorField("Module Title", "modules." + index + ".title", module.title, "required maxlength=100")}
            ${lessons(module.id)
              .map((lesson, position, siblings) => {
                const base =
                  "lessons." +
                  course.lessons.findIndex(({ id }) => id === lesson.id);
                const player = videoSource(lesson.video);
                return `<div class="editor-lesson">
                <div class="edit-row"><strong>Lesson ${position + 1}</strong><div class="edit-buttons">${editorMoves("lesson", lesson.id, position, siblings.length)}</div></div>
                <div class="edit-grid">${editorField("Lesson Title", base + ".title", lesson.title, "required maxlength=130")}
                  <label>Module<select data-bind="${base}.module">${moduleOptions(module.id)}</select></label></div>
                ${editorText("Lesson Text", base + ".description", lesson.description, "rows=4 maxlength=6000")}
                ${editorField("Video URL", base + ".video", lesson.video, 'type=url maxlength=750 placeholder="YouTube or direct HTTPS MP4/WebM URL"')}
                <div class="edit-row video-field"><label>Choose a Tutorial
                  <select data-bind="${base}.tutorial"><option value="">Select a video</option>
                    ${Object.values(tutorials)
                      .map(
                        ([videoId, title]) =>
                          `<option value="${videoId}" ${player?.link === tutorialLink(videoId) ? "selected" : ""}>${title}</option>`,
                      )
                      .join("")}
                  </select></label>
                  ${player ? `<a class="pill outline" href="${escapeHtml(player.link)}" target="_blank" rel="noopener noreferrer">Open Video ↗</a>` : ""}</div>
              </div>`;
              })
              .join("")}
            ${editorAction("+ Add Lesson", "lesson-add", module.id, course.lessons.length >= 48)}
          </article>`,
            )
            .join("")}
        </section>
        <section class="editor-section" lang="ru"><div class="section-head"><h2>Тестирование</h2>${editorAction("+ Добавить вопрос", "question-add", "", course.questions.length >= 20)}</div>
          ${course.questions
            .map((question, index) => {
              const base = "questions." + index;
              return `<article class="editor-module"><div class="edit-row"><strong>Вопрос ${index + 1}</strong>
              <div class="edit-buttons">${editorAction("Вверх", "question-up", index, index === 0)}${editorAction("Вниз", "question-down", index, index === course.questions.length - 1)}${editorAction("Удалить", "question-remove", index)}</div></div>
              ${editorField("Вопрос", base + ".prompt", question.prompt, "required maxlength=500")}
              <div class="edit-grid">${question.options.map((option, position) => editorField("Вариант " + (position + 1), base + ".options." + position, option, "required maxlength=300")).join("")}</div>
              <label>Правильный ответ<select data-bind="${base}.correct">${question.options.map((_, position) => `<option value="${position}" ${question.correct === position ? "selected" : ""}>Вариант ${position + 1}</option>`).join("")}</select></label>
            </article>`;
            })
            .join("")}
        </section>
        <div class="editor-save">
          <p id="editor-status" role="status">${escapeHtml(draft.message || (draft.dirty ? "Unsaved changes" : libraryError))}</p>
          <div class="edit-buttons">
            ${original && original.status !== "archived" ? editorAction("Archive", "archive") : ""}
            ${original?.status === "published" ? editorAction("Unpublish", "unpublish") : ""}
            ${original?.status === "archived" ? editorAction("Restore as Draft", "unpublish") : ""}
            <button class="pill outline" name="course-action" value="save">Save Changes</button>
            ${original?.status === "published" ? "" : '<button class="pill dark" name="course-action" value="publish">Publish Course</button>'}
          </div>
        </div>
      </fieldset>
    </form>
  </main></div>`;
}

function activeEditor() {
  return document.body.dataset.view === "edit"
    ? editorSessions.get(activeEditorId)
    : null;
}

function markEditor(draft, message = "Unsaved changes") {
  draft.dirty = true;
  draft.message = message;
  document.querySelector("#editor-status").textContent = message;
}

function editorRefresh() {
  const scroll = window.scrollY;
  renderEditor(activeEditorId);
  window.scrollTo({ top: scroll, behavior: "instant" });
}

function editInput(target) {
  const draft = activeEditor();
  const binding = target.dataset.bind;
  if (!draft || !binding) return;
  const path = binding.split(".");
  const key = path.pop();
  if (path[0] === "course") path.shift();
  const record = path.reduce((current, part) => current[part], draft.course);
  if (key === "cover-preset") draft.course.cover = target.value;
  else if (key === "tutorial") {
    if (!target.value) return;
    record.video = tutorialLink(target.value);
  } else if (["weeks", "correct"].includes(key))
    record[key] = Number(target.value);
  else if (key === "outcomes")
    record.outcomes = target.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  else record[key] = target.value;
  markEditor(draft);
  if (key === "cover") {
    const preview = document.querySelector(".cover-preview");
    if (secureUrl(target.value)) preview.src = cover(draft.course);
  }
  if (["module", "cover-preset", "tutorial"].includes(key)) editorRefresh();
}

function moveEditorItem(items, index, other, operation) {
  if (index < 0) return;
  if (operation === "remove") items.splice(index, 1);
  else if (other >= 0 && other < items.length)
    [items[index], items[other]] = [items[other], items[index]];
}

async function saveEditor(status) {
  const draft = activeEditor();
  if (!draft || draft.saving) return;
  const form = document.querySelector("#course-editor");
  if (!form.reportValidity()) return;
  const id = activeEditorId;
  const course = structuredClone(draft.course);
  delete course.card;
  course.status = status ?? course.status;
  draft.saving = true;
  draft.message = "Saving…";
  form.querySelector("fieldset").disabled = true;
  document.querySelector("#editor-status").textContent = draft.message;
  try {
    const saved = await storeCourse(course);
    const isActive = activeEditor() === draft;
    editorSessions.delete(id);
    recordActivity(
      "upload",
      saved.status === "published"
        ? "You updated a published course"
        : "You saved a course",
    );
    editorSessions.set(saved.id, {
      course: structuredClone(saved),
      dirty: false,
      saving: false,
      message:
        saved.status === "published"
          ? "Published to the course catalog."
          : "Changes saved.",
    });
    if (!isActive) return;
    if (id !== saved.id) location.replace("#/edit/" + saved.id);
    else editorRefresh();
  } catch (error) {
    draft.saving = false;
    draft.message = error.message;
    if (activeEditor() !== draft) return;
    form.querySelector("fieldset").disabled = false;
    document.querySelector("#editor-status").textContent = error.message;
  }
}

document.addEventListener("input", ({ target }) => {
  if (!(target instanceof HTMLSelectElement)) editInput(target);
});
document.addEventListener("change", ({ target }) => {
  if (target instanceof HTMLSelectElement) editInput(target);
});
document.addEventListener("submit", (event) => {
  if (event.target.id !== "course-editor") return;
  event.preventDefault();
  saveEditor(event.submitter?.value === "publish" ? "published" : undefined);
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-editor]");
  const draft = activeEditor();
  if (!button || !draft) return;
  const { editor: action, value } = button.dataset;
  const { modules, lessons, questions } = draft.course;
  if (action === "archive" || action === "unpublish") {
    saveEditor(action === "archive" ? "archived" : "draft");
    return;
  }
  const [type, operation] = action.split("-");
  const direction = operation === "up" ? -1 : 1;
  if (type === "module") {
    if (operation === "add")
      modules.push({
        id: newEditorId(),
        title: "Module " + (modules.length + 1),
      });
    else if (
      operation === "remove" &&
      lessons.some((lesson) => lesson.module === value)
    ) {
      markEditor(
        draft,
        "Move or remove this module’s lessons before removing it.",
      );
      document
        .querySelector("#editor-status")
        .scrollIntoView({ block: "nearest" });
      return;
    } else {
      const index = modules.findIndex((module) => module.id === value);
      moveEditorItem(modules, index, index + direction, operation);
    }
  } else if (type === "lesson") {
    if (operation === "add")
      lessons.push({
        id: newEditorId(),
        module: value,
        title: "",
        description: "",
        video: "",
      });
    else {
      const index = lessons.findIndex((lesson) => lesson.id === value);
      const siblings = lessons
        .map((lesson, i) => (lesson.module === lessons[index]?.module ? i : -1))
        .filter((i) => i !== -1);
      moveEditorItem(
        lessons,
        index,
        siblings[siblings.indexOf(index) + direction],
        operation,
      );
    }
  } else if (type === "question") {
    if (operation === "add")
      questions.push({ prompt: "", options: ["", "", "", ""], correct: 0 });
    else
      moveEditorItem(
        questions,
        Number(value),
        Number(value) + direction,
        operation,
      );
  }
  markEditor(draft);
  editorRefresh();
});

window.addEventListener("beforeunload", (event) => {
  if (
    [...editorSessions.values()].some((draft) => draft.dirty || draft.saving)
  ) {
    event.preventDefault();
    event.returnValue = "";
  }
});
