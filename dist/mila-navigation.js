const milaNavigation = (() => {
  const normalize = (text) => text.toLowerCase().replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const request = /^(?:(?:мила|mila|а|а ты|можешь|можно|могу я|пожалуйста|please|can you|could you) )*(?:откро\p{L}*|покаж\p{L}*|перей\p{L}*|перевед\p{L}*|отвед\p{L}*|провед\p{L}*|зайд\p{L}*|запуст\p{L}*|найд\p{L}*|перелист\p{L}*|нажми|начни|продолжи|хочу|где|open|show|take me|go to|find|click|start|resume|continue|i want|where is)(?: |$)/u;
  const recommendation = /подбери|посоветуй|порекомендуй|recommend|choose (?:a|me a)/;
  const subject = {
    makeup: /макияж|визаж|make ?up/,
    skincare: /уход|кож|skin ?care/,
    nails: /маникюр|ногт|nails?/,
    hair: /парикмахер|волос|причес|уклад|hair/,
    cosmetics: /косметолог|cosmetolog/,
  };
  const pages = [
    [/отзыв|\breviews?\b/, "reviews", "Отзывы", "Reviews"],
    [/преимуществ|плюсы академии|\bbenefits\b/, "advantages", "Преимущества", "Benefits"],
    [/контакт|связаться|\bcontacts?\b/, "contacts", "Контакты", "Contacts"],
    [/о (?:нас|платформе|школе|сайте|проекте|компании|курсах академии|академии)|\babout us\b/, "platform", "Об академии", "About us"],
  ];
  const profilePages = [
    [/мои курсы|\bmy courses\b|избранн|\bsaved courses\b/, "courses", "Мои курсы", "My courses"],
    [/активност|\bactivity\b/, "activity", "Активность", "Activity"],
    [/настройк|\bsettings\b/, "settings", "Настройки", "Settings"],
    [/сообщени|\bmessages\b/, "messages", "Сообщения", "Messages"],
  ];
  const titles = {
    skin: /базов\p{L}* уход|уход\p{L}* за кожей (?:с нуля|для начинающих)|skincare (?:basics|for beginners)/u,
    advanced: /продвинут\p{L}*|углублен\p{L}*|\badvanced\b/u,
  };
  const idPath = (course) => "#/course/" + course.id;

  function resolve(message, lang, available, hash) {
    const text = normalize(message);
    const [, , currentId, currentLesson] = hash.split("?")[0].split("/");
    const courseWord = /курс|\bcourses?\b/;
    const lessonWord = /урок|заняти|\blessons?\b/;
    const quizWord = /квиз|тест|экзамен|\bquiz\b|\btest\b/;
    const isRecommendation = recommendation.test(text) && courseWord.test(text);
    const command = text.match(request);
    if ((!command && !isRecommendation) || /(?:^| )не (?:откры|откро|показы|покаж|переход|ищи)|\b(?:don t|do not|never) (?:open|show|go|find)\b/.test(text)) return;
    const say = (ru, en) => lang === "ru" ? ru : en;
    const step = (path, title, via = []) => ({ path, title, via });
    const profile = step("#/profile", say("Мой профиль", "My profile"));
    const home = step("#/", say("Главная", "Home"));
    const catalog = step("#/courses", say("Каталог курсов", "Course catalog"));
    const courseStep = (course) => step(idPath(course), course.name, [catalog]);
    const exactCourses = available.filter((course) =>
      (" " + text + " ").includes(" " + normalize(course.name) + " "));
    const category = Object.keys(subject).find((key) => subject[key].test(text));
    const categoryLabel = categories.find(([id]) => id === category)?.[1];
    const topicCourses = available.filter((course) => course.category === category);
    const namedCourses = exactCourses.length ? exactCourses : (category ? topicCourses : available).filter((course) =>
      Object.hasOwn(titles, course.id) && titles[course.id].test(text));
    const current = available.find(({ id }) => id === currentId);
    const subjectText = (command ? text.slice(command[0].length) : text).trim();
    if (/^(?:мне )?(?:как|почему|чем|что делать|what|why|how) /.test(subjectText)) return;
    const fullLessonMatches = available.flatMap((course) => courseLessons(course)
      .filter((lesson) => normalize(lesson.title).length >= 5
        && (" " + text + " ").includes(" " + normalize(lesson.title) + " "))
      .map((lesson) => ({ course, lesson })));

    if (!courseWord.test(text) && /главн|\bhome\b/.test(text)) return { destination: home };
    if (!exactCourses.length) {
      if (/отзыв|\breviews?\b/.test(text) && /следующ|предыдущ|перелист|\b(?:next|previous|another)\b/.test(text)) {
        const previous = /предыдущ|\bprevious\b/.test(text);
        return { destination: {
          title: previous ? say("Предыдущий отзыв", "Previous review") : say("Следующий отзыв", "Next review"),
          reviewDirection: previous ? "-1" : "1", via: [home],
        } };
      }
      for (const [pattern, section, ru, en] of pages) {
        if (pattern.test(text)) return { destination: step("#/?section=" + section, say(ru, en), [home]) };
      }
      for (const [pattern, section, ru, en] of profilePages) {
        if (pattern.test(text)) return { destination: step("#/profile/" + section, say(ru, en), [profile]) };
      }
    }
    if (/профил|личн\p{L}* кабинет|\bprofile\b/u.test(text)) return { destination: profile };
    if (/^(?:мне )?(?:поиск(?: курсов)?|форму поиска|(?:course )?search)$/.test(subjectText))
      return { destination: { title: say("Поиск курсов", "Course search"), search: true, via: [catalog] } };
    if (/все курсы|каталог|список курсов|категори|раздел|\b(?:all courses|catalog|category|section)\b/.test(text)) {
      if (categoryLabel) return { destination: step("#/courses/" + category, categoryLabel, [catalog]) };
      if (/курс|каталог|\b(?:courses|catalog)\b/.test(text)) return { destination: catalog };
    }

    if (lessonWord.test(text) || quizWord.test(text) || fullLessonMatches.length === 1
      || (current && /^(?:начни|продолжи|start|resume|continue)(?: |$)/.test(text))) {
      const match = fullLessonMatches.length === 1 ? fullLessonMatches[0] : undefined;
      const course = namedCourses[0] || (topicCourses.length === 1 ? topicCourses[0] : undefined)
        || match?.course || (!category ? current : undefined);
      if (!course) return { notice: say("Уточни, в каком курсе открыть урок или тест.", "Which course should I open the lesson or quiz in?") };
      const lessons = courseLessons(course);
      const activeIndex = lessons.findIndex(({ id }) => id === currentLesson && course === current);
      const number = text.match(/(?:урок\p{L}*|lesson)\s+(\d+)|(?:^| )(\d+) ?(?:й|ый|ой)? (?:урок|lesson)/u);
      let index = number ? Number(number[1] || number[2]) - 1 : 0;
      if (!number && /втор|\bsecond\b/.test(text)) index = 1;
      if (!number && /трет|\bthird\b/.test(text)) index = 2;
      if (!number && /последн|\blast\b/.test(text)) index = lessons.length - 1;
      if (!number && /следующ|\bnext\b/.test(text)) index = activeIndex + 1;
      if (!number && /предыдущ|\bprevious\b/.test(text)) index = activeIndex - 1;
      if (!number && /продолж|\bresume\b|\bcontinue\b/.test(text)) {
        index = Math.max(0, lessons.findIndex(({ id }) => !completed.has(course.id + "-" + id)));
      }
      const isQuiz = quizWord.test(text);
      const lesson = (match?.course === course ? match.lesson : undefined)
        || (isQuiz && activeIndex >= 0 ? lessons[activeIndex] : lessons[index]);
      if (!lesson || (isQuiz && !course.questions.length)) {
        return { notice: say("В этом курсе нет такого урока или теста.", "That lesson or quiz is unavailable in this course.") };
      }
      const title = isQuiz ? say("Тестирование", "Final quiz") : lesson.title;
      const path = isQuiz ? "#/quiz/" + course.id + "/" + lesson.id : lessonHref(course, lesson);
      return { destination: step(path, title, [courseStep(course)]) };
    }

    let matches = namedCourses.length ? namedCourses : topicCourses;
    const limit = text.match(/(?:до|менее|under|up to) (\d+) (?:недел|weeks?)/);
    if (!matches.length && isRecommendation && !category) matches = available;
    if (limit) matches = matches.filter((course) => course.weeks <= Number(limit[1]));
    if (!namedCourses.length && matches.length > 1 && /с нуля|нович|начинающ|\bbasics?\b|beginner|from scratch/.test(text)) {
      const basics = matches.filter(({ name }) => /basic|scratch|routine|основ|с нуля/i.test(name));
      if (basics.length) matches = basics;
    }
    if (matches.length > 1 && /корот|быстр|\bshortest\b|\bquickest\b/.test(text)) {
      matches = [[...matches].sort((a, b) => a.weeks - b.weeks)[0]];
    }
    if (matches.length === 1) return { destination: courseStep(matches[0]) };
    if (matches.length > 1) return { choices: matches.map(courseStep), notice: say(
      "Подходит несколько курсов. Нажми на тот, который открыть.",
      "Several courses match. Choose the one you want me to open.",
    ) };
    if (/^(?:мне )?(?:курсы|courses|каталог|catalog)$/.test(subjectText)) return { destination: catalog };
    if (courseWord.test(text)) return { notice: say(
      "Такой курс не нашла. Попробуй указать название или тему.",
      "I couldn’t find that course. Try its title or topic.",
    ) };
  }

  return { resolve };
})();
