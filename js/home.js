import { apiProfile } from "./pricing.js";
const host = document.querySelector("#home-updates");
async function load(name) {
  const response = await fetch(`./data/${name}.json`);
  if (!response.ok) throw new Error("Ошибка загрузки");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Некорректный формат");
  return data.filter(record => record && typeof record === "object" && !Array.isArray(record));
}
function text(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}
const results = await Promise.allSettled([load("llm-models"), load("news")]);
host.replaceChildren();
const prices = document.createElement("section");
prices.append(text("h3", "Проверенные API-тарифы"));
if (results[0].status === "fulfilled") {
  const entries = results[0].value
    .filter(
      (model) =>
        model.pricing?.verifiedAt && apiProfile(model.pricing) !== null,
    )
    .sort((a, b) => apiProfile(a.pricing) - apiProfile(b.pricing))
    .slice(0, 3);
  if (!entries.length)
    prices.append(text("p", "Проверенных тарифов пока нет."));
  for (const model of entries) {
    const item = document.createElement("article");
    const link = document.createElement("a");
    link.href = "models.html";
    link.textContent = model.name;
    item.append(
      link,
      text(
        "p",
        `${apiProfile(model.pricing).toLocaleString("ru-RU")} USD / млн токенов по профилю 80/20 · проверено ${model.pricing.verifiedAt}`,
      ),
    );
    prices.append(item);
  }
} else
  prices.append(
    text("p", "Тарифы не удалось загрузить. Каталог доступен по ссылке выше."),
  );
const news = document.createElement("section");
news.append(text("h3", "Публикации разработчиков"));
if (results[1].status === "fulfilled") {
  const entries = results[1].value
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .slice(0, 3);
  if (!entries.length) news.append(text("p", "Публикаций пока нет."));
  for (const item of entries) {
    const article = document.createElement("article");
    const anchor = document.createElement("a");
    anchor.textContent = item.title;
    try {
      const url = new URL(item.sourceUrl);
      if (url.protocol === "https:") {
        anchor.href = url.href;
        anchor.rel = "noreferrer";
      }
    } catch {}
    article.append(anchor, text("p", item.publishedAt || "Дата неизвестна"));
    news.append(article);
  }
} else news.append(text("p", "Публикации не удалось загрузить."));
host.append(prices, news);
