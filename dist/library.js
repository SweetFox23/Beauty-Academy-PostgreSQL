const courseTests = {
  makeup: quizQuestions,
  advanced: [
    [
      "Что лучше сделать перед добавлением нового средства в привычный уход?",
      [
        "Ввести несколько средств сразу",
        "Добавить одно средство и понаблюдать за реакцией",
        "Заменить им все остальные средства",
        "Нанести двойную порцию",
      ],
      1,
    ],
    [
      "Как лучше очищать кожу лица?",
      [
        "Мягкими движениями",
        "Жёсткой щёткой",
        "Только горячей водой",
        "Тереть полотенцем",
      ],
      0,
    ],
    [
      "Что обычно используют в конце дневного ухода за кожей?",
      ["Маску", "Тоник", "Солнцезащитное средство", "Очищающее масло"],
      2,
    ],
  ],
  nails: [
    [
      "С чего начинается маникюр?",
      [
        "С нанесения цвета",
        "С подготовки чистых инструментов",
        "С нанесения топа",
        "С выбора украшений",
      ],
      1,
    ],
    [
      "Чем удобно придать форму свободному краю ногтя?",
      ["Ватным диском", "Кистью", "Пилочкой", "Салфеткой"],
      2,
    ],
    [
      "Что наносят первым при обычном покрытии лаком?",
      ["Базовое покрытие", "Топ", "Масло", "Второй слой цвета"],
      0,
    ],
  ],
  hair: [
    [
      "Зачем делить волосы на секции перед укладкой?",
      [
        "Чтобы проще работать с отдельными прядями",
        "Чтобы ускорить нагрев инструмента",
        "Чтобы сделать волосы влажнее",
        "Чтобы заменить расчёску",
      ],
      0,
    ],
    [
      "Как следует подготовить волосы перед использованием горячего инструмента?",
      [
        "Обильно намочить",
        "Добавить лак прямо на инструмент",
        "Высушить и нанести термозащиту по инструкции",
        "Ничего не делать",
      ],
      2,
    ],
    [
      "Что удобно использовать для закрепления низкого пучка?",
      ["Кисть", "Резинку и шпильки", "Пилочку", "Бигуди для каждой пряди"],
      1,
    ],
  ],
  cosmetics: [
    [
      "Что помогает понять, как правильно применять косметическое средство?",
      [
        "Цвет упаковки",
        "Размер флакона",
        "Инструкция на этикетке",
        "Форма крышки",
      ],
      2,
    ],
    [
      "Для чего нужен очищающий продукт?",
      [
        "Для удаления макияжа и загрязнений",
        "Для укладки волос",
        "Для выравнивания ногтей",
        "Для фиксации румян",
      ],
      0,
    ],
    [
      "Что стоит сделать перед уходом за кожей клиента?",
      [
        "Взять первое попавшееся средство",
        "Подготовить чистые инструменты и уточнить особенности ухода",
        "Смешать все продукты",
        "Изменить порядок наугад",
      ],
      1,
    ],
  ],
  skin: [
    [
      "Какой первый шаг базового вечернего ухода?",
      ["Очищение", "Нанесение пудры", "Нанесение лака", "Укладка волос"],
      0,
    ],
    [
      "Какое средство помогает уменьшить ощущение сухости после очищения?",
      ["Тушь", "Фиксатор макияжа", "Увлажняющий крем", "Подводка"],
      2,
    ],
    [
      "Какой шаг относится к дневному уходу?",
      [
        "Тональный крем обязателен",
        "Солнцезащита",
        "Сильное трение кожи",
        "Маска каждый час",
      ],
      1,
    ],
  ],
};

const presetCourses = courses.map((course) => {
  const initialLessons = lessonsFor(course);
  const groups = course.modules ?? [
    [
      categories.find(([id]) => id === course.category)[1],
      initialLessons.map((_, index) => index),
    ],
  ];
  const modules = groups.map(([title], i) => ({ id: "m" + i, title }));
  return {
    id: course.id,
    revision: 0,
    status: "published",
    name: course.name,
    card: course.card,
    category: course.category,
    intro: course.intro,
    weeks: course.weeks,
    rating: course.rating,
    cover: "catalog-" + course.id,
    outcomes: (
      course.topics ?? [
        "Professional makeup techniques",
        "Working with colour and shape",
        "Creating daytime and evening looks",
      ]
    ).slice(0, 3),
    modules,
    lessons: initialLessons.map(([title, description], index) => {
      const tutorial = tutorials[lessonTutorials[course.id]?.[index]];
      return {
        id: String(index),
        module:
          modules[groups.findIndex(([, indices]) => indices.includes(index))]
            .id,
        title,
        description,
        video: tutorialLink(tutorial?.[0]),
      };
    }),
    questions: courseTests[course.id].map(([prompt, options, correct]) => ({
      prompt,
      options,
      correct,
    })),
  };
});

let library = [...presetCourses];
let libraryMode = "loading";
let libraryError = "";

function newEditorId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function newCourse(name = "", id = newEditorId()) {
  return {
    id,
    revision: 0,
    status: "draft",
    name,
    category: "makeup",
    weeks: 4,
    intro: "",
    cover: "brushes",
    outcomes: [],
    modules: [{ id: "m0", title: "Module 1" }],
    lessons: [],
    questions: [],
  };
}

function courseById(id) {
  return library.find((course) => course.id === id);
}

function publishedCourses() {
  return library.filter((course) => course.status === "published");
}

function courseLessons(course) {
  return course.modules.flatMap(({ id }) =>
    course.lessons.filter((lesson) => lesson.module === id),
  );
}

function mergeCourses(entries, hidden = [], authoritative = false) {
  const merged = new Map(
    authoritative ? [] : presetCourses.map((course) => [course.id, course]),
  );
  if (Array.isArray(hidden)) hidden.forEach((id) => merged.delete(id));
  for (const course of entries) {
    if (!courseError(course)) merged.set(course.id, course);
  }
  for (const [index, { title }] of (account.user || account.local
    ? read("drafts", [])
    : []
  ).entries()) {
    const id = "legacy-draft-" + index;
    if (!merged.has(id) && typeof title === "string")
      merged.set(id, newCourse(title, id));
  }
  const order = new Map(
    presetCourses.map((course, index) => [course.id, index]),
  );
  library = [...merged.values()].sort(
    (a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99),
  );
}

async function loadCourseLibrary() {
  const local = account.local;
  try {
    if (location.protocol === "file:") throw new Error("Offline file");
    const response = await fetch("/api/courses", {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error("Course storage could not be reached.");
    const { courses: stored, hidden, authoritative } = await response.json();
    if (!Array.isArray(stored))
      throw new Error("Course storage returned an invalid response.");
    libraryMode = "online";
    libraryError = "";
    mergeCourses(stored, hidden, authoritative);
  } catch (error) {
    libraryMode = local ? "local" : "offline";
    libraryError = local ? "" : error.message;
    mergeCourses(local ? read("course-library", []) : []);
  }
}

async function storeCourse(course) {
  const error = courseError(course);
  if (error) throw new Error(error);
  let saved;
  if (libraryMode === "online") {
    const result = await fetch("/api/courses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(course),
      signal: AbortSignal.timeout(10000),
    });
    const data = await result.json();
    if (!result.ok)
      throw new Error(data.error || "Could not save this course.");
    saved = data.course;
  } else if (libraryMode === "local") {
    const entries = read("course-library", []);
    const previous = entries.find(({ id }) => id === course.id);
    if ((previous?.revision ?? 0) !== course.revision)
      throw new Error(
        "This course changed in another tab. Copy your changes and reload.",
      );
    saved = { ...course, revision: course.revision + 1 };
    localStorage.setItem(
      "beauty-course-library",
      JSON.stringify([...entries.filter(({ id }) => id !== saved.id), saved]),
    );
  } else {
    throw new Error("Course storage is unavailable. Reload and try again.");
  }
  if (courseById(saved.id))
    library = library.map((entry) => (entry.id === saved.id ? saved : entry));
  else library.push(saved);
  return saved;
}
