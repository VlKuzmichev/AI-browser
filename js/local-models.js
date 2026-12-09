import { loadCatalog } from "./data.js";
import { readSelection, saveSelection } from "./storage.js";
import { estimateMemory } from "./hardware.js";
import { localDetails } from "./local-details.js";
import { benchmarkGroups } from "./benchmark-groups.js";
const form = document.querySelector("#hardware");
const host = document.querySelector("#results");
const status = document.querySelector("#hardware-status");
const key = "ai-compass-hardware";
function externalLink(url, label) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const link = document.createElement("a");
    link.href = parsed.href;
    link.textContent = label;
    link.rel = "noreferrer";
    return link;
  } catch {
    return null;
  }
}
try {
  const models = await loadCatalog("local-models");
  const benchmarkSorts = new Map();
  const benchmarkNote = document.createElement("p");
  form.append(benchmarkNote);
  try {
    const response = await fetch("./data/benchmarks.json");
    if (!response.ok) throw new Error("Ошибка загрузки тестов");
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error("Некорректные тесты");
    for (const [index, [key, results]] of benchmarkGroups(records, new Set(models.map(m => m.id))).entries()) {
      const [name, version, conditions, unit, better] = JSON.parse(key);
      const value = "benchmark-" + index;
      benchmarkSorts.set(value, { results, conditions, unit, better });
      const option = document.createElement("option");
      option.value = value;
      option.textContent = `${name} · ${version} (${unit})`;
      form.elements.sort.append(option);
    }
    benchmarkNote.textContent = benchmarkSorts.size
      ? "Сортировки тестов включают только модели с одинаковыми условиями измерения."
      : "Сортировка по тестам появится после добавления результатов хотя бы двух локальных моделей с одинаковыми условиями и известным направлением шкалы.";
  } catch {
    benchmarkNote.textContent = "Результаты тестов недоступны. Сортировки по памяти и размеру работают.";
  }
  const defaultBenchmarkNote = benchmarkNote.textContent;
  for (const [field, values] of [
    [
      "license",
      [...new Set(models.map((model) => model.license).filter(Boolean))],
    ],
    [
      "runtime",
      [...new Set(models.flatMap((model) => [...(model.runtimeIds || []), ...model.variants.flatMap(variant => variant.runtimeIds || [])]))],
    ],
  ]) {
    for (const value of values) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      form.elements[field].append(option);
    }
  }
  const quantizations = [
    ...new Set(
      models.flatMap((model) =>
        model.variants.map((variant) => variant.quantization),
      ),
    ),
  ];
  for (const quantization of quantizations) {
    const option = document.createElement("option");
    option.value = quantization;
    option.textContent = quantization;
    form.elements.quantization.append(option);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    if (saved && typeof saved === "object")
      for (const [name, value] of Object.entries(saved)) {
        const field = form.elements.namedItem(name);
        if (!field || typeof value !== "string") continue;
        if (field.type === "checkbox") field.checked = value === "yes";
        else if (field.tagName === "SELECT") {
          if ([...field.options].some(option => option.value === value)) field.value = value;
        } else if (field.type === "number") {
          const previous = field.value;
          field.value = value;
          if (!field.checkValidity()) field.value = previous;
        } else field.value = value;
      }
  } catch {
    status.textContent = "Сохранённые настройки недоступны.";
  }
  function render() {
    host.replaceChildren();
    const values = Object.fromEntries(new FormData(form));
    const number = (value) =>
      String(value).trim() === "" ? NaN : Number(value);
    const hardware = {
      device: values.device,
      runtime: values.runtime,
      ramGB: number(values.ramGB),
      vramGB: number(values.vramGB),
      contextTokens: number(values.contextTokens),
    };
    try {
      const entries = [];
      const benchmark = benchmarkSorts.get(values.sort);
      const scores = new Map(benchmark?.results.map(result => [result.modelId, result]) || []);
      benchmarkNote.textContent = benchmark ? benchmark.conditions + " Единица: " + benchmark.unit + (benchmark.better === "higher" ? ". Больше — лучше." : ". Меньше — лучше.") : defaultBenchmarkNote;
      const favorites=new Set(readSelection('ai-compass-favorites'));
      for (const model of models) {
        if(values.favoritesOnly && !favorites.has(model.id))continue;
        const query=(values.query || "").trim().toLocaleLowerCase("ru");
        if(query && ![model.name,model.family,model.providerId].join(" ").toLocaleLowerCase("ru").includes(query))continue;
        if (values.license && model.license !== values.license) continue;
        if (
          values.maxParameters &&
          (!Number.isFinite(Number(values.maxParameters)) ||
            Number(values.maxParameters) < 0)
        )
          throw new Error(
            "Предел параметров должен быть неотрицательным числом.",
          );
        if (
          values.maxParameters &&
          (model.totalParameters == null ||
            model.totalParameters > Number(values.maxParameters))
        )
          continue;
        if (values.purpose && !model.useCases?.includes(values.purpose))
          continue;
        for (const variant of model.variants) {
          const runtimes=variant.runtimeIds ?? model.runtimeIds;
          if(values.runtime&&!runtimes?.includes(values.runtime))continue;
          if (
            values.quantization &&
            variant.quantization !== values.quantization
          )
            continue;
          const estimate = estimateMemory(model, variant, hardware);
          if (values.fit && estimate.status !== values.fit) continue;
          entries.push({ model, variant, estimate });
        }
      }
      entries.sort((a, b) => {
        if (benchmark) {
          const av = scores.get(a.model.id)?.score;
          const bv = scores.get(b.model.id)?.score;
          if (av == null) return bv == null ? 0 : 1;
          if (bv == null) return -1;
          return benchmark.better === "higher" ? bv - av : av - bv;
        }
        if (values.sort === "name")
          return a.model.name.localeCompare(b.model.name, "ru");
        const av =
          values.sort === "size" ? a.variant.fileSizeGB : a.estimate.requiredGB;
        const bv =
          values.sort === "size" ? b.variant.fileSizeGB : b.estimate.requiredGB;
        if (av == null) return bv == null ? 0 : 1;
        if (bv == null) return -1;
        return av - bv;
      });
      if (!entries.length)
        host.textContent =
          "Нет моделей с подтверждёнными данными для выбранных фильтров.";
      for (const { model, variant, estimate } of entries) {
        const card = document.createElement("article");
        const title = document.createElement("h2");
        title.textContent = `${model.name} · ${variant.quantization}`;
        const description = document.createElement("p");
        description.textContent =
          estimate.reason +
          (estimate.requiredGB
            ? ` Оценка ${estimate.requiredGB.toFixed(1)} ГБ.`
            : "");
        const details = document.createElement("p");
        details.textContent = `Формат — ${variant.format || "неизвестен"}. Файл — ${variant.fileSizeGB == null ? "размер неизвестен" : variant.fileSizeGB + " ГБ"}. Лицензия — ${model.license || "требует проверки"}. Параметры — ${model.totalParameters ?? "неизвестно"} млрд.`;
        card.append(title, description, details);
        card.append(localDetails(model, variant));
        if (benchmark) {
          const result = scores.get(model.id);
          const note = document.createElement("p");
          note.textContent = result ? `Результат теста: ${result.score} ${result.unit}. Проверено ${result.verifiedAt}. ` : "Нет данных выбранного теста.";
          const link = result && externalLink(result.sourceUrl, "Источник результата");
          if (link) note.append(link);
          card.append(note);
        }
        if (estimate.requiredGB) {
          const breakdown = document.createElement("p");
          breakdown.textContent =
            "Веса " +
            estimate.weightsGB.toFixed(2) +
            " ГБ + KV-кэш " +
            estimate.kvGB.toFixed(2) +
            " ГБ + среда " +
            estimate.overheadGB.toFixed(2) +
            " ГБ." +
            (estimate.approximate
              ? " Размер весов оценён по всем параметрам и битности с запасом."
              : " Размер весов взят из опубликованного файла.") +
            " KV-кэш рассчитан для выбранного контекста и одного запроса.";
          card.append(breakdown);
        }
        const compare = document.createElement("button");
        compare.type = "button";
        const selected = readSelection("ai-compass-comparison").slice(0, 4);
        compare.textContent = selected.includes(model.id)
          ? "Убрать из сравнения"
          : "Сравнить";
        compare.setAttribute(
          "aria-pressed",
          String(selected.includes(model.id)),
        );
        compare.onclick = () => {
          const current = readSelection("ai-compass-comparison").slice(0, 4);
          if (!current.includes(model.id) && current.length >= 4) {
            status.textContent =
              "Для сравнения можно выбрать до четырёх позиций.";
            return;
          }
          const next = current.includes(model.id)
            ? current.filter((id) => id !== model.id)
            : [...current, model.id];
          if (saveSelection("ai-compass-comparison", next)) {
            status.textContent = "Выбор сохранён.";
            render();
          } else status.textContent = "Не удалось сохранить выбор.";
        };
        card.append(compare);
        const favorite=document.createElement('button');favorite.type='button';favorite.textContent=favorites.has(model.id)?'В избранном':'В избранное';favorite.setAttribute('aria-pressed',String(favorites.has(model.id)));
        favorite.onclick=()=>{
          const current=new Set(readSelection('ai-compass-favorites'));
          if(current.has(model.id))current.delete(model.id);else current.add(model.id);
          if(saveSelection('ai-compass-favorites',[...current])){status.textContent='Избранное сохранено.';render();}else status.textContent='Не удалось сохранить избранное.';
        };
        card.append(favorite);
        const source = externalLink(
          model.sourceUrl,
          `Конфигурация проверена ${model.verifiedAt || "дата неизвестна"}`,
        );
        const download = externalLink(variant.downloadUrl, "Официальные веса");
        if (source) card.append(source);
        if(model.commercialUseConditions){const conditions=document.createElement('p');conditions.textContent=model.commercialUseConditions;card.append(conditions);}
        const licenseSource=externalLink(model.licenseSourceUrl,'Условия лицензии');if(licenseSource)card.append(document.createTextNode(' · '),licenseSource);
        const compatibilitySources=variant.compatibilitySourceUrls || [];
        for(const [index,url]of compatibilitySources.entries()){const reference=externalLink(url,'Совместимость · источник '+(index+1));if(reference)card.append(document.createTextNode(' · '),reference);}
        if (download) {
          card.append(document.createTextNode(" · "), download);
        }
        host.append(card);
      }
    } catch (error) {
      host.textContent = error.message;
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      localStorage.setItem(
        key,
        JSON.stringify(Object.fromEntries(new FormData(form))),
      );
      status.textContent = "Параметры сохранены.";
    } catch {
      status.textContent =
        "Сохранение недоступно. Расчёт работает в текущей вкладке.";
    }
    render();
  });
  form.addEventListener("reset", () => {
    try {
      localStorage.removeItem(key);
      status.textContent = "Параметры сброшены.";
    } catch {
      status.textContent = "Не удалось очистить сохранённые параметры.";
    }
    setTimeout(render, 0);
  });
  window.addEventListener('storage',event=>{if(!event.key||['ai-compass-favorites','ai-compass-comparison'].includes(event.key))render();});
  render();
} catch {
  host.textContent = "Не удалось загрузить каталог. Обновите страницу.";
}
