import { calculateCost } from "./cost.js";
import { loadCatalog } from "./data.js";
const form = document.querySelector("#calculator");
const result = document.querySelector("#result");
const modelSelect = document.querySelector("#model");
const status = document.querySelector("#tariff-status");
let models = [];
const money = (value) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 6,
  }).format(value);
function render() {
  try {
    const values = Object.fromEntries(
      [...new FormData(form)].map(([key, value]) => [
        key,
        value.trim() === "" ? NaN : Number(value),
      ]),
    );
    const costs = calculateCost(values);
    result.replaceChildren();
    for (const [label, value] of [
      ["Вход на запрос", costs.input],
      ["Выход на запрос", costs.output],
      ["Всего за запрос", costs.request],
      ["Вход за сутки", costs.dailyInput],
      ["Выход за сутки", costs.dailyOutput],
      ["За сутки", costs.daily],
      ["Вход за период", costs.periodInput],
      ["Выход за период", costs.periodOutput],
      ["За период", costs.period],
    ]) {
      const line = document.createElement("div");
      line.textContent = `${label} — ${money(value)}`;
      result.append(line);
    }
  } catch (error) {
    result.textContent = error.message;
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  render();
});
form.addEventListener("input", event => {
  if(['inputPrice','outputPrice'].includes(event.target.name)){
    modelSelect.value='';status.textContent='Ручные ставки. Проверьте валюту USD и цену за миллион токенов.';
  }
  render();
});
modelSelect.addEventListener("change", () => {
  const model = models.find((item) => item.id === modelSelect.value);
  if (!model) {status.textContent='Ручные ставки. Значения можно изменить в полях цены.';render();return;}
  const compatible = model.pricing?.currency === "USD" && model.pricing?.unit === "million_tokens";
  form.elements.inputPrice.value = compatible ? model.pricing.input ?? "" : "";
  form.elements.outputPrice.value = compatible ? model.pricing.output ?? "" : "";
  status.textContent = model.pricing?.verifiedAt
    ? `Тариф проверен ${model.pricing.verifiedAt}`
    : "Тариф требует проверки. Введите подтверждённые цены вручную.";
  if (!compatible) status.textContent = "В каталоге нет тарифа в USD за миллион токенов. Введите ставки вручную.";
  if(model.pricing?.conditions)status.textContent += " " + model.pricing.conditions + " Калькулятор использует введённые ставки, повышенные тарифы задайте вручную.";
  render();
});
try {
  models = await loadCatalog("llm-models");
  for (const model of models) {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.name;
    modelSelect.append(option);
  }
  status.textContent =
    "Выберите модель или задайте тариф вручную. Исходные тарифы каталога ещё требуют проверки.";
} catch {
  status.textContent = "Каталог недоступен. Доступен ручной расчёт.";
}
render();
