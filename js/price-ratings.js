import { barChart } from "./charts.js";
import { apiProfile } from "./pricing.js";
import { makeTableScrollable } from "./table-accessibility.js";
export function renderPrices(host, models) {
  const title = document.createElement("h2");
  title.textContent = "Стоимость облачного API";
  const explanation = document.createElement("p");
  explanation.textContent =
    "Профиль P = 0.8 × цена входа + 0.2 × цена выхода, USD за 1 млн токенов. Показаны тарифы с датой проверки. Квоты, подписки, кэширование и дополнительные услуги оцениваются отдельно.";
  host.append(title, explanation);
  const entries = models
    .map((model) => ({ model, price: apiProfile(model.pricing) }))
    .filter((entry) => entry.price !== null && entry.model.pricing.verifiedAt)
    .sort((a, b) => a.price - b.price);
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.textContent = "Проверенных сопоставимых тарифов пока нет.";
    host.append(empty);
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  makeTableScrollable(wrap, "Таблица стоимости облачного API");
  const table = document.createElement("table");
  const caption = document.createElement("caption");
  caption.textContent = "Стандартные API-тарифы, профиль 80/20";
  table.append(caption);
  const row = table.createTHead().insertRow();
  for (const label of [
    "Модель",
    "Вход USD / млн",
    "Выход USD / млн",
    "Профиль USD / млн",
    "Проверено",
    "Источник",
  ]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    row.append(th);
  }
  const body = table.createTBody();
  for (const { model, price } of entries) {
    const row = body.insertRow();
    for (const value of [
      model.name,
      model.pricing.input,
      model.pricing.output,
      price,
      model.pricing.verifiedAt,
    ])
      row.insertCell().textContent =
        typeof value === "number" ? value.toLocaleString("ru-RU") : value;
    const cell = row.insertCell();
    try {
      const url = new URL(model.pricing.sourceUrl);
      if (url.protocol === "https:") {
        const link = document.createElement("a");
        link.href = url.href;
        link.textContent = "Тариф поставщика";
        link.rel = "noreferrer";
        cell.append(link);
      }
    } catch {}
  }
  host.append(barChart(entries.map(({model,price})=>({name:model.name,value:price})),{title:'Цена профиля 80/20',unit:'USD / млн токенов'}));
  wrap.append(table);
  host.append(wrap);
  const excluded = document.createElement("p");
  excluded.textContent = `Записей без проверенного сопоставимого тарифа — ${models.length - entries.length}.`;
  host.append(excluded);
}
