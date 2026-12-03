const app = document.querySelector("#app");
const searchDialog = document.querySelector("#search");
const profileDialog = document.querySelector("#login");
const messageDialog = document.querySelector("#message");

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("beauty-" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem("beauty-" + key, JSON.stringify(value));
  } catch {
    /* Keep the current session usable when storage is disabled. */
  }
}

const favorites = new Set(read("favorites", []));
const completed = new Set(read("lessons", []));
let profileName = read("profile", "");
let localActivity = read("activity", []);
let reviewOffset = 0;
let catalogFilter = "all";
let catalogQuery = "";
let catalogOrder = "popular";
let quiz = { path: "", index: 0, score: 0, answered: false };

const art = (name) => `assets/${name}.webp`;
const cover = (course) => {
  const value = course?.cover;
  return escapeHtml(
    COURSE_COVERS.includes(value)
      ? art(value)
      : (secureUrl(value)?.href ?? art("satin")),
  );
};
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (symbol) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        symbol
      ],
  );
const logo =
  '<a class="brand" href="#/" aria-label="Beauty Academy home"><img src="assets/brand.png" alt="crocket. beauty"></a>';

Object.assign(paths, {
  person:
    '<circle cx="12" cy="6" r="4"/><path d="M2 22v-2a10 7 0 0 1 20 0v2z"/>',
  bell: '<path d="M4 18h16l-2-4V8a6 6 0 0 0-12 0v6l-2 4Zm6 3a2 2 0 0 0 4 0"/>',
  chart: '<path d="M3 21h18M4 20V13h4v7m2 0V8h4v12m2 0V3h4v17"/>',
  mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m2 7 10 7L22 7"/>',
  settings:
    '<circle cx="12" cy="12" r="4"/><path d="m9 2-1 3-3 1-2 3 2 3-1 3 2 3 3 1 2 3 3-1 2-3 3-1 2-3-2-3 1-3-2-3-3-1-2-2z"/>',
  exit: '<path d="M10 3H3v18h7m-2-9h13m-5-5 5 5-5 5"/>',
  edit: '<path d="m4 16 12-12 4 4L8 20l-5 1z"/>',
  check: '<path d="m3 12 6 6L21 6"/>',
  upload: '<path d="M12 17V3m-5 5 5-5 5 5M3 15v6h18v-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
});

function navigation(active) {
  const items = [
    ["#/courses", "Courses"],
    ["#/?section=platform", "About Us"],
    ["#/?section=advantages", "Benefits"],
    ["#/?section=reviews", "Reviews"],
    ["#/?section=contacts", "Contact"],
  ];
  return items
    .map(
      ([url, name]) =>
        `<a href="${url}" ${active === name ? 'aria-current="page"' : ""}>${name}</a>`,
    )
    .join("");
}

function header(view = "") {
  const isProfile = view === "profile";
  return `<header class="site-header ${view === "home" ? "hero-header" : ""}">
    ${logo}
    <nav aria-label="Main navigation">${navigation(view === "catalog" ? "Courses" : "")}</nav>
    <div class="header-actions">
      <button class="icon-button" data-action="search" aria-label="Search courses">${icon("search")}</button>
      ${isProfile ? `<button class="icon-button header-divider" data-action="notifications" aria-label="Notifications">${icon("bell")}</button>` : ""}
      ${
        account.user || account.local
          ? `<a class="top-avatar" href="#/profile" aria-label="My Profile"><img src="${art("profile-portrait")}" alt=""></a>`
          : view === "auth"
            ? ""
            : account.allowSignup === false || (account.hasAccount && !account.multipleAccounts)
              ? '<a class="pill outline" href="#/auth?mode=login">Sign In</a>'
              : '<a class="pill outline" href="#/auth?mode=signup">Create Account</a>'
      }
    </div>
  </header>`;
}

function reviewCards() {
  return reviews
    .map((_, index) => {
      const person = (index + reviewOffset + reviews.length) % reviews.length;
      const [name, role, quote] = reviews[person];
      return `<article class="review">
      <div class="review-person"><img src="${art("avatar" + (person + 1))}" alt=""><div><strong>${name}</strong><small>${role}</small></div></div>
      <p>“${quote}”</p><div class="stars" aria-label="5 out of 5">★★★★★</div>
    </article>`;
    })
    .join("");
}

function footer() {
  return `<footer id="contacts">${logo}<nav aria-label="Footer navigation">${navigation("")}</nav>
    <a href="#/profile">My Profile</a><small>© 2025 Beauty Academy</small></footer>`;
}

function banner() {
  return `<section class="journey-banner"><div><h2>Start your journey<br>in the world of beauty</h2>
    <a class="pill dark" href="#/courses" data-action="browse">Explore Courses ${icon("arrow")}</a></div></section>`;
}

function renderHome() {
  const courses = publishedCourses();
  app.innerHTML = `<div class="home">
    <section class="hero-shell">
      ${header("home")}
      <div class="hero-content">
        <h1>Training in<br>the beauty<br>industry</h1>
        <p>Grow. Create. Inspire.</p>
        <a class="pill light" href="#/courses">Explore Courses ${icon("arrow")}</a>
        <div class="hero-note"><span></span>${courses.length} ${courses.length === 1 ? "course" : "courses"} <b>·</b> Learn at your own pace</div>
      </div>
      <a class="hero-down" href="#/?section=advantages" aria-label="See the benefits">↓</a>
    </section>
    <main class="wrap">
      <section class="benefit-strip" id="advantages" aria-label="Benefits">
        ${[
          ["play", "Lifetime<br>access"],
          ["calendar", "Flexible<br>scheduling"],
          ["heart", "Save your<br>favorites"],
          ["star", "Hands-on<br>practice"],
        ]
          .map(
            ([symbol, title]) =>
              `<div class="benefit">${icon(symbol)}<span>${title}</span></div>`,
          )
          .join("")}
      </section>
      <section class="categories" id="courses">
        <div class="section-head"><h2>Explore by Category</h2><a href="#/courses">All Courses →</a></div>
        <div class="category-grid">${categories
          .slice(1)
          .map(([id, label]) => {
            const course = courses.find((item) => item.category === id);
            const count = courses.filter((item) => item.category === id).length;
            return `<a class="category" href="#/courses/${id}">
            <img src="${cover(course)}" alt="" loading="lazy"><div class="category-info"><div><strong>${label}</strong><small>${count} ${count === 1 ? "course" : "courses"}</small></div><span class="circle" aria-hidden="true">→</span></div>
          </a>`;
          })
          .join("")}</div>
      </section>
      <section class="why" id="platform">
        <div class="why-copy"><h2>Why Beauty Academy?</h2><p>Develop practical beauty skills with courses designed by industry professionals.</p><a class="pill dark" href="#/courses">View Courses →</a></div>
        <div class="why-items">${[
          ["cap", "Current courses", "and curriculum"],
          ["diamond", "Practical work", "and real scenarios"],
          ["play", "Video tutorials", "from beauty educators"],
          ["trophy", "Course quizzes", "to check your knowledge"],
        ]
          .map(
            ([symbol, title, note]) =>
              `<div class="why-item">${icon(symbol)}<span>${title}<br><small>${note}</small></span></div>`,
          )
          .join("")}</div>
        <img class="why-photo" src="${art("dropper")}" alt="" loading="lazy">
      </section>
      <section class="reviews" id="reviews">
        <div class="section-head"><h2>Student Reviews</h2><div class="review-controls"><button class="circle" data-action="reviews" data-value="-1" aria-label="Previous review">←</button><button class="circle" data-action="reviews" data-value="1" aria-label="Next review">→</button></div></div>
        <div class="review-grid">${reviewCards()}</div>
      </section>
      ${banner()}
    </main>
    ${footer()}
  </div>`;
}

function catalogCards() {
  const query = catalogQuery.trim().toLowerCase();
  const visible = publishedCourses().filter(
    (course) =>
      (catalogFilter === "all" || course.category === catalogFilter) &&
      (course.name + " " + categories.find(([id]) => id === course.category)[1])
        .toLowerCase()
        .includes(query),
  );

  if (catalogOrder === "shortest") visible.sort((a, b) => a.weeks - b.weeks);
  if (catalogOrder === "name")
    visible.sort((a, b) => a.name.localeCompare(b.name));

  document.querySelector("#catalog-grid").innerHTML =
    visible
      .map(
        (course) =>
          `<a class="catalog-card" href="#/course/${course.id}" aria-label="${escapeHtml(course.name)}">
      <img src="${cover(course)}" alt="">
      <div class="catalog-card-info">
        <h2>${!course.revision && course.card ? course.card : escapeHtml(course.name)}</h2>
        <div class="catalog-meta"><span>${icon("clock")} ${weeksLabel(course.weeks)}</span><span>${icon("play")} ${course.lessons.length} lessons</span></div>
        <span class="circle" aria-hidden="true">→</span>
      </div>
    </a>`,
      )
      .join("") || '<p class="empty">No courses match your search.</p>';
}

function renderCatalog(id) {
  catalogFilter = id === "skin" || id === "advanced" ? "skincare" : id;
  if (!categories.some(([key]) => key === catalogFilter)) catalogFilter = "all";
  app.innerHTML = `<div class="catalog-page">
    ${header("catalog")}
    <main class="catalog">
      <div class="catalog-heading">
        <div><h1>Courses</h1><p>Learn from professionals. Grow in beauty.</p></div>
        <label class="course-search">${icon("search")}<input id="catalog-query" type="search" placeholder="Search for courses…" aria-label="Search for courses"></label>
      </div>
      <div class="catalog-bar">
        <nav class="catalog-filters" aria-label="Course categories">${categories
          .map(
            ([key, label]) =>
              `<a class="pill ${key === catalogFilter ? "dark" : "outline"}" href="#/courses${key === "all" ? "" : "/" + key}" ${key === catalogFilter ? 'aria-current="page"' : ""}>${label}</a>`,
          )
          .join("")}</nav>
        <label class="sort">Sort by: <select id="catalog-sort" aria-label="Sort courses">
          <option value="popular">Popular</option><option value="shortest">Shortest</option><option value="name">Name</option>
        </select></label>
      </div>
      <div class="course-grid" id="catalog-grid" aria-live="polite"></div>
      ${banner()}
    </main>
  </div>`;
  document.querySelector("#catalog-query").value = catalogQuery;
  document.querySelector("#catalog-sort").value = catalogOrder;
  catalogCards();
}

function favoriteButton(course) {
  const active = favorites.has(course.id);
  return `<button class="favorite ${active ? "active" : ""}" data-action="favorite" data-value="${course.id}" aria-label="Favorite" aria-pressed="${active}">${icon("heart")}</button>`;
}

function lessonHref(course, lesson) {
  return `#/lesson/${course.id}/${lesson.id}`;
}

function progressFor(course) {
  return course.lessons.filter((lesson) =>
    completed.has(`${course.id}-${lesson.id}`),
  ).length;
}

function renderMissing(title) {
  app.innerHTML = `<div class="inner">${header()}<main class="wrap"><section class="empty">
    <h1>${escapeHtml(title)}</h1><p>This page is unavailable.</p><p><a href="#/courses">Browse Courses →</a></p>
    </section></main></div>`;
}

function renderCourse(course) {
  const lessons = courseLessons(course);
  const next =
    lessons.find((lesson) => !completed.has(`${course.id}-${lesson.id}`)) ??
    lessons[0];
  const count = progressFor(course);
  app.innerHTML = `<div class="course-page inner">${header()}<main class="course-main">
    <a class="back" href="#/courses">← Back to Courses</a>
    ${course.status === "draft" ? '<p class="course-state">Draft Preview</p>' : ""}
    <section class="course-hero">
      <img src="${cover(course)}" alt="">
      <div><h1>${escapeHtml(course.name)}</h1><p class="course-copy">${escapeHtml(course.intro)}</p>
        <div class="course-meta"><span>${icon("clock")} ${weeksLabel(course.weeks)}</span><span>${icon("play")} ${lessons.length} lessons</span><span>${count}/${lessons.length} completed</span>
          ${Object.hasOwn(quizResults, course.id) ? `<span>Last quiz: ${quizResults[course.id].score}/${quizResults[course.id].total}</span>` : ""}</div>
        <div class="course-actions">${next ? `<a class="pill dark" href="${lessonHref(course, next)}">${count && count < lessons.length ? "Continue Learning" : "Start Learning"} →</a>` : ""}${favoriteButton(course)}
          ${canManageCourses() ? `<a class="pill outline" href="#/edit/${course.id}">Edit Course</a>` : ""}</div>
      </div>
    </section>
    <section class="course-details">
      <div class="about"><h2>About the Course</h2><p class="course-copy">${escapeHtml(course.intro)}</p>
        ${course.outcomes.length ? `<h3>What You’ll Learn</h3><ul>${course.outcomes.map((topic) => `<li>${escapeHtml(topic)}</li>`).join("")}</ul>` : ""}</div>
      <div class="program"><h3>Course Curriculum</h3>${course.modules
        .map((module, index) => {
          const unit = lessons.filter((lesson) => lesson.module === module.id);
          return `<details><summary>Module ${index + 1}. ${escapeHtml(module.title)}</summary>
          ${unit.map((lesson) => `<a href="${lessonHref(course, lesson)}">Lesson ${lessons.indexOf(lesson) + 1}. ${escapeHtml(lesson.title)}</a>`).join("") || "<p>No lessons yet.</p>"}</details>`;
        })
        .join("")}
      ${course.questions.length && next ? `<p><a href="#/quiz/${course.id}/${next.id}">Final Quiz →</a></p>` : ""}
      </div>
    </section>
  </main></div>`;
}

function lessonVideo(course, lesson) {
  const player = videoSource(lesson.video);
  const poster = course.id === "makeup" ? art("lesson") : cover(course);
  if (!player)
    return `<div class="video"><img src="${poster}" alt=""><p class="video-notice">This lesson has no video yet.</p></div>`;
  if (player.type === "file") {
    return `<div class="video"><video controls playsinline preload="metadata" poster="${poster}" src="${escapeHtml(player.src)}"></video>
      <p class="video-source"><a href="${escapeHtml(player.link)}" target="_blank" rel="noopener noreferrer">Open Video ↗</a></p></div>`;
  }
  const title =
    Object.values(tutorials).find(
      ([id]) => tutorialLink(id) === player.link,
    )?.[1] ?? "Supplementary tutorial";
  return `<div class="video">
    <div class="video-frame"><button class="video-start" type="button" data-action="load-video" data-src="${escapeHtml(player.src)}" data-title="${escapeHtml(title)}" aria-label="Play video: ${escapeHtml(title)}">
      <img src="${poster}" alt=""><span class="play-badge">▶</span></button></div>
    <div class="video-source"><span>${escapeHtml(title)}</span><a href="${escapeHtml(player.link)}" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a></div>
    </div>`;
}

function renderLesson(course, lesson) {
  const lessons = courseLessons(course);
  const index = lessons.indexOf(lesson);
  const quizLink = `#/quiz/${course.id}/${lesson.id}`;
  const key = `${course.id}-${lesson.id}`;
  const done = completed.has(key);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  app.innerHTML = `<div class="inner"><main class="lesson-layout">
    <aside class="lesson-side"><h3>Course Curriculum</h3>
      ${course.modules
        .map((module, moduleIndex) => {
          const unit = lessons.filter((item) => item.module === module.id);
          return `<details ${module.id === lesson.module ? "open" : ""}><summary>Module ${moduleIndex + 1}. ${escapeHtml(module.title)}</summary>
          ${unit
            .map((item) => {
              const itemKey = `${course.id}-${item.id}`;
              return `<a class="lesson-link ${item === lesson ? "selected" : ""}" href="${lessonHref(course, item)}" ${item === lesson ? 'aria-current="page"' : ""}>
              <span class="lesson-dot" data-progress="${itemKey}">${completed.has(itemKey) ? "✓" : ""}</span>Lesson ${lessons.indexOf(item) + 1}. ${escapeHtml(item.title)}</a>`;
            })
            .join("")}</details>`;
        })
        .join("")}
      ${course.questions.length ? `<a class="lesson-link" href="${quizLink}"><span class="lesson-dot"></span>Final Quiz</a>` : ""}
      <a class="side-back" href="#/course/${course.id}">← Course Overview</a>
    </aside>
    <section class="lesson-content">
      ${lessonVideo(course, lesson)}
      <h1>${escapeHtml(lesson.title)}</h1><p class="course-copy">${escapeHtml(lesson.description)}</p>
      <button class="complete" data-action="complete" data-value="${key}" aria-pressed="${done}">${done ? "✓ Lesson Completed" : "Mark as Complete"}</button>
      <div class="lesson-next">
        <a class="pill outline" href="${previous ? lessonHref(course, previous) : "#/course/" + course.id}">← Back</a>
        <a class="pill dark" href="${next ? lessonHref(course, next) : course.questions.length ? quizLink : "#/course/" + course.id}">${next ? "Next →" : course.questions.length ? "Take the Quiz →" : "Course Overview →"}</a>
      </div>
    </section>
  </main></div>`;
}

function renderQuiz(course, lesson) {
  const questions = course.questions;
  const question = questions[quiz.index];
  app.innerHTML = `<div class="inner"><main class="quiz" lang="ru">
    <div class="quiz-top">
      <a class="back" href="${lessonHref(course, lesson)}">← К уроку</a>
      ${questions.length ? '<button class="pill outline mila-inline" type="button" data-mila-quiz>Подсказка от Милы</button>' : ""}
    </div>
    <h1>Тестирование</h1><p class="subtitle">Ответьте на вопросы, чтобы закрепить материал</p>
    ${
      question
        ? `<div class="quiz-progress">Вопрос ${quiz.index + 1} из ${questions.length}<div class="progress" aria-hidden="true"><div style="width:${((quiz.index + 1) / questions.length) * 100}%"></div></div></div>
      <form id="quiz-form" data-course="${course.id}"><h3>${escapeHtml(question.prompt)}</h3><div class="options">${question.options.map((option, index) => `<label><input type="radio" name="option" value="${index}" required> ${escapeHtml(option)}</label>`).join("")}</div>
      <p class="feedback" role="status" hidden></p><button class="answer dark">Ответить →</button></form>`
        : questions.length
          ? `<h3>Тест завершён</h3><p class="subtitle">Правильных ответов: ${quiz.score} из ${questions.length}</p><button data-action="restart" class="answer dark">Пройти ещё раз →</button>`
          : "<h3>Для этого курса пока нет вопросов.</h3>"
    }
  </main></div>`;
}

const profileNav = [
  ["", "person", "My Profile"],
  ["courses", "play", "My Courses"],
  ["students", "users", "My Students"],
  ["analytics", "chart", "Analytics"],
  ["messages", "mail", "Messages"],
  ["settings", "settings", "Settings"],
];
const profileImages = {
  makeup: "brushes",
  advanced: "cream",
  nails: "nails-new",
};

function profileCourses(showAll) {
  const available = showAll
    ? library
    : library.filter((course) => course.status !== "archived").slice(0, 3);
  const cards = available.map((course) => {
    const name = escapeHtml(course.name);
    const photo = course.revision
      ? cover(course)
      : profileImages[course.id]
        ? art(profileImages[course.id])
        : cover(course);
    const url =
      course.status === "archived"
        ? "#/edit/" + course.id
        : "#/course/" + course.id;
    return `<article class="profile-card">
      <a class="profile-card-photo" href="${url}" aria-label="${name}"><img src="${photo}" alt=""></a>
      <a class="card-menu" href="#/edit/${course.id}" aria-label="Edit ${name}">${icon("edit")}</a>
      <div class="profile-card-info"><a href="${url}"><h3>${name}</h3></a>
        <div class="profile-meta"><span>${icon("play")} ${course.lessons.length} lessons</span><span class="course-state">${course.status}</span></div>
        ${showAll ? `<a class="pill outline edit-course-link" href="#/edit/${course.id}">Edit Course</a>` : ""}
      </div></article>`;
  });
  const saved = publishedCourses().filter((course) => favorites.has(course.id));
  return `<section class="profile-courses">
    <div class="section-head"><h2>My Courses</h2>${showAll ? "" : '<a href="#/profile/courses">See all →</a>'}</div>
    <div class="profile-grid">${cards.join("") || "<p>No courses yet.</p>"}</div>
    ${
      showAll && saved.length
        ? `<h2 class="saved-title">Saved Courses</h2><ul class="profile-saved">${saved
            .map(
              (course) =>
                `<li><a href="#/course/${course.id}">${escapeHtml(course.name)} →</a></li>`,
            )
            .join("")}</ul>`
        : ""
    }
  </section>`;
}

function activity(showAll = false) {
  const rows = showAll ? localActivity : localActivity.slice(0, 3);
  const time = (date) =>
    typeof date === "number"
      ? new Intl.DateTimeFormat("en", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(date)
      : date;
  return `<section class="activity"><div class="section-head"><h2>Recent Activity</h2>${showAll ? "" : '<a href="#/profile/activity">See all →</a>'}</div>
    ${
      rows.length
        ? `<ol>${rows
            .map(
              ([symbol, label, date]) =>
                `<li><span class="activity-icon">${icon(symbol)}</span><div>${escapeHtml(label)}<small>${escapeHtml(time(date))}</small></div></li>`,
            )
            .join("")}</ol>`
        : "<p>Your course and lesson activity will appear here.</p>"
    }
  </section>`;
}

const dayInMs = 86400000;
let viewTimes = read("view-times", []);
let lastViewedCourse = "";

function chartData(days) {
  const now = Date.now();
  const recent = viewTimes.filter((date) => date >= now - days * dayInMs);
  const buckets = Array(7).fill(0);
  recent.forEach((date) => {
    const index = Math.min(
      6,
      Math.max(0, Math.floor(((date - now) / (days * dayInMs) + 1) * 7)),
    );
    buckets[index]++;
  });
  const peak = Math.max(1, ...buckets);
  const y = buckets.map((value) => 144 - Math.round((value / peak) * 110));
  return {
    count: recent.length,
    line: y.map((point, i) => `${i ? "L" : "M"}${i * 50} ${point}`).join(" "),
    end: y[6],
  };
}

function updateChart(days) {
  const data = chartData(days);
  document.querySelector("#chart-line").setAttribute("d", data.line);
  document
    .querySelector("#chart-area")
    .setAttribute("d", data.line + " L300 160H0Z");
  document.querySelector("#chart-point").setAttribute("cy", data.end);
  document.querySelector("#chart-caption").textContent =
    data.count +
    " course " +
    (data.count === 1 ? "view" : "views") +
    " in this browser";
}

function statistics() {
  const data = chartData(30);
  return `<section class="statistics">
    <div class="section-head"><h2>Statistics</h2><label><select id="chart-period" aria-label="Statistics period">
      <option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option>
    </select></label></div>
    <svg class="profile-chart" viewBox="0 0 306 160" role="img" aria-labelledby="chart-caption">
      <defs><linearGradient id="chart-shade" x2="0%" y2="100%"><stop stop-color="#755e48" stop-opacity=".35"/><stop offset="1" stop-color="#755e48" stop-opacity="0"/></linearGradient></defs>
      <path class="chart-grid" d="M40 0v160m45-160v160m45-160v160m45-160v160m45-160v160m45-160v160"/>
      <path id="chart-area" d="${data.line} L300 160H0Z" fill="url(#chart-shade)"/>
      <path id="chart-line" d="${data.line}" fill="none" stroke="currentColor" stroke-width="1.75"/>
      <circle id="chart-point" cx="300" cy="${data.end}" r="4" fill="currentColor"/>
    </svg>
    <p id="chart-caption">${data.count} course ${data.count === 1 ? "view" : "views"}</p>
  </section>`;
}

function renderProfile(page = "") {
  const name = escapeHtml(profileName || "Instructor");
  const profileSections = {
    courses: () => profileCourses(true),
    activity: () => activity(true),
    analytics: () => statistics(),
    students: () =>
      '<section class="profile-section"><h2>My Students</h2><p>Student records will appear here when your academy is connected.</p></section>',
    messages: () =>
      '<section class="profile-section"><h2>Messages</h2><p>No messages yet.</p></section>',
    settings: () =>
      `<section class="profile-section"><h2>Settings</h2><p>Display name: ${name}</p>
        ${account.user ? `<p>Username: ${escapeHtml(account.user.username)}</p>` : ""}
        <div class="account-actions"><button class="pill dark" data-action="edit-profile">Edit Profile</button>
        ${account.user ? '<button class="pill outline" data-account="change-password">Change Password</button>' : ""}</div></section>`,
  };
  const renderSection = Object.hasOwn(profileSections, page)
    ? profileSections[page]
    : null;
  app.innerHTML = `<div class="profile-page">
    ${header("profile")}
    <main class="profile-layout">
      <aside class="profile-sidebar">
        <div class="profile-person"><div class="profile-avatar"><img src="${art("profile-portrait")}" alt=""><button class="circle" data-action="edit-profile" aria-label="Edit profile">${icon("edit")}</button></div>
          <h2>${name}</h2><p>${canManageCourses() ? "Instructor" : "Student"}</p></div>
        <nav aria-label="Profile navigation">${profileNav.map(([path, symbol, title]) => `<a href="#/profile${path ? "/" + path : ""}" ${page === path ? 'aria-current="page"' : ""}>${icon(symbol)}${title}</a>`).join("")}</nav>
        ${account.user ? `<button class="log-out" data-action="logout">${icon("exit")}Sign Out</button>` : ""}
        <a class="profile-promo" href="#/courses"><span>Grow your<br>academy with<br>Beauty Academy</span><span class="circle" aria-hidden="true">→</span></a>
      </aside>
      <div class="profile-content">
        <section class="profile-banner"><h1>My Profile</h1><p>Manage your courses, track your progress<br class="desktop"> and grow your academy.</p></section>
        <section class="profile-totals" aria-label="Academy statistics">
          <div><span>Published Courses</span><strong>${publishedCourses().length}</strong></div><div><span>Lessons Completed</span><strong>${library.reduce((sum, course) => sum + progressFor(course), 0)}</strong></div><div><span>Course Views</span><strong>${chartData(90).count}</strong></div>
          ${canManageCourses() ? '<a class="pill dark" href="#/edit/new">Create Course <span aria-hidden="true">＋</span></a>' : ""}
        </section>
        ${renderSection ? renderSection() : `${profileCourses(false)}<div class="profile-bottom">${activity()}${statistics()}</div>`}
      </div>
    </main>
  </div>`;
}

function route() {
  const [path, queryString] = location.hash.slice(1).split("?");
  const section = new URLSearchParams(queryString).get("section");
  const [, view, id, place] = (path || "/").split("/");
  if (
    ["profile", "edit", "lesson", "quiz"].includes(view) &&
    !account.user &&
    !account.local
  ) {
    visitAuth(location.hash, view === "edit" && account.hasAccount ? "login" : "");
    return;
  }
  const course = courseById(id);
  const lesson =
    course &&
    (course.lessons.find((item) => item.id === place) ??
      courseLessons(course)[0]);
  document.documentElement.lang = view === "quiz" ? "ru" : "en";
  document.body.dataset.view = view || "home";
  if (view !== "quiz" || quiz.path !== path)
    quiz = { path, index: 0, score: 0, answered: false };
  if (view === "auth") {
    if (account.user && !recoverCode && authMode !== "password") {
      afterAuth();
      return;
    }
    const mode = new URLSearchParams(queryString).get("mode");
    renderAuth(mode === "signup" || mode === "login" ? mode : "");
  } else if (view === "courses") renderCatalog(id);
  else if (view === "edit") {
    if (canManageCourses()) renderEditor(id);
    else renderEditorAccess();
  }
  else if (
    ["course", "lesson", "quiz"].includes(view) &&
    (!course || course.status === "archived")
  )
    renderMissing("Course Not Found");
  else if (view === "course") {
    if (
      lastViewedCourse !== path &&
      course.status === "published" &&
      account.user
    ) {
      sendLearning("view").catch(() => {});
    } else if (
      lastViewedCourse !== path &&
      course.status === "published" &&
      account.local
    ) {
      const now = Date.now();
      viewTimes = [
        now,
        ...viewTimes.filter((date) => date >= now - 90 * dayInMs),
      ].slice(0, 5000);
      save("view-times", viewTimes);
    }
    renderCourse(course);
  } else if (view === "lesson")
    lesson ? renderLesson(course, lesson) : renderMissing("Lesson Not Found");
  else if (view === "quiz")
    lesson ? renderQuiz(course, lesson) : renderMissing("Lesson Not Found");
  else if (view === "profile") renderProfile(id);
  else renderHome();
  lastViewedCourse = view === "course" ? path : "";
  if (section)
    requestAnimationFrame(() =>
      document.getElementById(section)?.scrollIntoView(),
    );
  else window.scrollTo({ top: 0, behavior: "instant" });
}

function showMessage(title, message) {
  messageDialog.querySelector("h2").textContent = title;
  messageDialog.querySelector("p").textContent = message;
  messageDialog.showModal();
}

function searchCourses() {
  const value = searchDialog.querySelector("input").value.trim().toLowerCase();
  const matches = publishedCourses().filter(
    (course) =>
      course.name.toLowerCase().includes(value) ||
      categories
        .find(([id]) => id === course.category)[1]
        .toLowerCase()
        .includes(value),
  );
  searchDialog.querySelector("#results").innerHTML =
    matches
      .map(
        (course) =>
          `<a href="#/course/${course.id}">${escapeHtml(course.name)} →</a>`,
      )
      .join("") || "<p>No courses found.</p>";
}

function recordActivity(symbol, text) {
  if (!account.local) {
    if (symbol === "upload") sendLearning("course-saved").catch(() => {});
    return;
  }
  localActivity = [[symbol, text, Date.now()], ...localActivity].slice(0, 30);
  save("activity", localActivity);
}

document.addEventListener("click", async (event) => {
  if (event.target.closest("#results a")) searchDialog.close();
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, value } = button.dataset;
  switch (action) {
    case "browse":
      if (document.body.dataset.view === "courses") {
        event.preventDefault();
        catalogQuery = "";
        if (location.hash === "#/courses") route();
        else location.hash = "#/courses";
      }
      break;
    case "search":
      searchCourses();
      searchDialog.showModal();
      break;
    case "edit-profile":
      profileDialog.querySelector("h2").textContent = "Edit Profile";
      profileDialog.querySelector("input").value = profileName;
      profileDialog.querySelector("[role=status]").textContent = "";
      profileDialog.showModal();
      break;
    case "notifications":
      showMessage("Notifications", "You’re all caught up.");
      break;
    case "logout":
      button.disabled = true;
      try {
        await signOut();
      } catch (error) {
        showMessage("Could Not Sign Out", error.message);
      } finally {
        button.disabled = false;
      }
      break;
    case "favorite": {
      if (!account.user && !account.local) {
        visitAuth(location.hash || "#/courses");
        break;
      }
      const active = !favorites.has(value);
      if (account.local) {
        if (active) favorites.add(value);
        else favorites.delete(value);
        save("favorites", [...favorites]);
      } else {
        button.disabled = true;
        try {
          await sendLearning("favorite", { key: value, enabled: active });
        } catch (error) {
          showMessage("Could Not Save", error.message);
          break;
        } finally {
          button.disabled = false;
        }
      }
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active);
      break;
    }
    case "reviews":
      reviewOffset =
        (reviews.length + reviewOffset + Number(value)) % reviews.length;
      document.querySelector(".review-grid").innerHTML = reviewCards();
      break;
    case "complete": {
      const done = !completed.has(value);
      if (account.local) {
        if (done) {
          completed.add(value);
          recordActivity("check", "You completed a lesson");
        } else completed.delete(value);
        save("lessons", [...completed]);
      } else {
        button.disabled = true;
        try {
          await sendLearning("complete", { key: value, enabled: done });
        } catch (error) {
          showMessage("Could Not Save", error.message);
          break;
        } finally {
          button.disabled = false;
        }
      }
      button.setAttribute("aria-pressed", done);
      button.textContent = done ? "✓ Lesson Completed" : "Mark as Complete";
      const progress = document.querySelector(`[data-progress="${value}"]`);
      if (progress) progress.textContent = done ? "✓" : "";
      break;
    }
    case "load-video": {
      const frame = document.createElement("iframe");
      frame.title = button.dataset.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = button.dataset.src + "&autoplay=1";
      button.replaceWith(frame);
      break;
    }
    case "restart":
      quiz = { path: quiz.path, index: 0, score: 0, answered: false };
      route();
      break;
  }
});

document.addEventListener("input", ({ target }) => {
  if (target.id === "query") searchCourses();
  if (target.id === "catalog-query") {
    catalogQuery = target.value;
    catalogCards();
  }
});

document.addEventListener("change", ({ target }) => {
  if (target.id === "catalog-sort") {
    catalogOrder = target.value;
    catalogCards();
  }
  if (target.id === "chart-period") updateChart(Number(target.value));
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id === "login-form") {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) return;
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (account.local) {
        profileName = name;
        save("profile", profileName);
      } else {
        const result = await api("/api/profile", { displayName: name });
        account.user = result.user;
        profileName = result.user.displayName;
      }
    } catch (error) {
      profileDialog.querySelector("[role=status]").textContent = error.message;
      return;
    } finally {
      button.disabled = false;
    }
    profileDialog.close();
    if (document.body.dataset.view === "profile") route();
    else location.hash = "#/profile";
  }
  if (form.id !== "quiz-form") return;
  event.preventDefault();
  if (quiz.answered) {
    quiz.answered = false;
    quiz.index++;
    route();
    return;
  }
  const option = Number(new FormData(form).get("option"));
  const questions = courseById(form.dataset.course).questions;
  const { options: answers, correct } = questions[quiz.index];
  const right = option === correct;
  if (right) quiz.score++;
  quiz.answered = true;
  const feedback = form.querySelector(".feedback");
  feedback.hidden = false;
  feedback.textContent = right
    ? "Верно!"
    : "Правильный ответ — " + answers[correct] + ".";
  form.querySelectorAll("input").forEach((input) => {
    input.disabled = true;
  });
  form.querySelector("button").textContent =
    quiz.index === questions.length - 1
      ? "Показать результат →"
      : "Следующий вопрос →";
  if (quiz.index === questions.length - 1 && account.user) {
    sendLearning("quiz", {
      key: form.dataset.course,
      score: quiz.score,
      total: questions.length,
    }).catch(() => {
      if (feedback.isConnected)
        feedback.textContent += " Результат не удалось сохранить.";
    });
  }
});

readSiteSession()
  .then(loadCourseLibrary)
  .then(() => {
    window.addEventListener("hashchange", route);
    route();
  });
