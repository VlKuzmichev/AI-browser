const catalogNames = new Set(["ai-agents", "llm-models", "local-models"]);
const textFields = [
  "vendor",
  "country",
  "use",
  "detail",
  "price",
  "priceSub",
  "icon",
  "flag",
];
const arrayFields = [
  "skills",
  "features",
  "useCases",
  "pros",
  "cons",
  "benchmarkIds",
  "deployment",
  "modelIds",
  "integrations",
  "runtimeIds",
  "devices",
];
export function validateCatalog(records) {
  if (!Array.isArray(records)) throw new Error("Каталог должен быть массивом.");
  const ids = new Set();
  return records.map((record) => {
    if (
      !record ||
      typeof record !== "object" ||
      typeof record.id !== "string" ||
      !record.id.trim() ||
      typeof record.name !== "string" ||
      !record.name.trim()
    )
      throw new Error("У записи отсутствуют id или название.");
    if (ids.has(record.id)) throw new Error("Повторяющийся id каталога.");
    ids.add(record.id);
    const item = { ...record };
    for (const field of textFields)
      item[field] = typeof item[field] === "string" ? item[field] : "";
    for (const field of arrayFields)
      item[field] = Array.isArray(item[field])
        ? item[field].filter((value) => typeof value === "string")
        : [];
    item.plans = Array.isArray(item.plans)
      ? item.plans.filter((plan) => plan && typeof plan === "object")
      : [];
    item.variants = Array.isArray(item.variants)
      ? item.variants.filter(
          (variant) => variant && typeof variant === "object",
        )
      : [];
    return item;
  });
}
export async function loadCatalog(name) {
  if (!catalogNames.has(name)) throw new Error("Неизвестный каталог.");
  const response = await fetch("./data/" + name + ".json");
  if (!response.ok) throw new Error("HTTP " + response.status);
  return validateCatalog(await response.json());
}
