import { makeTableScrollable } from "./table-accessibility.js";
document.querySelectorAll(".table-wrap").forEach((container, index) =>
  makeTableScrollable(container, "Таблица каталога " + (index + 1)));
const sections = [
  ["index.html", "Главная"],
  ["models.html", "Облачные LLM"],
  ["agents.html", "AI-агенты"],
  ["local-models.html", "Локальные LLM"],
  ["comparison.html", "Сравнение"],
  ["ratings.html", "Рейтинги"],
  ["calculator.html", "Калькулятор"],
  ["news.html", "Новости"],
  ["assistant.html", "AI-помощник"],
];
const nav = document.createElement("nav");
nav.className = "site-navigation";
nav.setAttribute("aria-label", "Разделы сайта");
for (const [url, label] of sections) {
  const link = document.createElement("a");
  link.href = url;
  link.textContent = label;
  if (
    location.pathname.endsWith("/" + url) ||
    (url === "index.html" && location.pathname.endsWith("/"))
  )
    link.setAttribute("aria-current", "page");
  nav.append(link);
}
document.querySelector(".topbar").after(nav);
let theme = "light";
try {
  theme = localStorage.getItem("ai-atlas-theme") || "light";
} catch {}
let themeButton = document.querySelector("#theme-toggle");
if (!themeButton) {
  themeButton = document.createElement("button");
  themeButton.type = "button";
  document.querySelector(".topbar").append(themeButton);
}
function applyTheme(value) {
  const dark = value === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const label = dark ? "Светлая тема" : "Тёмная тема";
  const icon = themeButton.querySelector(".theme-icon");
  const text = themeButton.querySelector(".theme-label");
  if (icon) icon.textContent = dark ? "☀" : "☾";
  if (text) text.textContent = label;
  else themeButton.textContent = label;
  themeButton.setAttribute("aria-label", label);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0b1220" : "#f2f5f8";
}
applyTheme(theme);
themeButton.addEventListener("click", () => {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("ai-atlas-theme", next);
  } catch {}
  applyTheme(next);
});
window.addEventListener("storage", (event) => {
  if (event.key === "ai-atlas-theme" || event.key === null)
    applyTheme(event.newValue);
});
import('./freshness.js').catch(() => {
  const footer=document.createElement('p');footer.className='data-freshness';footer.textContent='Сведения об актуальности недоступны.';document.querySelector('main').append(footer);
});
