// Render a small Markdown subset with DOM nodes, never HTML from the model.
function renderMilaText(container, text, courses = []) {
  const targets = courses.filter((c) => typeof c.name === "string" && c.name.trim()
    && /^[a-zA-Z0-9_-]{1,80}$/.test(c.id))
    .map((c) => ({ name: c.name, href: "#/course/" + c.id }))
    .sort((a, b) => b.name.length - a.name.length);
  function linked(parent, value) {
    let remaining = value;
    while (remaining) {
      const lower = remaining.toLowerCase();
      let match = null;
      for (const target of targets) {
        const index = lower.indexOf(target.name.toLowerCase());
        if (index >= 0 && (!match || index < match.index)) match = { ...target, index };
      }
      if (!match) { parent.append(document.createTextNode(remaining)); break; }
      if (match.index) parent.append(document.createTextNode(remaining.slice(0, match.index)));
      const anchor = document.createElement("a");
      anchor.className = "mila-course-link";
      anchor.href = match.href;
      anchor.textContent = remaining.slice(match.index, match.index + match.name.length);
      parent.append(anchor);
      remaining = remaining.slice(match.index + match.name.length);
    }
  }
  function inline(parent, value) {
    const clean = value.replace(/\\([*`_])/g, "$1");
    for (const part of clean.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)) {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        const strong = document.createElement("strong");
        linked(strong, part.slice(2, -2));
        parent.append(strong);
      } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        const code = document.createElement("code");
        code.textContent = part.slice(1, -1);
        parent.append(code);
      } else linked(parent, part);
    }
  }
  let paragraph = null;
  let list = null;
  for (const line of String(text).replace(/\r\n?/g, "\n").split("\n")) {
    const value = line.trim();
    if (!value) { paragraph = null; list = null; continue; }
    const item = value.match(/^(?:[-*•]\s+|(\d+)[.)]\s+)(.+)$/);
    if (item) {
      paragraph = null;
      const tag = item[1] ? "ol" : "ul";
      if (!list || list.tagName.toLowerCase() !== tag) {
        list = document.createElement(tag);
        if (item[1]) list.setAttribute("start", item[1]);
        container.append(list);
      }
      const li = document.createElement("li");
      inline(li, item[2]);
      list.append(li);
    } else {
      list = null;
      if (!paragraph) { paragraph = document.createElement("p"); container.append(paragraph); }
      else paragraph.append(document.createElement("br"));
      inline(paragraph, value.replace(/^#{1,6}\s+/, ""));
    }
  }
}
