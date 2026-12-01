const COURSE_COVERS = [
  "catalog-makeup",
  "catalog-advanced",
  "catalog-nails",
  "catalog-hair",
  "catalog-cosmetics",
  "catalog-skin",
  "brushes",
  "cream",
  "satin",
  "dropper",
];
const COURSE_CATEGORIES = ["makeup", "skincare", "nails", "hair", "cosmetics"];
const SAFE_ID = /^[a-zA-Z0-9_-]{1,80}$/;

function secureUrl(value) {
  if (typeof value !== "string" || value.length > 750) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url
      : null;
  } catch {
    return null;
  }
}

function videoSource(value) {
  const url = secureUrl(value);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id;
  if (host === "youtu.be") id = parts[0];
  if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    if (["embed", "shorts", "live"].includes(parts[0])) id = parts[1];
  }
  if (typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return {
      type: "youtube",
      src: "https://www.youtube-nocookie.com/embed/" + id + "?rel=0",
      link: "https://www.youtube.com/watch?v=" + id,
    };
  }
  if (/\.(mp4|webm)$/i.test(url.pathname))
    return { type: "file", src: url.href, link: url.href };
  return null;
}

function courseError(course) {
  const text = (value, max) => typeof value === "string" && value.length <= max;
  const present = (value, max) => text(value, max) && !!value.trim();
  const id = (value) => typeof value === "string" && SAFE_ID.test(value);
  const rows = (value, max) => Array.isArray(value) && value.length <= max;
  if (
    !course ||
    !id(course.id) ||
    !["draft", "published", "archived"].includes(course.status)
  )
    return "Invalid course.";
  if (!present(course.name, 100))
    return "Enter a course title (up to 100 characters).";
  if (
    !COURSE_CATEGORIES.includes(course.category) ||
    !Number.isInteger(course.weeks) ||
    course.weeks < 1 ||
    course.weeks > 104
  )
    return "Choose a category and a duration from 1 to 104 weeks.";
  if (
    !text(course.intro, 3000) ||
    !rows(course.outcomes, 12) ||
    course.outcomes.some((outcome) => !present(outcome, 200))
  )
    return "The overview or learning outcomes are too long.";
  if (!COURSE_COVERS.includes(course.cover) && !secureUrl(course.cover))
    return "Choose a cover or enter an HTTPS image URL.";
  if (
    !rows(course.modules, 16) ||
    course.modules.some((m) => !m || !id(m.id) || !present(m.title, 100)) ||
    new Set(course.modules.map((m) => m.id)).size !== course.modules.length
  )
    return "Each module needs a title. Use at most 16 modules.";
  const moduleIds = new Set(course.modules.map((m) => m.id));
  if (
    !rows(course.lessons, 48) ||
    course.lessons.some(
      (lesson) =>
        !lesson ||
        !id(lesson.id) ||
        !moduleIds.has(lesson.module) ||
        !present(lesson.title, 130) ||
        !text(lesson.description, 6000) ||
        !text(lesson.video, 750),
    ) ||
    new Set(course.lessons.map((lesson) => lesson.id)).size !==
      course.lessons.length
  )
    return "Each lesson needs a title and a module. Use at most 48 lessons.";
  const invalidVideo = course.lessons.find(
    (lesson) => lesson.video && !videoSource(lesson.video),
  );
  if (invalidVideo)
    return (
      "Use a YouTube or direct HTTPS MP4/WebM link for “" +
      invalidVideo.title +
      "”."
    );
  if (
    !rows(course.questions, 20) ||
    course.questions.some(
      (question) =>
        !question ||
        !present(question.prompt, 500) ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        question.options.some((option) => !present(option, 300)) ||
        !Number.isInteger(question.correct) ||
        question.correct < 0 ||
        question.correct > 3,
    )
  )
    return "Each quiz question needs four answers and one correct answer.";
  if (
    course.status === "published" &&
    (!course.intro.trim() || !course.lessons.length)
  )
    return "Add a course description and at least one lesson before publishing.";
  return "";
}
