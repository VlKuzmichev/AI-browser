import { barChart } from "./charts.js";
import { renderPrices } from "./price-ratings.js";
import { loadCatalog } from "./data.js";
import { makeTableScrollable } from "./table-accessibility.js";
const host = document.querySelector("#content");
const news = document.body.dataset.page === "news";
function sourceLink(url) {
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return null;
    const link = document.createElement("a");
    link.href = parsed.href;
    link.textContent = "Первоисточник";
    link.rel = "noreferrer";
    return link;
  } catch {
    return null;
  }
}
try {
  let items = [];
  let benchmarksFailed = false;
  try {
    const response = await fetch(`./data/${news ? "news" : "benchmarks"}.json`);
    if (!response.ok) throw new Error("Ошибка загрузки");
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error("Некорректный формат");
    items = records.filter(record => record && typeof record === "object" && !Array.isArray(record));
  } catch (error) {
    if (news) throw error;
    benchmarksFailed = true;
  }
  host.replaceChildren();
  if (!items.length)
    host.textContent = benchmarksFailed ? "Бенчмарки не удалось загрузить. Ценовые показатели приведены отдельно." : news
      ? "Проверенные новости пока не добавлены."
      : "Проверенные результаты бенчмарков пока не добавлены. Сравнение возможно только для одинаковых тестов, версий и условий.";
  if (news) {
    items.sort((a, b) =>
      String(b.publishedAt).localeCompare(String(a.publishedAt)),
    );
    for (const item of items) {
      const article = document.createElement("article");
      const title = document.createElement("h2");
      title.textContent = item.title;
      const summary = document.createElement("p");
      summary.textContent = item.summary;
      const date = document.createElement("p");
      date.textContent =
        (item.publishedAt || "Дата публикации неизвестна") +
        " · проверено " +
        (item.verifiedAt || "дата неизвестна");
      article.append(title, summary, date);
      const link = sourceLink(item.sourceUrl);
      if (link) article.append(link);
      host.append(article);
    }
  } else {
    let models = [];
    try {
      models = await loadCatalog("llm-models");
    } catch {
      const message = document.createElement("p");
      message.textContent =
        "Каталог моделей недоступен. Ценовые показатели не загружены.";
      host.append(message);
    }
    const names = new Map(models.map((model) => [model.id, model.name]));
    const groups = new Map();
    for (const item of items) {
      if (
        !Number.isFinite(item.score) ||
        !item.testName ||
        !item.testVersion ||
        !item.conditions ||
        !item.unit
      )
        continue;
      const key = JSON.stringify([
        item.testName,
        item.testVersion,
        item.conditions,
        item.unit,
      ]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    for (const [key, results] of groups) {
      const [name, version, conditions, unit] = JSON.parse(key);
      const title = document.createElement("h2");
      title.textContent = `${name} · ${version}`;
      const note = document.createElement("p");
      note.textContent = conditions;
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      makeTableScrollable(wrap, name + " · " + version);
      const table = document.createElement("table");
      const header = table.createTHead().insertRow();
      for (const label of ["Модель", "Результат", "Проверено", "Источник"]) {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = label;
        header.append(th);
      }
      const body = table.createTBody();
      for (const result of results) {
        const row = body.insertRow();
        row.insertCell().textContent =
          names.get(result.modelId) || result.modelId;
        row.insertCell().textContent = `${result.score} ${unit}`;
        row.insertCell().textContent =
          result.verifiedAt || "Дата проверки неизвестна";
        const link = sourceLink(result.sourceUrl);
        const cell = row.insertCell();
        if (link) cell.append(link);
        else cell.textContent = "Нет источника";
      }
      wrap.append(table);
      const chart=barChart(results.map(result=>({name:names.get(result.modelId)||result.modelId,value:result.score})),{title:name+' · '+version,unit,maximum:unit==='%'?100:undefined});
      host.append(title, note, chart, wrap);
    }
    if (items.length && !groups.size) {
      const message = document.createElement("p");
      message.textContent = "Данных с полными условиями тестирования пока нет.";
      host.append(message);
    }
    renderPrices(host, models);
  }
} catch {
  host.textContent = "Не удалось загрузить данные. Обновите страницу.";
}
