import { loadCatalog } from "./data.js";
import { apiProfile } from "./pricing.js";
import { readSelection, saveSelection } from "./storage.js";
import { displayLabel } from "./labels.js";
import { makeTableScrollable } from "./table-accessibility.js";
const host = document.querySelector("#comparison");
const unknown = "Нет проверенных данных";
const list = (value) =>
  Array.isArray(value) && value.length ? value.map(displayLabel).join(", ") : unknown;
function profile(item) {
  const value = apiProfile(item.pricing);
  return value === null
    ? "Нет сопоставимого API-тарифа"
    : value.toLocaleString("ru-RU") + " USD / млн токенов";
}
function tariff(item) {
  if (item.pricing)
    return `${item.price || unknown} · ${item.priceSub || "USD / млн токенов"}`;
  if (item.plans?.length)
    return item.plans
      .map(
        (plan) =>
          `${plan.name} — ${plan.price ?? "неизвестно"} ${plan.currency || ""}${plan.period ? " / " + plan.period : plan.type === "free" ? " (ПО бесплатно; прочие расходы отдельно)" : " (период неизвестен)"}`,
      )
      .join("; ");
  return item.price ? `${item.price} · ${item.priceSub || unknown}` : unknown;
}
function appendSource(cell, url, label) {
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return;
    const anchor = document.createElement("a");
    anchor.href = parsed.href;
    anchor.textContent = label;
    anchor.rel = "noreferrer";
    anchor.target = "_blank";
    cell.append(anchor, document.createElement("br"));
  } catch {}
}
try {
  const groups = await Promise.all(
    ["ai-agents", "llm-models", "local-models"].map(loadCatalog),
  );
  const items = groups.flat();
  const categories=new Map();
  groups.forEach((records,index)=>records.forEach(item=>categories.set(item.id,['agents','cloud','local'][index])));
  let activeCategory=null;
  function render() {
    const ids = readSelection("ai-compass-comparison").slice(0, 4);
    const allSelected = ids
      .map((id) => items.find((item) => item.id === id))
      .filter(Boolean);
    host.replaceChildren();
    if (!allSelected.length) {
      host.textContent =
        "Список пуст. Добавьте инструменты кнопкой «Сравнить» в каталоге.";
      return;
    }
    const available=[...new Set(allSelected.map(item=>categories.get(item.id)))];
    if(available.includes('cloud')&&available.includes('local'))available.push('mixed');
    if(!available.includes(activeCategory))activeCategory=available[0];
    const label=document.createElement('label');label.textContent='Категория сравнения';
    const select=document.createElement('select');
    const titles={agents:'AI-агенты',cloud:'Облачные LLM',local:'Локальные LLM',mixed:'Облачные и локальные — общие характеристики'};
    for(const category of available){const option=document.createElement('option');option.value=category;option.textContent=titles[category];select.append(option);}
    select.value=activeCategory;
    select.onchange=()=>{activeCategory=select.value;render();};label.append(select);host.append(label);
    const selected=allSelected.filter(item=>activeCategory==='mixed'?['cloud','local'].includes(categories.get(item.id)):categories.get(item.id)===activeCategory);
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    makeTableScrollable(wrap, "Сравнение выбранных инструментов");
    const table = document.createElement("table");
    const caption = document.createElement("caption");
    caption.textContent = "Характеристики выбранных инструментов";
    table.append(caption);
    const head = table.createTHead().insertRow();
    const corner = document.createElement("th");
    corner.textContent = "Характеристика";
    head.append(corner);
    for (const item of selected) {
      const heading = document.createElement("th");
      heading.scope = "col";
      heading.textContent = item.name;
      head.append(heading);
    }
    const body = table.createTBody();
    for (const [label, getValue] of [
      ["Разработчик", (item) => item.vendor || item.providerId || unknown],
      ["Тариф облачного API",item=>categories.get(item.id)==='cloud'?tariff(item):'Не применяется'],
      ["Тарифы агента",item=>categories.get(item.id)==='agents'?tariff(item):'Не применяется'],
      ["Расходы локального запуска",item=>categories.get(item.id)==='local'?'Оборудование, электричество и эксплуатация оцениваются отдельно':'Не применяется'],
      ["Профиль API 80/20", profile],
      [
        "Проверка тарифа",
        (item) =>
          item.pricing?.verifiedAt ||
          item.plansVerifiedAt ||
          "Требует проверки",
      ],
      [
        "Контекст, токенов",
        (item) => item.contextTokens?.toLocaleString("ru-RU") || unknown,
      ],
      [
        "Максимальный вывод, токенов",
        (item) => item.maxOutputTokens?.toLocaleString("ru-RU") || unknown,
      ],
      ["Входные модальности", (item) => list(item.modalities?.input)],
      ["Выходные модальности", (item) => list(item.modalities?.output)],
      ["Версия", item => item.version || unknown],
      ["Статус", item => item.status ? displayLabel(item.status) : unknown],
      ["Дата выпуска", item => item.releaseDate || unknown],
      ["Возможности", (item) => list(item.features?.length ? item.features : item.skills)],
      ["Применение", (item) => (item.use || list(item.useCases)) + (!item.verifiedAt ? " · исходное описание требует проверки" : "")],
      ["Преимущества", item => list(item.pros)],
      ["Проверка характеристик", item => item.capabilitiesVerifiedAt || "Требует проверки"],
      ["Условия контекста", item => item.contextNotes || unknown],
      ["Запуск", (item) => list(item.deployment)],
      ["Интеграции", (item) => list(item.integrations)],
      ["Автономность", item => item.autonomy || unknown],
      ["Поддерживаемые модели", item => list(item.modelIds)],
      ["Бесплатный план", item => item.freePlan == null ? unknown : item.freePlan ? "Есть" : "Нет"],
      ["Лицензия", (item) => item.license || unknown],
      ["Архитектура", item => item.architecture || unknown],
      ["Совместимое ПО", item => list(item.runtimeIds)],
      ["Условия лицензии", item => item.commercialUseConditions || unknown],
      ["Всего параметров, млрд", (item) => item.totalParameters ?? unknown],
      ["Активных параметров, млрд", (item) => item.activeParameters ?? unknown],
      [
        "Варианты весов",
        (item) =>
          item.variants
            ?.map(
              (variant) =>
                `${variant.quantization || unknown} · ${variant.format || unknown} · ${variant.fileSizeGB ?? "неизвестно"} ГБ`,
            )
            .join(", ") || unknown,
      ],
      ["Ограничения", (item) => (item.weak || list(item.cons)) + (item.weak ? " · редакционная заметка" : "")],
      ["Дата проверки записи", (item) => item.verifiedAt || "Требует проверки"],
    ]) {
      const commonFields=['Разработчик','Тариф облачного API','Расходы локального запуска','Профиль API 80/20','Проверка тарифа','Версия','Статус','Дата выпуска','Контекст, токенов','Условия контекста','Максимальный вывод, токенов','Входные модальности','Выходные модальности','Возможности','Применение','Преимущества','Ограничения','Проверка характеристик','Дата проверки записи'];
      if(activeCategory==='mixed'&&!commonFields.includes(label))continue;
      const row = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = label;
      row.append(heading);
      for (const item of selected)
        row.insertCell().textContent = getValue(item);
    }
    const sourceRow = body.insertRow();
    const sourceHeading = document.createElement("th");
    sourceHeading.scope = "row";
    sourceHeading.textContent = "Источники";
    sourceRow.append(sourceHeading);
    for (const item of selected) {
      const cell = sourceRow.insertCell();
      appendSource(cell, item.sourceUrl, "Описание");
      appendSource(
        cell,
        item.pricing?.sourceUrl || item.plansSourceUrl,
        "Тариф",
      );
      appendSource(cell, item.capabilitiesSourceUrl, "Характеристики");
      appendSource(cell, item.releaseSourceUrl, "Дата выпуска");
      appendSource(cell, item.licenseSourceUrl, "Лицензия");
      appendSource(cell, item.deploymentSourceUrl, "Размещение");
      appendSource(cell, item.statusSourceUrl, "Статус");
      if (!cell.hasChildNodes()) cell.textContent = unknown;
    }
    const row = body.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = "Выбор";
    row.append(heading);
    for (const item of selected) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `Убрать ${item.name}`;
      button.onclick = () => {
        if (
          saveSelection(
            "ai-compass-comparison",
            ids.filter((id) => id !== item.id),
          )
        )
          render();
        else
          host.append(
            document.createTextNode("Не удалось сохранить изменение."),
          );
      };
      row.insertCell().append(button);
    }
    for(const row of body.rows){
      const values=[...row.cells].slice(1).map(cell=>cell.textContent);
      if(values.length>1&&new Set(values).size>1)row.classList.add('comparison-difference');
    }
    const legend=document.createElement('p');legend.textContent='Строки с различиями выделены цветом. Расходы API, подписок и локального запуска приведены отдельно.';host.append(legend);
    wrap.append(table);
    host.append(wrap);
  }
  render();
  window.addEventListener("storage", (event) => {
    if (!event.key || event.key === "ai-compass-comparison") render();
  });
} catch {
  host.textContent = "Не удалось загрузить данные. Обновите страницу.";
}
