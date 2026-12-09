const labels = {
  coding: "Программирование", code: "Программирование",
  automation: "Автоматизация", research: "Исследования",
  rag: "RAG", documents: "Документы", reasoning: "Рассуждения", text: "Текст",
  cloud: "Облачный", local: "Локальный",
  image: "Изображения", audio: "Аудио", video: "Видео",
  "function-calling": "Вызов функций", "structured-output": "Структурированный вывод",
  deprecated: "Устаревшая модель", retired: "Выведена из API", legacy: "Устаревший агент",
};
export const displayLabel = value => labels[value] || value;
export function purposeTags(item) {
  return [...new Set([...(item.skills || []), ...(item.category || []), ...(item.useCases || [])].map(displayLabel))];
}
