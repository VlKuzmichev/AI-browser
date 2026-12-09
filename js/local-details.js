import { displayLabel } from "./labels.js";
const unknown = "Нет данных";
const list = (value) => Array.isArray(value) && value.length ? value.map(displayLabel).join(", ") : unknown;

export function localDetails(model, variant) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Характеристики и условия весов";
  const fields = document.createElement("dl");
  for (const [label, value] of [
    ["Разработчик", model.vendor || model.providerId || unknown],
    ["Семейство", model.family || unknown],
    ["Архитектура", model.architecture || unknown],
    ["Всего параметров, млрд", model.totalParameters ?? unknown],
    ["Активных параметров, млрд", model.activeParameters ?? unknown],
    ["Контекст, токенов", model.contextTokens?.toLocaleString("ru-RU") || unknown],
    ["Условия контекста", model.contextNotes || unknown],
    ["Условия запуска", model.usageNotes || unknown],
    ["Входные модальности", list(model.modalities?.input)],
    ["Выходные модальности", list(model.modalities?.output)],
    ["Назначение", list(model.useCases)],
    ["Возможности", list(model.features)],
    ["Устройства", list(variant.devices ?? model.devices)],
    ["Операционные системы", list(variant.platforms ?? model.platforms)],
    ["Совместимое ПО", list(variant.runtimeIds ?? model.runtimeIds)],
    ["Русский язык", model.russianLanguageQuality || unknown],
    ["Проверка сведений о русском языке", model.russianLanguageVerifiedAt || "Требует проверки"],
    ["Проверка характеристик", model.capabilitiesVerifiedAt || "Требует проверки"],
    ["Проверка конфигурации", model.configurationVerifiedAt || "Требует проверки"],
    ["Условия коммерческого использования", model.commercialUseConditions || "См. лицензию. Отдельная проверка условий отсутствует."],
    ["Стоимость скачивания", model.downloadCost == null ? unknown : model.downloadCost],
    ["Проверка варианта весов", variant.verifiedAt || "Требует проверки"],
    ["Проверка совместимости", variant.compatibilityVerifiedAt || model.compatibilityVerifiedAt || "Требует проверки"],
  ]) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = String(value);
    fields.append(term, description);
  }
  details.append(summary, fields);
  for (const [url, label] of [
    [model.capabilitiesSourceUrl, "Источник характеристик"],
    [model.configurationSourceUrl, "Источник конфигурации"],
    [variant.sourceUrl, "Источник варианта весов"],
    [model.russianLanguageSourceUrl, "Источник оценки русского языка"],
    [model.runtimeSourceUrl, "Источник совместимого ПО"],
  ]) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") continue;
      const link = document.createElement("a");
      link.href = parsed.href;
      link.rel = "noreferrer";
      link.textContent = label;
      const paragraph = document.createElement("p");
      paragraph.append(link);
      details.append(paragraph);
    } catch {}
  }
  return details;
}
