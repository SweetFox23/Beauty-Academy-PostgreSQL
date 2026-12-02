(() => {
  const locale = (message = "") =>
    /[а-яё]/i.test(message)
      ? "ru"
      : /[a-z]/i.test(message)
        ? "en"
        : document.documentElement.lang === "ru"
          ? "ru"
          : "en";
  const texts = {
    en: {
      open: "Ask Mila",
      close: "Close Mila",
      move: "Drag or use the arrow keys to move Mila.",
      resize: "Resize chat",
      resizeHelp: "Drag the corner or use the arrow keys. Press Enter to reset the size.",
      title: "Mila",
      subtitle: "Beauty Academy guide",
      placeholder: "Ask about courses, quizzes or beauty…",
      welcome:
        "Hi, I’m Mila. I can help you pick a course, work through a quiz question or learn a beauty basic.",
      privacy: "Messages and site materials are sent to the configured AI provider. Do not share personal data. AI can make mistakes.",
      send: "Send",
      tour: "Show me around",
      nextStop: "Next →",
      finishTour: "Done",
      stopTour: "Stop tour",
      nextReview: "Show another review",
      opening: (title) => "I’ll open " + title + ".",
      alreadyOpen: (title) => title + " is already open.",
      runningTo: (title) => "Opening " + title + "…",
      cancelRun: "Cancel navigation",
      suggestions: {
        course: "Pick a course",
        quiz: "Quiz hint",
        skincare: "Skincare basics",
      },
    },
    ru: {
      open: "Спросить Милу",
      close: "Закрыть Милу",
      move: "Перетащи Милу или перемести её клавишами со стрелками.",
      resize: "Изменить размер чата",
      resizeHelp: "Потяни за угол или используй стрелки. Нажми Enter, чтобы вернуть исходный размер.",
      title: "Мила",
      subtitle: "Помощница Beauty Academy",
      placeholder: "Спроси о курсах, квизах или уходе…",
      welcome:
        "Привет, я Мила! Помогу выбрать курс, разобраться с вопросом квиза или изучить основы ухода и макияжа.",
      privacy: "Сообщения и материалы сайта отправляются подключённому ИИ-провайдеру. Не отправляйте личные данные. ИИ может ошибаться.",
      send: "Отправить",
      tour: "Прогулка с Милой",
      nextStop: "Дальше →",
      finishTour: "Готово",
      stopTour: "Остановить прогулку",
      nextReview: "Показать следующий отзыв",
      opening: (title) => "Сейчас открою «" + title + "».",
      alreadyOpen: (title) => "«" + title + "» уже открыто.",
      runningTo: (title) => "Открываю «" + title + "»…",
      cancelRun: "Отменить переход",
      suggestions: {
        course: "Выбрать курс",
        quiz: "Подсказка к квизу",
        skincare: "Основы ухода",
      },
    },
  };
  const tourStops = {
    home: [
      [".hero-content a[href='#/courses']", "Open the catalog here to see all available courses.", "Отсюда можно открыть каталог со всеми курсами."],
      [".categories .section-head", "The categories below take you straight to courses on the topic you choose.", "Выбери категорию ниже, чтобы сразу увидеть курсы по нужной теме."],
      [".reviews .section-head", "Use the arrows to read what other students say about the academy.", "Листай отзывы учеников стрелками справа."],
    ],
    courses: [
      [".course-search", "Type a course name here to narrow down the catalog.", "Введи название курса, чтобы найти его в каталоге."],
      [".catalog-filters [aria-current]", "Use these tabs to browse courses by topic.", "Эти вкладки показывают курсы по выбранной теме."],
      [".sort", "Change the order of the results here.", "Здесь можно изменить порядок курсов в списке."],
    ],
    course: [
      [".course-actions a[href^='#/lesson/']", "This button opens the lesson you can start or continue with.", "Эта кнопка откроет урок, с которого можно начать или продолжить."],
      [".course-actions .favorite", "Tap the heart to save this course for later.", "Нажми на сердечко, чтобы сохранить курс на потом."],
    ],
    lesson: [
      [".lesson-content h1", "The lesson description is right below this heading.", "Описание урока находится прямо под заголовком."],
      [".lesson-content .complete", "Mark the lesson complete here to update your progress.", "Отметь урок пройденным здесь, чтобы обновить прогресс."],
      [".lesson-next .dark", "Use this button to move on when you’re ready.", "Нажми эту кнопку, когда будешь готов перейти дальше."],
    ],
    quiz: [
      [".quiz [data-mila-quiz]", "Ask me here if you need help understanding the quiz question.", "Нажми сюда, если нужна помощь с вопросом теста."],
    ],
    profile: [
      [".profile-courses h2", "Your courses and saved courses are listed in this section.", "В этом разделе находятся твои курсы и избранное."],
      [".activity h2", "See your recent learning activity here.", "Здесь можно посмотреть, чем ты недавно занимался."],
      [".statistics h2", "Use this section to see how your progress changes over time.", "Здесь видно, как меняется твой прогресс со временем."],
    ],
  };
  let lang = locale();
  let open = false;
  let greeted = false;
  let restoreTo;
  let busy = false;
  const history = [];
  const milaPoses = `
    <img class="mila-pose mila-pose-idle" src="assets/mila.webp" alt="" width="76" height="76" draggable="false">
    <img class="mila-pose mila-pose-listening" src="assets/mila-listening.png" alt="" width="76" height="76" draggable="false">
    <img class="mila-pose mila-pose-thinking" src="assets/mila-thinking.png" alt="" width="76" height="76" draggable="false">`;

  const root = document.createElement("div");
  root.className = "mila";
  root.innerHTML = `
    <section class="mila-panel" id="mila-panel" role="dialog" aria-labelledby="mila-title" inert>
      <header class="mila-header">
        <span class="mila-avatar" aria-hidden="true">${milaPoses}</span>
        <div><strong id="mila-title"></strong><span class="mila-subtitle"></span>
          <button type="button" class="mila-tour-start" hidden></button>
        </div>
        <button type="button" class="mila-close">×</button>
      </header>
      <div class="mila-messages" role="log" aria-live="polite" aria-relevant="additions"></div>
      <div class="mila-choices" aria-label="Suggested questions"></div>
      <form class="mila-form">
        <input name="message" type="text" required maxlength="2000" autocomplete="off">
        <button type="submit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </form>
      <small class="mila-privacy"></small>
      <button type="button" class="mila-resize"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M6 12V6h6m-6 0 12 12m-6 0h6v-6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </section>
    <button type="button" class="mila-launcher" aria-controls="mila-panel" aria-expanded="false">
      ${milaPoses}
      <span class="mila-run-sprite" aria-hidden="true"></span>
    </button>
    <div class="mila-tour-tip" role="group" aria-labelledby="mila-tour-note" hidden>
      <p id="mila-tour-note"></p>
      <div class="mila-tour-controls">
        <button type="button" class="mila-tour-action" hidden></button>
        <button type="button" class="mila-tour-next" aria-describedby="mila-tour-note"></button>
        <button type="button" class="mila-tour-stop">×</button>
      </div>
    </div>
    <div class="mila-route" hidden>
      <span role="status"></span>
      <button type="button" class="mila-tour-stop">×</button>
    </div>`;
  document.body.append(root);

  const launcher = root.querySelector(".mila-launcher");
  const panel = root.querySelector(".mila-panel");
  const close = root.querySelector(".mila-close");
  const tourStart = root.querySelector(".mila-tour-start");
  const tourTip = root.querySelector(".mila-tour-tip");
  const tourNote = root.querySelector("#mila-tour-note");
  const tourAction = root.querySelector(".mila-tour-action");
  const tourNext = root.querySelector(".mila-tour-next");
  const tourStop = root.querySelector(".mila-tour-stop");
  const routeStatus = root.querySelector(".mila-route");
  const routeCancel = routeStatus.querySelector("button");
  const navigationLinks = new WeakMap();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const resizeHandle = root.querySelector(".mila-resize");
  const messages = root.querySelector(".mila-messages");
  const suggestions = root.querySelector(".mila-choices");
  const form = root.querySelector("form");
  const input = form.elements.message;
  const launcherPosition = { right: 0, bottom: 0 };
  const arrowSteps = {
    ArrowLeft: [-24, 0],
    ArrowRight: [24, 0],
    ArrowUp: [0, -24],
    ArrowDown: [0, 24],
  };
  let drag;
  let ignoreDragClick = false;
  let panelResize;
  let tour;
  let navigation;
  let motion;

  function getTourStops() {
    return (tourStops[document.body.dataset.view] ?? [])
      .map(([selector, en, ru]) => ({ target: document.querySelector(selector), en, ru }))
      .filter(({ target }) => target?.getClientRects().length);
  }

  function localize() {
    const copy = texts[lang];
    panel.lang = lang;
    tourTip.lang = lang;
    tourStart.textContent = copy.tour;
    tourStart.hidden = !getTourStops().length;
    tourStop.setAttribute("aria-label", copy.stopTour);
    tourStop.title = copy.stopTour;
    root.querySelector("#mila-title").textContent = copy.title;
    root.querySelector(".mila-subtitle").textContent = copy.subtitle;
    root.querySelector(".mila-privacy").textContent = copy.privacy;
    launcher.setAttribute("aria-label", copy.open);
    launcher.setAttribute("aria-description", copy.move);
    launcher.title = copy.open;
    close.setAttribute("aria-label", copy.close);
    resizeHandle.setAttribute("aria-label", copy.resize);
    resizeHandle.setAttribute("aria-description", copy.resizeHelp);
    resizeHandle.title = copy.resize;
    input.placeholder = copy.placeholder;
    input.setAttribute("aria-label", copy.placeholder);
    form.querySelector("button").setAttribute("aria-label", copy.send);
    const onQuiz = document.body.dataset.view === "quiz";
    suggestions.setAttribute(
      "aria-label",
      lang === "ru" ? "Быстрые вопросы" : "Suggested questions",
    );
    suggestions.replaceChildren(
      ...(onQuiz
        ? ["quiz", "course", "skincare"]
        : ["course", "skincare", "quiz"]
      ).map((key) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.intent = key;
        button.textContent = copy.suggestions[key];
        return button;
      }),
    );
  }

  function add(role, text, links = []) {
    const row = document.createElement("article");
    row.className = "mila-message mila-message-" + role;
    if (role === "guide") renderMilaText(row, text, publishedCourses());
    else {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      row.append(paragraph);
    }
    if (links.length) {
      const options = document.createElement("div");
      options.className = "mila-links";
      for (const link of links) {
        const anchor = document.createElement("a");
        anchor.href = link.href;
        if (link.destination) navigationLinks.set(anchor, link.destination);
        const label = document.createElement("span");
        label.textContent = link.title;
        anchor.append(label);
        if (link.note) {
          const small = document.createElement("small");
          small.textContent = link.note;
          anchor.append(small);
        }
        if (link.href.startsWith("https://")) {
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
        options.append(anchor);
      }
      row.append(options);
    }
    messages.append(row);
    if (messages.children.length > 24) messages.firstElementChild.remove();
    messages.scrollTop = messages.scrollHeight;
  }

  function currentQuiz() {
    if (document.body.dataset.view !== "quiz") return undefined;
    const [, , courseId, lessonId] = location.hash
      .slice(1)
      .split("?")[0]
      .split("/");
    const course = courseById(courseId);
    if (!course) return undefined;
    return {
      course,
      lesson: course.lessons.find(({ id }) => id === lessonId),
      question: course.questions[quiz.index],
      answered: quiz.answered,
    };
  }

  async function reply(text) {
    if (busy) return;
    lang = locale(text);
    localize();
    add("visitor", text);
    const requested = milaNavigation.resolve(text, lang, publishedCourses(), location.hash);
    if (requested?.destination) {
      const { destination } = requested;
      const currentPath = location.hash || "#/";
      if (destination.path === currentPath && !currentPath.includes("?section=")) {
        add("guide", texts[lang].alreadyOpen(destination.title));
      } else {
        add("guide", texts[lang].opening(destination.title));
        startNavigation(destination);
      }
      return;
    }
    if (requested?.notice) {
      add("guide", requested.notice, requested.choices?.map((destination) =>
        ({ title: destination.title, href: destination.path, destination })));
      return;
    }
    busy = true;
    const controls = [...form.querySelectorAll("input, button"), ...suggestions.querySelectorAll("button")];
    controls.forEach((control) => { control.disabled = true; });
    messages.setAttribute("aria-busy", "true");
    add("guide", lang === "ru" ? "Мила думает…" : "Mila is thinking…");
    const pending = messages.lastElementChild;
    try {
      const quizContext = currentQuiz();
      const response = await fetch("/api/mila", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(55_000),
        body: JSON.stringify({ message: text, history,
          context: quizContext ? { courseId: quizContext.course.id, questionIndex: quiz.index } : null }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.text !== "string") throw new Error(data.error || "Мила сейчас недоступна.");
      pending.remove();
      add("guide", data.text);
      history.push({ role: "user", content: text }, { role: "assistant", content: data.text });
      if (history.length > 10) history.splice(0, history.length - 10);
    } catch (error) {
      pending.remove();
      add("guide", ["TimeoutError", "AbortError"].includes(error.name)
        ? (lang === "ru" ? "Ответ задержался. Попробуйте ещё раз." : "The response timed out. Please try again.")
        : error.message);
    } finally {
      busy = false;
      controls.forEach((control) => { control.disabled = false; });
      // Navigation may have replaced the suggestion buttons during the request.
      suggestions.querySelectorAll("button").forEach((control) => { control.disabled = false; });
      messages.removeAttribute("aria-busy");
    }
  }

  function toggle(visible, source = launcher) {
    open = visible;
    panel.inert = !open;
    launcher.setAttribute("aria-expanded", String(open));
    root.classList.toggle("mila-open", open);
    if (open) {
      stopTour();
      stopNavigation();
      restoreTo = source;
      tourStart.hidden = !getTourStops().length;
      if (!greeted) {
        lang = locale();
        localize();
        add("guide", texts[lang].welcome);
        greeted = true;
      }
      // Focus a visible control without opening the phone's keyboard immediately.
      close.focus();
      messages.scrollTop = messages.scrollHeight;
    } else {
      (restoreTo?.isConnected ? restoreTo : launcher).focus({ preventScroll: true });
    }
  }

  function moveLauncher(right, bottom) {
    const maxRight = Math.max(0, root.clientWidth - launcher.offsetWidth);
    const maxBottom = Math.max(0, root.clientHeight - launcher.offsetHeight);
    launcherPosition.right = Math.max(0, Math.min(right, maxRight));
    launcherPosition.bottom = Math.max(0, Math.min(bottom, maxBottom));
    root.style.setProperty("--mila-right", `${launcherPosition.right}px`);
    root.style.setProperty("--mila-bottom", `${launcherPosition.bottom}px`);
    root.classList.toggle("mila-panel-rightward", launcherPosition.right > maxRight / 2);
    root.classList.toggle("mila-panel-below", launcherPosition.bottom > maxBottom / 2);
  }

  function endTourStep() {
    stopMotion();
    tour.stops[tour.index].target.classList.remove("mila-tour-target");
    tourTip.hidden = true;
    root.classList.remove("mila-tour-active");
  }

  function stopTour({ restorePosition = true, focusLauncher = false } = {}) {
    if (!tour) return;
    endTourStep();
    if (restorePosition) moveLauncher(tour.origin.right, tour.origin.bottom);
    tour = undefined;
    if (focusLauncher) launcher.focus({ preventScroll: true });
  }

  function tourPosition(target, scrollBy) {
    const bounds = root.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const x = rect.left - bounds.left;
    const y = rect.top - bounds.top - scrollBy;
    const width = tourTip.offsetWidth;
    const size = launcher.offsetWidth;
    const gap = 12;
    const height = size + gap + tourTip.offsetHeight;
    const centerX = x + (rect.width - width) / 2;
    const centerY = y + (rect.height - height) / 2;
    const clamp = (value, max) => Math.max(0, Math.min(value, max));
    const candidates = [
      [x + rect.width + gap, centerY, false],
      [x - width - gap, centerY, false],
      [centerX, y + rect.height + gap, false],
      [centerX, y - height - gap, true],
    ].map(([left, top, tipAbove]) => {
      left = clamp(left, bounds.width - width);
      top = clamp(top, bounds.height - height);
      const overlapWidth = Math.max(0, Math.min(left + width, x + rect.width) - Math.max(left, x));
      const overlapHeight = Math.max(0, Math.min(top + height, y + rect.height) - Math.max(top, y));
      return { left, top, tipAbove, overlap: overlapWidth * overlapHeight };
    });
    const { left, top, tipAbove } = candidates.reduce((best, item) => item.overlap < best.overlap ? item : best);
    const launcherTop = tipAbove ? top + tourTip.offsetHeight + gap : top;
    tourTip.style.left = `${left}px`;
    tourTip.style.top = `${tipAbove ? top : top + size + gap}px`;
    return {
      right: bounds.width - left - (width + size) / 2,
      bottom: bounds.height - launcherTop - launcher.offsetHeight,
    };
  }

  function nextReviewButton() {
    return tour?.stops[tour.index].target.querySelector('[data-action="reviews"][data-value="1"]');
  }

  function stopMotion() {
    if (motion) cancelAnimationFrame(motion.frame);
    motion = undefined;
    root.classList.remove("mila-running", "mila-running-left");
  }

  function runTo(target, position, arrive, cancel) {
    const startScroll = window.scrollY;
    const viewportHeight = document.documentElement.clientHeight;
    const maxScroll = document.documentElement.scrollHeight - viewportHeight;
    const targetBox = target.getBoundingClientRect();
    const desiredScroll = targetBox.top >= 30 && targetBox.bottom <= viewportHeight - 40
      ? startScroll
      : startScroll + targetBox.top - Math.min(120, viewportHeight * 0.18);
    const endScroll = Math.max(0, Math.min(maxScroll, desiredScroll));
    const start = { ...launcherPosition };
    const destination = position(endScroll - startScroll);
    const distance = Math.hypot(destination.right - start.right, destination.bottom - start.bottom);
    const duration = Math.min(920, Math.max(470, Math.max(distance, Math.abs(endScroll - startScroll)) * 0.95));
    const startedAt = performance.now();
    root.classList.add("mila-running");
    root.classList.toggle("mila-running-left", destination.right > start.right);

    function travel(now) {
      if (!target.isConnected) {
        stopMotion();
        cancel();
        return;
      }
      const progress = reducedMotion.matches ? 1 : Math.min(1, (now - startedAt) / duration);
      const eased = progress * (2 - progress);
      window.scrollTo({ top: startScroll + (endScroll - startScroll) * eased, behavior: "instant" });
      if (progress < 1) {
        moveLauncher(
          start.right + (destination.right - start.right) * eased,
          start.bottom + (destination.bottom - start.bottom) * eased,
        );
        motion.frame = requestAnimationFrame(travel);
        return;
      }
      const { right, bottom } = position(0);
      moveLauncher(right, bottom);
      stopMotion();
      arrive();
    }
    motion = { frame: requestAnimationFrame(travel) };
  }

  function showTourStep() {
    const stop = tour.stops[tour.index];
    const { target } = stop;
    const copy = texts[tour.lang];
    root.classList.add("mila-tour-active");
    tourTip.lang = tour.lang;
    tourNote.textContent = stop[tour.lang];
    tourAction.textContent = copy.nextReview;
    tourAction.hidden = !nextReviewButton();
    tourNext.textContent = tour.index === tour.stops.length - 1 ? copy.finishTour : copy.nextStop;
    tourTip.hidden = false;
    launcher.focus({ preventScroll: true });
    runTo(target, (scroll) => tourPosition(target, scroll), () => {
      target.classList.add("mila-tour-target");
      if (document.activeElement === launcher) tourNext.focus({ preventScroll: true });
    }, () => stopTour({ focusLauncher: root.contains(document.activeElement) }));
  }

  function stopNavigation({ restorePosition = true, focusLauncher = false } = {}) {
    if (!navigation) return;
    stopMotion();
    clearTimeout(navigation.timer);
    navigation.mark?.classList.remove("mila-nav-target");
    navigation.shortcut?.remove();
    routeStatus.hidden = true;
    root.classList.remove("mila-pressing", "mila-press-left");
    if (restorePosition) moveLauncher(navigation.origin.right, navigation.origin.bottom);
    navigation = undefined;
    if (focusLauncher) launcher.focus({ preventScroll: true });
  }

  function visibleControl(control) {
    return control.getClientRects().length && getComputedStyle(control).visibility === "visible";
  }

  function routeControl(destination) {
    if (destination.search) {
      return [...app.querySelectorAll('button[data-action="search"]')].find(visibleControl);
    }
    if (destination.reviewDirection) {
      return [...app.querySelectorAll('button[data-action="reviews"]')].find(
        (button) => button.dataset.value === destination.reviewDirection && visibleControl(button),
      );
    }
    const links = [...app.querySelectorAll("a[href^='#/']")].filter(
      (link) => link.getAttribute("href") === destination.path,
    );
    const target = links.find((link) => link.matches(".hero-content .pill") && visibleControl(link))
      || links.find(visibleControl);
    if (target) return target;
    // A lesson link may be inside a collapsed module on its course page.
    const module = links[0]?.closest("details:not([open])");
    if (module && visibleControl(module)) {
      module.open = true;
      return links.find(visibleControl);
    }
  }

  function pressPosition(target, scroll) {
    const bounds = root.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const size = launcher.offsetWidth;
    const roomLeft = rect.left - bounds.left;
    const roomRight = bounds.right - rect.right;
    const leftOfTarget = roomLeft >= size - 10 || roomLeft > roomRight;
    const left = leftOfTarget ? rect.left - size + 9 : rect.right - 9;
    return {
      right: Math.max(0, Math.min(bounds.width - size, bounds.right - left - size)),
      bottom: Math.max(0, Math.min(bounds.height - size, bounds.bottom - (rect.top + rect.height / 2 - scroll) - size * 0.48)),
      faceLeft: !leftOfTarget,
    };
  }

  function runNavigation() {
    const job = navigation;
    const destination = job.remaining[0];
    if (!destination) {
      stopNavigation({ focusLauncher: root.contains(document.activeElement) });
      return;
    }
    const path = location.hash || "#/";
    if (path === destination.path && !path.includes("?section=")) {
      job.remaining.shift();
      runNavigation();
      return;
    }
    let control = routeControl(destination);
    if (!control) {
      const previous = destination.via.find((step) => step.path !== path && !job.visited.has(step.path));
      if (previous) {
        job.visited.add(previous.path);
        job.remaining.unshift(previous);
        runNavigation();
        return;
      }
      if (!destination.path) {
        stopNavigation({ focusLauncher: true });
        return;
      }
      // A local shortcut also works on pages without a navigation bar.
      control = document.createElement("a");
      control.className = "mila-run-shortcut";
      control.href = destination.path;
      control.textContent = destination.title;
      job.shortcut = control;
      root.append(control);
    }
    const target = control.querySelector(".catalog-card-info .circle") || control;
    runTo(target, (scroll) => pressPosition(target, scroll), () => {
      job.mark = target;
      target.classList.add("mila-nav-target");
      root.classList.toggle("mila-press-left", pressPosition(target, 0).faceLeft);
      root.classList.add("mila-pressing");
      function activate() {
        if (!control.isConnected) {
          stopNavigation({ focusLauncher: true });
          return;
        }
        job.remaining.shift();
        if (!job.remaining.length) {
          const repeatedSection = destination.path === location.hash;
          control.click();
          if (repeatedSection) route();
          stopNavigation({ focusLauncher: !destination.search && root.contains(document.activeElement) });
          return;
        }
        job.expected = destination.path;
        control.click();
        job.timer = setTimeout(() => stopNavigation({ focusLauncher: true }), 2000);
      }
      if (reducedMotion.matches) activate();
      else job.timer = setTimeout(activate, 260);
    }, () => stopNavigation({ focusLauncher: true }));
  }

  function startNavigation(destination) {
    stopTour();
    stopNavigation();
    if (open) toggle(false);
    navigation = { origin: { ...launcherPosition }, remaining: [destination], visited: new Set() };
    routeStatus.querySelector("[role=status]").textContent = texts[lang].runningTo(destination.title);
    routeCancel.setAttribute("aria-label", texts[lang].cancelRun);
    routeStatus.lang = lang;
    routeStatus.hidden = false;
    runNavigation();
  }

  tourStart.addEventListener("click", () => {
    const stops = getTourStops();
    if (!stops.length) return;
    tour = { stops, origin: { ...launcherPosition }, index: 0, lang };
    toggle(false);
    showTourStep();
  });
  tourNext.addEventListener("click", () => {
    if (tour.index === tour.stops.length - 1) {
      stopTour({ focusLauncher: true });
      return;
    }
    endTourStep();
    tour.index++;
    showTourStep();
  });
  tourAction.addEventListener("click", () => {
    const review = nextReviewButton();
    if (!review?.isConnected) return;
    review.click();
    if (!reducedMotion.matches) {
      launcher.querySelector(".mila-pose-idle").animate(
        [{ translate: "0 0" }, { translate: "0 -11px" }, { translate: "0 0" }],
        { duration: 380, easing: "ease-in-out" },
      );
    }
  });
  tourStop.addEventListener("click", () => stopTour({ focusLauncher: true }));
  routeCancel.addEventListener("click", () => stopNavigation({ focusLauncher: true }));
  window.addEventListener("keydown", (event) => {
    if ((!tour && !navigation) || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    const focusLauncher = root.contains(document.activeElement);
    stopTour({ focusLauncher });
    stopNavigation({ focusLauncher });
  });
  function interruptTravel() {
    const focusLauncher = root.contains(document.activeElement);
    if (motion) stopTour({ focusLauncher });
    stopNavigation({ focusLauncher });
  }
  window.addEventListener("wheel", interruptTravel, { passive: true });
  window.addEventListener("touchmove", interruptTravel, { passive: true });

  launcher.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || drag || panelResize) return;
    ignoreDragClick = false;
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ...launcherPosition,
      moved: false,
    };
    launcher.setPointerCapture(event.pointerId);
  });
  launcher.addEventListener("pointermove", (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      stopTour({ restorePosition: false });
      stopNavigation({ restorePosition: false });
      root.classList.add("mila-dragging");
    }
    moveLauncher(drag.right - dx, drag.bottom - dy);
  });
  function endDrag(event) {
    if (drag?.pointerId !== event.pointerId) return;
    ignoreDragClick = drag.moved;
    drag = undefined;
    root.classList.remove("mila-dragging");
  }
  launcher.addEventListener("pointerup", endDrag);
  launcher.addEventListener("pointercancel", endDrag);
  launcher.addEventListener("lostpointercapture", endDrag);
  window.addEventListener("resize", () => {
    if (tour) {
      const { target } = tour.stops[tour.index];
      if (motion || !target.isConnected) {
        stopTour({ focusLauncher: root.contains(document.activeElement) });
      } else {
        const { right, bottom } = tourPosition(target, 0);
        moveLauncher(right, bottom);
      }
      return;
    }
    moveLauncher(launcherPosition.right, launcherPosition.bottom);
  });

  launcher.addEventListener("keydown", (event) => {
    const step = arrowSteps[event.key];
    if (!step || panelResize || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    stopTour({ restorePosition: false });
    stopNavigation({ restorePosition: false });
    moveLauncher(launcherPosition.right - step[0], launcherPosition.bottom - step[1]);
  });
  launcher.addEventListener("click", (event) => {
    if (ignoreDragClick && event.detail > 0) {
      ignoreDragClick = false;
      return;
    }
    toggle(!open);
  });

  function panelResizeDirection() {
    return {
      horizontal: root.classList.contains("mila-panel-rightward") ? 1 : -1,
      vertical: root.classList.contains("mila-panel-below") ? 1 : -1,
    };
  }

  function resizePanel(width, height) {
    root.style.setProperty("--mila-resized-width", `${width}px`);
    root.style.setProperty("--mila-resized-height", `${height}px`);
  }

  resizeHandle.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || drag || panelResize) return;
    panelResize = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: panel.offsetWidth,
      height: panel.offsetHeight,
      ...panelResizeDirection(),
    };
    resizeHandle.setPointerCapture(event.pointerId);
  });
  resizeHandle.addEventListener("pointermove", (event) => {
    if (!open || panelResize?.pointerId !== event.pointerId) return;
    resizePanel(
      panelResize.width + (event.clientX - panelResize.x) * panelResize.horizontal,
      panelResize.height + (event.clientY - panelResize.y) * panelResize.vertical,
    );
  });
  function endPanelResize(event) {
    if (panelResize?.pointerId === event.pointerId) panelResize = undefined;
  }
  resizeHandle.addEventListener("pointerup", endPanelResize);
  resizeHandle.addEventListener("pointercancel", endPanelResize);
  resizeHandle.addEventListener("lostpointercapture", endPanelResize);
  resizeHandle.addEventListener("keydown", (event) => {
    const step = arrowSteps[event.key];
    if (!step || panelResize || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const { horizontal, vertical } = panelResizeDirection();
    resizePanel(panel.offsetWidth + step[0] * horizontal, panel.offsetHeight + step[1] * vertical);
  });
  resizeHandle.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    root.style.removeProperty("--mila-resized-width");
    root.style.removeProperty("--mila-resized-height");
  });
  close.addEventListener("click", () => toggle(false));
  root.addEventListener("keydown", (event) => {
    if (open && event.key === "Escape") {
      event.preventDefault();
      toggle(false);
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    input.value = "";
    reply(text);
  });
  suggestions.addEventListener("click", (event) => {
    const tag = event.target.closest("[data-intent]");
    if (!tag) return;
    reply(tag.textContent, tag.dataset.intent);
    if (open) input.focus({ preventScroll: true });
  });
  root.addEventListener("click", (event) => {
    const link = event.target.closest('.mila-links a[href^="#/"], a.mila-course-link');
    if (!link || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const path = link.getAttribute("href");
    const course = publishedCourses().find(({ id }) => path === "#/course/" + id);
    const destination = navigationLinks.get(link) || (course && {
      path, title: course.name,
      via: [{ path: "#/courses", title: lang === "ru" ? "Каталог курсов" : "Course catalog", via: [] }],
    });
    if (destination) {
      event.preventDefault();
      startNavigation(destination);
    } else {
      toggle(false);
    }
  });
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-mila-quiz]");
    if (!trigger) return;
    toggle(true, trigger);
    lang = "ru";
    reply(texts.ru.suggestions.quiz, "quiz");
  });
  window.addEventListener("hashchange", () => {
    stopTour({ focusLauncher: root.contains(document.activeElement) });
    const job = navigation;
    if (job && job.expected !== location.hash) {
      stopNavigation({ focusLauncher: root.contains(document.activeElement) });
    }
    setTimeout(() => {
      if (!greeted || document.body.dataset.view === "quiz") lang = locale();
      localize();
      if (job && navigation === job) {
        clearTimeout(job.timer);
        job.mark?.classList.remove("mila-nav-target");
        job.shortcut?.remove();
        job.mark = job.shortcut = undefined;
        root.classList.remove("mila-pressing", "mila-press-left");
        job.expected = undefined;
        runNavigation();
      }
    }, 0);
  });
  localize();
})();
