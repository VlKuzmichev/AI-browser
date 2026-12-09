export function makeTableScrollable(container, label) {
  container.tabIndex = 0;
  if (!container.hasAttribute("role")) container.setAttribute("role", "region");
  if (!container.hasAttribute("aria-labelledby")) container.setAttribute("aria-label", label);
  container.setAttribute("aria-description", "При необходимости прокручивайте таблицу стрелками.");
  return container;
}
