import { loadCatalog } from "./js/data.js";
import {
  apiProfile,
  monthlySubscription,
  compareCatalog,
} from "./js/pricing.js";
import { catalogRows } from "./js/catalog-view.js";
import { readSelection, saveSelection } from "./js/storage.js";
import { purposeTags, displayLabel } from "./js/labels.js";
async function initializeCatalog() {
  const favorites = new Set(readSelection("ai-compass-favorites"));
  const comparison = new Set(
    readSelection("ai-compass-comparison").slice(0, 4),
  );
  let catalog;
  try {
    const responses = await Promise.all(
      ["ai-agents", "llm-models", "local-models"].map(loadCatalog),
    );
    catalog = { agents: responses[0], models: responses[1], local: responses[2] };
    const validIds=new Set(responses.flat().map(item=>item.id));
    for(const [key,selection]of [['ai-compass-favorites',favorites],['ai-compass-comparison',comparison]]){
      const previousSize=selection.size;
      for(const id of selection)if(!validIds.has(id))selection.delete(id);
      if(selection.size!==previousSize)saveSelection(key,[...selection]);
    }
    for (const agent of catalog.agents)
      agent.cost = monthlySubscription(agent.plans);
    for (const model of catalog.models) model.cost = apiProfile(model.pricing);
  } catch (error) {
    document.querySelector("#result-count").textContent =
      "Не удалось загрузить каталог. Обновите страницу. Для локального запуска используйте HTTP-сервер.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Повторить загрузку";
    retry.onclick = () => location.reload();
    document.querySelector(".table-info").append(retry);
    for (const field of document.querySelectorAll(
      ".directory input, .directory select, .directory .tabs button",
    ))
      field.disabled = true;
    return;
  }
  const $ = (s) => document.querySelector(s);
  let kind = "agents",
    sortDirection = 1;
  function priceBand(cost) {
    if (cost == null) return { label: "Цена не указана", className: "unknown" };
    if (cost <= 1) return { label: "Бюджетная", className: "budget" };
    if (cost <= 5) return { label: "Средняя", className: "mid" };
    return { label: "Дорогая", className: "premium" };
  }
  function releaseLabel(value) {
    if (!value) return "Нет данных";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value))
      return new Date(value + "T00:00:00").toLocaleDateString("ru-RU");
    if (/^\d{4}-\d{2}$/.test(value))
      return new Date(`${value}-01T00:00:00`)
        .toLocaleDateString("ru-RU", { month: "short", year: "numeric" })
        .replace(/\.$/, "");
    return `${value} · точный день не указан`;
  }
  function agentSummary(item) {
    const launches =
      (item.deployment || []).map(displayLabel).join(", ") || "нет проверенных данных";
    const free =
      item.freePlan == null ? "неизвестен" : item.freePlan ? "есть" : "нет";
    return (
      "Запуск — " +
      launches +
      ". Бесплатный план — " +
      free +
      ". Месячная подписка USD — " +
      (item.cost == null ? "нет сопоставимого тарифа" : item.cost) +
      ". Автономность — " +
      (item.autonomy || "неизвестна") +
      "."
    );
  }
  function capabilitySummary(item) {
    const context =
      item.contextTokens == null
        ? "неизвестен"
        : item.contextTokens.toLocaleString("ru-RU");
    const output =
      item.maxOutputTokens == null
        ? "неизвестен"
        : item.maxOutputTokens.toLocaleString("ru-RU");
    return (
      "Контекст — " +
      context +
      ". Максимальный вывод — " +
      output +
      ". Вход — " +
      (item.modalities?.input?.join(", ") || "нет данных") +
      ". Возможности — " +
      (item.features?.join(", ") || "нет проверенных данных") +
      (item.status === "deprecated"
        ? ". Модель помечена поставщиком как устаревшая."
        : "")
    );
  }
  function fillSelect(select, values, label) {
    const previous = select.value;
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = label;
    select.replaceChildren(placeholder);
    for (const value of values) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.append(option);
    }
    if (values.includes(previous)) select.value = previous;
  }
  function updateOptions() {
    const data = catalog[kind];
    fillSelect(
      $("#provider-filter"),
      [...new Set(data.map((item) => item.vendor))].sort((a, b) =>
        a.localeCompare(b, "ru"),
      ),
      "Все разработчики",
    );
    fillSelect(
      $("#country-filter"),
      [...new Set(data.map((x) => x.country))].sort((a, b) =>
        a.localeCompare(b, "ru"),
      ),
      "Все страны",
    );
    fillSelect(
      $("#skill-filter"),
      [...new Set(data.flatMap(purposeTags))].sort((a, b) =>
        a.localeCompare(b, "ru"),
      ),
      "Все назначения и навыки",
    );
  }
  function matchesCapabilities(item, rowKind) {
    const maxPriceValue = $("#max-api-price").value.trim();
    const verifiedOnly = $("#verified-pricing").checked;
    if (maxPriceValue !== "" || verifiedOnly) {
      if (rowKind !== "models") return false;
      if (verifiedOnly && !item.pricing?.verifiedAt) return false;
      if (maxPriceValue !== "") {
        const maxPrice = Number(maxPriceValue);
        if (
          !Number.isFinite(maxPrice) ||
          maxPrice < 0 ||
          item.cost == null ||
          item.cost > maxPrice
        )
          return false;
      }
    }

    const provider = $("#provider-filter").value;
    if (provider && item.vendor !== provider) return false;
    const deployment = $("#deployment-filter").value;
    const billing = $("#billing-filter").value;
    const freeOnly = $("#free-only").checked;
    if (rowKind === "models" && (deployment || billing || freeOnly))
      return false;
    if (rowKind === "agents") {
      const launches = item.deployment || [];
      const plans = item.plans || [];
      if (
        deployment === "unknown"
          ? launches.length > 0
          : deployment && !launches.includes(deployment)
      )
        return false;
      if (
        billing === "unknown"
          ? plans.length > 0
          : billing && !plans.some((plan) => plan.type === billing)
      )
        return false;
      if (freeOnly && item.freePlan !== true) return false;
    }

    const context = Number($("#min-context").value || 0);
    const feature = $("#feature-filter").value;
    const modality = $("#modality-filter").value;
    if (rowKind !== "models") return !context && !feature && !modality;
    return (
      Number.isFinite(context) &&
      context >= 0 &&
      (!context || item.contextTokens >= context) &&
      (!feature || item.features?.includes(feature)) &&
      (!modality || item.modalities?.input?.includes(modality))
    );
  }
  function render() {
    const q = $("#search").value.trim().toLocaleLowerCase("ru"),
      country = $("#country-filter").value,
      skill = $("#skill-filter").value,
      key = $("#sort-select").value;
    const filtered = {};
    for (const tabKind of ["agents", "models"]) {
      let items = catalog[tabKind]
        .map((item, index) => ({ ...item, _index: index }))
        .filter(
          (x) =>
            matchesCapabilities(x, tabKind) &&
            (!$("#favorites-only").checked || favorites.has(x.id)) &&
            (!country || x.country === country) &&
            (!skill || purposeTags(x).includes(skill)) &&
            (!q ||
              [
                x.name,
                x.vendor,
                x.country,
                x.use,
                x.skills.join(" "),
                x.detail,
                x.weak || "",
                x.pair || "",
              ]
                .join(" ")
                .toLocaleLowerCase("ru")
                .includes(q)),
        );
      items.sort((a, b) => compareCatalog(a, b, key, sortDirection));
      $(`#${tabKind}-body`).replaceChildren(
        ...items.map((item) =>
          catalogRows(item, item._index, tabKind, {
            favorites,
            comparison,
            priceBand,
            releaseLabel,
            capabilitySummary,
            agentSummary,
          }),
        ),
      );
      filtered[tabKind] = items.length;
    }
    const count = filtered[kind];
    $("#empty-state").hidden = count > 0;
    $("#panel-agents").hidden = kind !== "agents" || filtered.agents === 0;
    $("#panel-models").hidden = kind !== "models" || filtered.models === 0;
    $("#result-count").textContent =
      `Показано ${count} из ${catalog[kind].length}`;
    $("#footer-count").textContent = `${count} позиций`;
    renderChips(country, skill);
  }
  function renderChips(country, skill) {
    const host = $("#active-filters");
    host.innerHTML = "";
    [
      [country, "country-filter"],
      [skill, "skill-filter"],
    ].forEach(([value, id]) => {
      if (value) {
        const chip = document.createElement("span");
        chip.className = "filter-chip";
        chip.textContent = value;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "×";
        button.setAttribute("aria-label", `Убрать фильтр ${value}`);
        button.onclick = () => {
          $(`#${id}`).value = "";
          render();
        };
        chip.append(button);
        host.append(chip);
      }
    });
  }
  function updateFilterVisibility() {
    for(const [category,ids] of [['models',['max-api-price','verified-pricing','min-context','feature-filter','modality-filter']],['agents',['deployment-filter','billing-filter','free-only']]]){
      for(const id of ids){const field=document.querySelector('#'+id);field.closest('label').hidden=kind!==category;if(kind!==category){if(field.type==='checkbox')field.checked=false;else field.value='';}}
    }
  }
  function setKind(next) {
    kind = next;
    document.querySelectorAll(".tab").forEach((tab) => {
      const active = tab.dataset.kind === kind;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    $("#panel-agents").hidden = kind !== "agents";
    $("#panel-models").hidden = kind !== "models";
    updateFilterVisibility();
    updateOptions();
    render();
  }
  function reset() {
    $("#search").value = "";
    $("#country-filter").value = "";
    $("#skill-filter").value = "";
    $("#max-api-price").value = "";
    $("#verified-pricing").checked = false;
    $("#provider-filter").value = "";
    $("#deployment-filter").value = "";
    $("#billing-filter").value = "";
    $("#free-only").checked = false;
    $("#min-context").value = "";
    $("#feature-filter").value = "";
    $("#modality-filter").value = "";
    $("#favorites-only").checked = false;
    $("#sort-select").value = "price-desc";
    sortDirection = 1;
    render();
  }
  document
    .querySelectorAll(".tab")
    .forEach((tab) =>
      tab.addEventListener("click", () => setKind(tab.dataset.kind)),
    );
  ["search", "country-filter", "skill-filter", "sort-select"].forEach((id) => {
    const el = $(`#${id}`);
    el.addEventListener(id === "search" ? "input" : "change", render);
  });
  $("#sort-toggle").addEventListener("click", () => {
    sortDirection *= -1;
    $("#sort-toggle").textContent = sortDirection === 1 ? "↑↓" : "↓↑";
    render();
  });
  $("#reset-filters").addEventListener("click", reset);
  $("#empty-reset").addEventListener("click", reset);
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-detail]");
    if (!button) return;
    const row = document.querySelector(
      `[data-detail-row="${button.dataset.detail}"]`,
    );
    row.hidden = !row.hidden;
    button.setAttribute("aria-expanded", String(!row.hidden));
    button.textContent = row.hidden ? "⌄" : "⌃";
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("#search").focus();
    }
    if (e.key === "Escape" && document.activeElement === $("#search")) {
      $("#search").value = "";
      render();
    }
  });
  $("#agents-count").textContent = catalog.agents.length;
  $("#models-count").textContent = catalog.models.length;
  $("#total-count").textContent = catalog.agents.length + catalog.models.length + catalog.local.length;
  updateFilterVisibility();
  updateOptions();
  render();

  const selectionStatus = document.createElement("p");
  selectionStatus.setAttribute("role", "status");
  document.querySelector(".table-info").after(selectionStatus);
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-favorite], [data-compare]");
    if (!button) return;
    const isFavorite = button.hasAttribute("data-favorite");
    const id = isFavorite ? button.dataset.favorite : button.dataset.compare;
    const selected = isFavorite ? favorites : comparison;
    if (selected.has(id)) selected.delete(id);
    else {
      if (!isFavorite && selected.size >= 4) {
        selectionStatus.textContent =
          "Для сравнения можно выбрать до четырёх позиций.";
        return;
      }
      selected.add(id);
    }
    const saved = saveSelection(
      isFavorite ? "ai-compass-favorites" : "ai-compass-comparison",
      [...selected],
    );
    button.setAttribute("aria-pressed", String(selected.has(id)));
    button.textContent = isFavorite
      ? selected.has(id)
        ? "В избранном"
        : "В избранное"
      : selected.has(id)
        ? "Убрать из сравнения"
        : "Сравнить";
    if (isFavorite && $("#favorites-only").checked) render();
    selectionStatus.textContent = saved
      ? "Выбор сохранён."
      : "Хранилище недоступно. Выбор действует в текущей вкладке.";
  });
  if (location.pathname.endsWith("/models.html")) setKind("models");

  document.querySelector("#favorites-only").addEventListener("change", render);
  const tabs = [...document.querySelectorAll(".tab")];
  tabs.forEach((tab, index) => {
    tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      let next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
              tabs.length;
      setKind(tabs[next].dataset.kind);
      tabs[next].focus();
    });
  });

  for (const id of ["min-context", "feature-filter", "modality-filter"])
    document
      .querySelector("#" + id)
      .addEventListener(id === "min-context" ? "input" : "change", render);

  for (const id of [
    "provider-filter",
    "deployment-filter",
    "billing-filter",
    "free-only",
  ])
    document.querySelector("#" + id).addEventListener("change", render);

  window.addEventListener("storage", (event) => {
    if (
      event.key &&
      !["ai-compass-favorites", "ai-compass-comparison"].includes(event.key)
    )
      return;
    favorites.clear();
    for (const id of readSelection("ai-compass-favorites")) favorites.add(id);
    comparison.clear();
    for (const id of readSelection("ai-compass-comparison").slice(0, 4))
      comparison.add(id);
    render();
  });

  document.querySelector("#max-api-price").addEventListener("input", render);
  document
    .querySelector("#verified-pricing")
    .addEventListener("change", render);
  const settingsKey = "ai-compass-catalog-settings";
  const settingFields = [
    "max-api-price",
    "verified-pricing",
    "search",
    "country-filter",
    "skill-filter",
    "sort-select",
    "favorites-only",
    "min-context",
    "feature-filter",
    "modality-filter",
    "provider-filter",
    "deployment-filter",
    "billing-filter",
    "free-only",
  ];
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || "null");
    if (saved && typeof saved === "object") {
      const initialKind = location.pathname.endsWith("/models.html")
        ? "models"
        : location.pathname.endsWith("/agents.html")
          ? "agents"
          : saved.kind;
      if (["agents", "models"].includes(initialKind)) setKind(initialKind);
      for (const id of settingFields) {
        const field = document.querySelector("#" + id);
        const value = saved.fields?.[id];
        if (field.type === "checkbox") {
          if (typeof value === "boolean") field.checked = value;
        } else if (typeof value === "string") {
          const allowed =
            field.tagName !== "SELECT" ||
            [...field.options].some((option) => option.value === value);
          if (allowed) field.value = value;
        }
      }
      sortDirection = saved.direction === -1 ? -1 : 1;
      updateFilterVisibility();
      render();
    }
  } catch {}
  function saveSettings() {
    const fields = {};
    for (const id of settingFields) {
      const field = document.querySelector("#" + id);
      fields[id] = field.type === "checkbox" ? field.checked : field.value;
    }
    try {
      localStorage.setItem(
        settingsKey,
        JSON.stringify({ kind, direction: sortDirection, fields }),
      );
    } catch {}
  }
  for (const id of settingFields) {
    const field = document.querySelector("#" + id);
    field.addEventListener(
      field.tagName === "INPUT" && field.type !== "checkbox"
        ? "input"
        : "change",
      saveSettings,
    );
  }
  document.querySelector(".directory").addEventListener("click", (event) => {
    if (event.target.closest("#reset-filters,#empty-reset")) {
      try {
        localStorage.removeItem(settingsKey);
      } catch {}
      return;
    }
    if (event.target.closest(".tab,#sort-toggle,.filter-chip button"))
      saveSettings();
  });
}
await initializeCatalog();
