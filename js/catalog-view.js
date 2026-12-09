import { displayLabel } from "./labels.js";
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(url, label) {
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return null;
    const anchor = element("a", label, "detail-link");
    anchor.href = parsed.href;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    return anchor;
  } catch {
    return null;
  }
}
function addCell(row) {
  const cell = document.createElement("td");
  row.append(cell);
  return cell;
}
export function catalogRows(item, index, kind, options) {
  const {
    favorites,
    comparison,
    priceBand,
    releaseLabel,
    capabilitySummary,
    agentSummary,
  } = options;
  const isModel = kind === "models";
  const id = `${kind}-${index}`;
  const row = element("tr");
  row.dataset.row = id;
  const product = element("div", null, "product");
  const icon = element("span", item.icon, "product-icon");
  const tones = ["amber", "dark", "blue", "teal", "purple", "green", "red"];
  if (tones.includes(item.tone)) icon.classList.add(item.tone);
  const name = element("div");
  name.append(
    element("div", item.name, "product-name"),
    element("div", item.vendor, "product-by"),
  );
  product.append(icon, name);
  if (!item.verifiedAt)
    name.append(element("div", "Запись проверена частично; даты отдельных полей — в подробностях", "verification-note"));
  if (item.status) name.append(element("div", displayLabel(item.status), "verification-note"));
  addCell(row).append(product);
  if (isModel)
    addCell(row).append(
      element("span", releaseLabel(item.releaseDate || item.release), "release-date"),
    );
  const price = addCell(row);
  price.append(element("div", item.price, "price"));
  if (isModel) {
    const band = priceBand(item.cost);
    price.append(element("span", band.label, `price-tier ${band.className}`));
  }
  price.append(element("div", item.priceSub, "price-sub"));
  const tariffDate = isModel ? item.pricing?.verifiedAt : item.plansVerifiedAt;
  price.append(
    element(
      "div",
      tariffDate ? "Тариф проверен " + tariffDate : "Тариф требует проверки",
      "verification-note",
    ),
  );
  const skills = element("div", null, "skills");
  for (const skill of item.skills || [])
    skills.append(element("span", skill, "skill"));
  addCell(row).append(skills);
  addCell(row).append(element("div", item.use, "use-case"));
  const country = element("span", null, "country");
  country.append(
    element("span", item.flag, "flag"),
    document.createTextNode(item.country || "Неизвестно"),
  );
  addCell(row).append(country);
  const toggle = element("button", "⌄", "detail-btn");
  toggle.type = "button";
  toggle.dataset.detail = id;
  toggle.setAttribute("aria-label", `Подробнее о ${item.name}`);
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", `detail-${id}`);
  addCell(row).append(toggle);
  const detail = element("tr", null, "detail-row");
  detail.dataset.detailRow = id;
  detail.id = `detail-${id}`;
  detail.hidden = true;
  const cell = addCell(detail);
  cell.colSpan = isModel ? 7 : 6;
  const copy = element("div", null, "detail-copy");
  copy.append(
    element("p", item.detail),
    element("p", isModel ? capabilitySummary(item) : agentSummary(item)),
  );
  const actions = element("div", null, "selection-actions");
  for (const [attribute, selected, label] of [
    ["favorite", favorites, "В избранное"],
    ["compare", comparison, "Сравнить"],
  ]) {
    const button = element(
      "button",
      selected.has(item.id)
        ? attribute === "favorite"
          ? "В избранном"
          : "Убрать из сравнения"
        : label,
    );
    button.type = "button";
    button.dataset[attribute] = item.id;
    button.setAttribute("aria-pressed", String(selected.has(item.id)));
    actions.append(button);
  }
  copy.append(actions);
  if (!item.verifiedAt)
    copy.append(element("p", "Описание и редакционные рекомендации проверены не полностью. Источники и даты ниже относятся только к указанным полям.", "verification-note"));
  if (item.statusNotes) copy.append(element("p", item.statusNotes));
  if (item.statusSourceUrl) {
    const status = element("p", "Статус проверен " + (item.statusVerifiedAt || "дата неизвестна") + " ");
    const reference = link(item.statusSourceUrl, "Источник статуса");
    if (reference) status.append(reference);
    copy.append(status);
  }
  if (!isModel) {
    const list = values => values?.length ? values.map(displayLabel).join(", ") : "Нет данных";
    for (const [label, value] of [
      ["Категории задач", list(item.category)],
      ["Поддерживаемые модели", list(item.modelIds)],
      ["Интеграции", list(item.integrations)],
      ["Преимущества", list(item.pros)],
      ["Недостатки", list(item.cons)],
    ]) copy.append(element("p", label + " — " + value));
    if (item.status) copy.append(element("p", "Статус — " + (item.status === "legacy" ? "устаревший агент" : item.status)));
    const paragraph = element("p", "Характеристики — " + (item.capabilitiesVerifiedAt ? "проверено " + item.capabilitiesVerifiedAt : "требуют проверки") + " ");
    const reference = link(item.capabilitiesSourceUrl, "Источник характеристик");
    if (reference) paragraph.append(reference);
    copy.append(paragraph);
    if (item.deploymentSourceUrl) {
      const launch = element("p", "Способ размещения — проверено " + (item.deploymentVerifiedAt || "дата неизвестна") + " ");
      const source = link(item.deploymentSourceUrl, "Источник размещения");
      if (source) launch.append(source);
      copy.append(launch);
    }
    if (item.weak) copy.append(element("p", "Ограничения — " + item.weak));
  }
  if (!isModel)
    for (const plan of item.plans || []) {
      const text = `${plan.name} — ${plan.price == null ? "цена неизвестна" : plan.price + " " + (plan.currency || "") + (plan.period ? " / " + plan.period : "")}. ${plan.limits || "Лимиты неизвестны"}. Проверено ${plan.verifiedAt || "дата неизвестна"}`;
      const paragraph = element("p", text);
      const source = link(plan.sourceUrl, "Источник тарифа");
      if (source) paragraph.append(source);
      copy.append(paragraph);
    }
  copy.append(
    element(
      "p",
      item.verifiedAt
        ? `Проверено ${item.verifiedAt}`
        : "Данные требуют проверки по источнику",
      "verification-note",
    ),
  );
  const source = link(item.sourceUrl || item.url, "Сайт поставщика ↗");
  if (source) copy.append(source);
  const documentation=link(item.documentationUrl,"Документация");
  if(documentation)copy.append(documentation);
  if (isModel) {
    const list = values => values?.length ? values.map(displayLabel).join(", ") : "Нет данных";
    for (const [label, value] of [
      ["Версия", item.version || "Нет данных"],
      ["Дата выпуска", item.releaseDate || "Нет данных"],
      ["Выходные модальности", list(item.modalities?.output)],
      ["Сценарии применения", list(item.useCases)],
      ["Преимущества", list(item.pros)],
      ["Недостатки", list(item.cons)],
    ]) copy.append(element("p", label + " — " + value));
    if (item.benchmarkIds?.length) {
      const benchmarks = element("a", "Результаты тестов и методики");
      benchmarks.href = "ratings.html";
      copy.append(benchmarks);
    } else copy.append(element("p", "Бенчмарки — нет проверенных результатов"));
    if (item.pricing?.conditions)
      copy.append(element("p", item.pricing.conditions));
    if (item.pricing?.cachedInput != null)
      copy.append(
        element(
          "p",
          "Кэшированный вход — " +
            item.pricing.cachedInput +
            " USD / млн токенов.",
        ),
      );
    if(item.pricing?.batch)copy.append(element('p','Batch API — вход '+item.pricing.batch.input+', выход '+item.pricing.batch.output+' USD / млн токенов.'));
    if(item.pricing?.cacheWrite5m!=null)copy.append(element('p','Запись кэша 5 минут — '+item.pricing.cacheWrite5m+', 1 час — '+item.pricing.cacheWrite1h+' USD / млн токенов.'));
    if (item.pricing?.offPeak)
      copy.append(
        element(
          "p",
          "Вне пика — вход " +
            item.pricing.offPeak.input +
            ", выход " +
            item.pricing.offPeak.output +
            " USD / млн токенов.",
        ),
      );
    for (const [label, url, date] of [
      ["Тариф", item.pricing?.sourceUrl, item.pricing?.verifiedAt],
      [
        "Характеристики",
        item.capabilitiesSourceUrl,
        item.capabilitiesVerifiedAt,
      ],
      ["Дата релиза", item.releaseSourceUrl, item.releaseVerifiedAt],
    ]) {
      const paragraph = element(
        "p",
        label + " — " + (date ? "проверено " + date : "требует проверки") + " ",
      );
      const reference = link(url, "Источник");
      if (reference) paragraph.append(reference);
      copy.append(paragraph);
    }
    const grid = element("div", null, "architect-grid");
    for (const [title, text] of [
      ["Ограничение — редакционная заметка", item.weak || "Нет проверенных данных"],
      ["Возможная архитектура — требует собственной оценки", item.pair || "Нет проверенных данных"],
    ]) {
      const block = element("div");
      block.append(element("b", title), element("span", text));
      grid.append(block);
    }
    copy.append(grid);
  }
  cell.append(copy);
  const fragment = document.createDocumentFragment();
  fragment.append(row, detail);
  return fragment;
}
