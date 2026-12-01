const mila = (() => {
  const examples = {
    course: [
      "помоги выбрать курс",
      "с какого курса начать обучение новичку",
      "посоветуй уроки",
      "хочу научиться с нуля",
      "порекомендуй короткий курс",
      "что изучить начинающему",
      "какие есть курсы и программа",
      "какой курс по уходу за кожей",
      "find a course for me",
      "what should I study as a beginner",
      "recommend a short course",
      "help me choose skincare classes",
      "show me makeup courses",
      "which course is best for a beginner",
    ],
    quiz: [
      "подсказка для квиза",
      "как отвечать на тест вопрос",
      "помоги понять этот вопрос",
      "объясни почему мой ответ неправильный",
      "где тестирование",
      "квиз по маникюру",
      "give me a quiz hint",
      "help me understand this question",
      "where is the final quiz",
      "what should I review after the test",
      "why was my answer wrong",
    ],
    skincare: [
      "как ухаживать за кожей лица",
      "базовый уход умывание крем спф",
      "как наносить увлажняющий крем и солнцезащиту",
      "вечерний уход за кожей",
      "basic skincare routine",
      "how do I wash my face",
      "when to apply moisturizer and sunscreen",
      "gentle face cleanser",
      "how should I introduce a skincare product",
    ],
    makeup: [
      "как сделать макияж",
      "как подобрать тон и нанести тональный крем",
      "какие кисти нужны для макияжа",
      "как растушевать тени и румяна",
      "дневной макияж для начинающих",
      "how to apply foundation",
      "blending eyeshadow and blush",
      "how to clean makeup brushes",
      "easy makeup look",
      "which brush should I use",
    ],
    nails: [
      "как ухаживать за ногтями маникюр",
      "как подпилить ногти и нанести лак",
      "база и топ для ногтей",
      "beginner manicure",
      "how to file my nails",
      "how to apply nail polish and base coat",
    ],
    hair: [
      "как уложить волосы",
      "как высушить феном и сделать пучок",
      "простая укладка волос коса",
      "как сделать локоны",
      "how to style hair",
      "simple braid and low bun",
      "how to blow dry my hair",
      "what heat protection for hair styling",
    ],
    cosmetics: [
      "что изучают в косметологии",
      "как читать этикетку косметики",
      "состав косметики",
      "what is cosmetology",
      "how to read cosmetic labels",
      "ingredients on beauty products",
    ],
    greeting: [
      "привет",
      "здравствуй мила",
      "добрый день",
      "что ты умеешь",
      "hi there",
      "hello Mila",
      "good morning",
      "what can you do",
    ],
  };

  const forms = {
    skincare:
      /кож|уход|умыва|крем|спф|spf|skin.?care|face|moisturi|sunscreen|cleanser/,
    makeup:
      /макияж|визаж|кист|тональ|тени|румян|make.?up|foundation|brush|blush|eyeshadow/,
    nails: /ногт|маникюр|лак для|пилоч|nail|manicure|polish/,
    hair: /волос|прич[её]с|уклад|локон|косич|пучок|hair|braid|blow.?dry|waves/,
    cosmetics: /косметоло|состав|этикет|cosmetol|ingredients|label/,
  };
  const topicNames = {
    skincare: ["уход за кожей", "skincare"],
    makeup: ["макияж", "makeup"],
    nails: ["маникюр", "nail care"],
    hair: ["укладка волос", "hair styling"],
    cosmetics: ["косметология", "cosmetology"],
  };
  const sources = {
    care: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-budget",
    order:
      "https://www.aad.org/public/everyday-care/skin-care-basics/care/apply-skin-care-certain-order",
  };
  const concern =
    /сып[ьи]|аллерги|от[её]к|ожог|чешется|прыщ|болит|скорая|раздражени|диагноз|лечить|acne|rash|allerg|swelling|burn|hurts|irritat|diagnos/;
  const courseWords =
    /курс|выбр|обучени|посовет|подбери|course|recommend|which class/;
  const quizWords =
    /квиз|тест|подсказ|ответ|вопрос|почему|quiz|hint|answer|question|explain/;
  const normalize = (text) =>
    text
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const localized = (ru, en, lang) => (lang === "ru" ? ru : en);

  function features(text) {
    const terms = new Map();
    const add = (key, weight) => terms.set(key, (terms.get(key) || 0) + weight);
    for (const word of normalize(text).split(" ").filter(Boolean)) {
      add("word:" + word, 2);
      const padded = "^" + word + "$";
      for (let i = 0; i < padded.length - 2; i++)
        add(padded.slice(i, i + 3), 1);
    }
    return terms;
  }

  const samples = Object.entries(examples).flatMap(([intent, texts]) =>
    texts.map((text) => ({ intent, terms: features(text) })),
  );
  const vocabulary = new Map();
  samples.forEach(({ terms }) =>
    terms.forEach((_, token) => {
      vocabulary.set(token, (vocabulary.get(token) || 0) + 1);
    }),
  );

  function vector(terms) {
    const weights = new Map();
    let length = 0;
    terms.forEach((freq, token) => {
      if (!vocabulary.has(token)) return;
      const value =
        Math.sqrt(freq) *
        (1 + Math.log((samples.length + 1) / (vocabulary.get(token) + 1)));
      weights.set(token, value);
      length += value ** 2;
    });
    return { weights, length: Math.sqrt(length) };
  }

  const model = samples.map(({ intent, terms }) => ({
    intent,
    ...vector(terms),
  }));

  function classify(text) {
    const input = vector(features(text));
    if (!input.length) return null;
    let winner = null;
    let best = 0.32;
    for (const sample of model) {
      let dot = 0;
      for (const [token, weight] of input.weights)
        dot += weight * (sample.weights.get(token) || 0);
      const similarity = dot / (input.length * sample.length);
      if (similarity > best) {
        best = similarity;
        winner = sample.intent;
      }
    }
    return winner;
  }

  function categoryFrom(text, available) {
    const normalized = normalize(text);
    const exact = available.find(({ name }) =>
      normalized.includes(normalize(name)),
    );
    return (
      exact?.category ??
      Object.keys(forms).find((key) => forms[key].test(normalized)) ??
      ""
    );
  }

  function rankCourses(message, category, available) {
    const normalized = normalize(message);
    const limit = normalized.match(
      /(?:до|менее|не более|under|up to|max)\s*(\d+)\s*(?:недел|нед |week)/,
    );
    const novice =
      /нович|нул|начина|легк|прост|beginner|scratch|basic|first/.test(
        normalized,
      );
    let matches = available.filter(
      (course) => !category || course.category === category,
    );
    if (limit)
      matches = matches.filter((course) => course.weeks <= Number(limit[1]));
    return matches.sort((a, b) => {
      const score = (course) =>
        (normalized.includes(normalize(course.name)) ? 20 : 0) +
        (novice && /basic|scratch|routine/i.test(course.name) ? 3 : 0) -
        (/корот|быстр|short|quick|weeks|недел/.test(normalized)
          ? course.weeks
          : 0);
      return score(b) - score(a);
    });
  }

  function recommendation(
    message,
    category,
    available,
    lang,
    openQuiz = false,
  ) {
    const matches = rankCourses(message, category, available);
    if (!matches.length) {
      return {
        text: localized(
          "По этим условиям пока нет курсов. Попробуй выбрать другую тему или увеличить срок.",
          "There are no courses under those limits. Try another topic or a longer duration.",
          lang,
        ),
        links: [
          {
            href: "#/courses",
            title: localized("Весь каталог", "View catalog", lang),
          },
        ],
      };
    }
    const links = matches.slice(0, 3).flatMap((course) => {
      const firstLesson = course.lessons[0];
      if (openQuiz && firstLesson && course.questions.length)
        return [
          {
            href: "#/quiz/" + course.id + "/" + firstLesson.id,
            title: localized("Квиз: ", "Quiz: ", lang) + course.name,
          },
        ];
      if (openQuiz) return [];
      const duration =
        lang === "ru"
          ? course.weeks + " нед."
          : course.weeks + (course.weeks === 1 ? " week" : " weeks");
      return [
        {
          href: "#/course/" + course.id,
          title: course.name,
          note:
            duration +
            " · " +
            course.lessons.length +
            localized(" уроков", " lessons", lang),
        },
      ];
    });
    const title = category ? topicNames[category][lang === "ru" ? 0 : 1] : "";
    return {
      text: openQuiz
        ? links.length
          ? localized(
              "Вот квизы, которые сейчас есть в каталоге.",
              "Here are the quizzes available in the catalog.",
              lang,
            )
          : localized(
              "Для этого курса пока нет квиза. Можно начать с уроков.",
              "There is no quiz for this course yet. You can start with the lessons.",
              lang,
            )
        : localized(
            title
              ? "Вот что есть по теме «" + title + "»."
              : "Вот несколько курсов для старта. Если скажешь, что интересно, я сужу выбор.",
            title
              ? "Here are the courses for " + title + "."
              : "Here are a few courses to start with. Tell me what interests you and I can narrow the list.",
            lang,
          ),
      links: links.length
        ? links
        : [
            {
              href: "#/courses",
              title: localized("Весь каталог", "View catalog", lang),
            },
          ],
    };
  }

  function quizHelp(context, lang) {
    const { course, question, answered, lesson } = context;
    if (question && answered) {
      return {
        text: localized(
          "После ответа можно свериться с обратной связью. Здесь правильный вариант: «" +
            question.options[question.correct] +
            "».",
          "Now you can check the feedback. The correct choice here is “" +
            question.options[question.correct] +
            "”.",
          lang,
        ),
      };
    }
    if (!question) {
      return {
        text: localized(
          "Квиз завершён. Если тема осталась непонятной, вернись к уроку и найди пример, который объясняет правило.",
          "The quiz is finished. If the topic is still unclear, revisit the lesson and find an example that explains the rule.",
          lang,
        ),
        links: lesson
          ? [
              {
                href: "#/lesson/" + course.id + "/" + lesson.id,
                title: localized("Вернуться к уроку", "Back to lesson", lang),
              },
            ]
          : [],
      };
    }
    const text = normalize(question.prompt);
    const hints = [
      [
        /перед нанесением|первый шаг|начинаетс|готов|с чего/,
        "Подумай, какой шаг готовит поверхность к следующим этапам. Отложи варианты, которые относятся к завершению.",
        "Think about which step prepares the surface. Set aside choices that happen at the end.",
      ],
      [
        /оттенок|дневном|освещении/,
        "Сравни варианты по тому, насколько они показывают цвет в реальных условиях.",
        "Compare the choices by how well they show colour in real conditions.",
      ],
      [
        /растуш|плавным/,
        "Подумай, какое действие смягчает границу двух оттенков.",
        "Think about which action softens the boundary between two shades.",
      ],
      [
        /инструмент|кист|чем/,
        "Сопоставь форму и назначение инструмента с задачей в вопросе.",
        "Match the shape and purpose of each tool to the task in the question.",
      ],
      [
        /заверша|фиксац|в конце|дневного ухода/,
        "Вспомни последовательность урока. Ищи действие для того этапа, который назван в вопросе.",
        "Recall the sequence from the lesson. Look for the action that belongs to the step named in the question.",
      ],
      [
        /нового средства|этикет|применять/,
        "Подумай, как заметить эффект одного изменения, и где обычно указаны правила применения.",
        "Think about how to notice the effect of one change and where instructions are usually listed.",
      ],
    ];
    const hint = hints.find(([pattern]) => pattern.test(text));
    return {
      text: hint
        ? localized(hint[1], hint[2], lang)
        : localized(
            "Выдели главное слово в вопросе и вспомни, какую задачу описывал урок. Сначала убери варианты, которые относятся к другой теме или этапу.",
            "Pick out the key word in the question. Recall the task the lesson described, then rule out choices from a different topic or step.",
            lang,
          ),
    };
  }

  function topicHelp(topic, lang, text) {
    if (topic === "skincare" && /порядок|последователь|сначала|до крема|order|before moistur/.test(text)) {
      return {
        text: localized("Порядок простой: мягкое очищение, затем увлажнение. Утром нанеси солнцезащиту перед макияжем.", "The order is simple: gentle cleansing, then moisturiser. In the morning, apply sunscreen before makeup.", lang),
        links: [{ href: sources.order, title: localized("Порядок ухода по AAD", "AAD guide to product order", lang) }],
      };
    }
    const tips = {
      skincare: [
        "Для базового ухода достаточно мягкого очищения, увлажнения и защиты от солнца. Утром после очищения используй увлажняющее средство и солнцезащиту широкого спектра SPF 30 или выше. Новое средство лучше добавлять по одному.",
        "A simple routine is gentle cleansing, moisturising, and sun protection. In the morning, apply moisturiser and broad-spectrum SPF 30 or higher after cleansing. Introduce new products one at a time.",
      ],
      makeup: [
        "Начни с простого образа: подготовь кожу, нанеси тон тонким слоем и растушуй его к краям. Оттенок удобнее сравнивать у линии подбородка при дневном свете. Для каждого шага используй чистую кисть или спонж.",
        "Start with a simple look: prepare your skin, apply a thin layer of foundation, and blend outwards. Compare shades along your jaw in daylight. Use a clean brush or sponge for each step.",
      ],
      nails: [
        "Начни с чистых инструментов и подпили свободный край ногтя. При обычном лаке последовательность такая: база, тонкие слои цвета, затем топ. Следуй времени высыхания на упаковке.",
        "Start with clean tools and file the free edge of each nail. For regular polish, use a base coat, thin coats of colour, then a top coat. Follow the drying time on the packaging.",
      ],
      hair: [
        "Для простой укладки раздели волосы на секции. Попробуй низкий пучок или косу, если хочешь обойтись без горячих инструментов. Если пользуешься феном или утюжком, следуй инструкциям к прибору.",
        "Divide your hair into sections for an easier style. Try a low bun or braid if you want to skip hot tools. If you use a dryer or iron, follow its instructions.",
      ],
      cosmetics: [
        "На упаковке сначала проверь назначение средства и способ применения. Например, смываемое очищающее средство и несмываемый крем используются на разных этапах ухода.",
        "Start by reading what the product is for and how to use it. A rinse-off cleanser and a leave-on moisturiser, for example, belong to different steps of a routine.",
      ],
    };
    const [ru, en] = tips[topic];
    const courseLink = {
      href: "#/courses/" + topic,
      title: localized("Курсы по теме", "Courses on this topic", lang),
    };
    return {
      text: localized(ru, en, lang),
      links:
        topic === "skincare"
          ? [
              courseLink,
              {
                href: sources.care,
                title: localized(
                  "Рекомендации AAD",
                  "AAD skincare guide",
                  lang,
                ),
              },
            ]
          : [courseLink],
    };
  }

  function respond(
    message,
    { lang = "en", available = [], context, previous = "", force = "" } = {},
  ) {
    const text = normalize(message);
    const intent = force || classify(text);
    const mentioned = categoryFrom(text, available);
    const category = mentioned || previous;
    if (concern.test(text) && !force) {
      return {
        text: localized(
          "Я могу рассказать об обычном уходе, но причину сыпи, боли или реакции по сообщению определить нельзя. Если симптомы беспокоят или усиливаются, скажи взрослому, которому доверяешь, и обратись к врачу.",
          "I can explain general skincare, but a message cannot tell me what caused a rash, pain or a reaction. If symptoms worry you or are getting worse, tell a trusted adult and contact a healthcare professional.",
          lang,
        ),
      };
    }
    if (context && (intent === "quiz" || quizWords.test(text)))
      return { ...quizHelp(context, lang), category };
    if (intent === "quiz" || /квиз|quiz|тестирован/.test(text))
      return {
        ...recommendation(text, category, available, lang, true),
        category,
      };
    if (intent === "course" || courseWords.test(text))
      return { ...recommendation(text, category, available, lang), category };
    const topic =
      mentioned || (Object.hasOwn(topicNames, intent) ? intent : "");
    if (topic) return { ...topicHelp(topic, lang, text), category: topic };
    if (context && /помоги|не понимаю|help|confused/.test(text))
      return { ...quizHelp(context, lang), category };
    return {
      text: localized(
        "Могу подобрать курс, дать подсказку к квизу или объяснить основы ухода, макияжа, маникюра и укладки. О чём хочешь спросить?",
        "I can help pick a course, give a quiz hint, or explain skincare, makeup, nails and hair basics. What would you like to know?",
        lang,
      ),
    };
  }

  return { respond, classify };
})();
