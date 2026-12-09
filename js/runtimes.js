const host = document.querySelector("#runtimes");
try {
  const response = await fetch("./data/local-runtimes.json");
  if (!response.ok) throw new Error("Ошибка загрузки");
  const runtimes = await response.json();
  if (!Array.isArray(runtimes)) throw new Error("Некорректный формат");
  host.replaceChildren();
  for (const runtime of runtimes) {
    if (!runtime || typeof runtime !== "object" || typeof runtime.name !== "string") continue;
    const card = document.createElement("article");
    const heading = document.createElement("h3");
    heading.textContent = runtime.name;
    const description = document.createElement("p");
    description.textContent = runtime.description;
    const installation = document.createElement("p");
    installation.textContent = runtime.installation;
    const platforms = document.createElement("p");
    platforms.textContent =
      "Платформы — " +
      (Array.isArray(runtime.platforms) && runtime.platforms.filter(value => typeof value === "string").join(", ") || "уточните по документации") +
      ". Форматы — " +
      (Array.isArray(runtime.formats) && runtime.formats.filter(value => typeof value === "string").join(", ") || "зависят от подключённой среды");
    card.append(heading, description, installation, platforms);
    for (const command of Array.isArray(runtime.commands) ? runtime.commands.filter(value => typeof value === "string" && value.trim()) : []) {
      const pre = document.createElement("pre");
      pre.style.overflowX = "auto";
      const code = document.createElement("code");
      code.textContent = command;
      pre.append(code);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Копировать";
      const status = document.createElement("span");
      status.setAttribute("role", "status");
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(command);
          status.textContent = "Скопировано";
        } catch {
          status.textContent = "Выделите команду и скопируйте вручную.";
        }
      };
      card.append(pre, button, status);
    }
    const link = document.createElement("a");
    try {
      const url = new URL(runtime.sourceUrl);
      if (url.protocol !== "https:") throw new Error("Неподдерживаемая ссылка");
      link.href = url.href;
      link.textContent = `Документация · ${runtime.verifiedAt ? "проверена " + runtime.verifiedAt : "требует проверки"}`;
      card.append(link);
    } catch {
      const note = document.createElement("p");
      note.textContent = "Ссылка на документацию отсутствует или некорректна.";
      card.append(note);
    }
    host.append(card);
  }
  if (!host.hasChildNodes()) host.textContent = "Проверенные инструменты запуска пока не добавлены.";
} catch {
  host.textContent = "Не удалось загрузить инструменты запуска.";
}
