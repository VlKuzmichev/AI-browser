const priceKeys = new Set([
  "input-price",
  "output-price",
  "price-asc",
  "price-desc",
  "price-budget",
  "price-mid",
  "price-premium",
]);
const validPrice = (value) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
export function apiProfile(pricing) {
  if (
    pricing?.currency !== "USD" ||
    pricing.unit !== "million_tokens" ||
    !validPrice(pricing.input) ||
    !validPrice(pricing.output)
  )
    return null;
  const value = 0.8 * pricing.input + 0.2 * pricing.output;
  return Number.isFinite(value) ? value : null;
}
export function monthlySubscription(plans) {
  const prices = (plans || [])
    .filter(
      (plan) =>
        plan.type === "subscription" &&
        plan.currency === "USD" &&
        plan.period === "month" &&
        validPrice(plan.price),
    )
    .map((plan) => plan.price);
  return prices.length ? Math.min(...prices) : null;
}
export function compareCatalog(a, b, key, direction = 1) {
  const sign = direction < 0 ? -1 : 1;
  if (priceKeys.has(key)) {
    const field = key === "input-price" ? "input" : "output";
    const value = (item) => {
      const candidate =
        key === "input-price" || key === "output-price"
          ? item.pricing?.currency === "USD" && item.pricing?.unit === "million_tokens"
            ? item.pricing[field]
            : null
          : item.cost;
      return validPrice(candidate) ? candidate : null;
    };
    const av = value(a),
      bv = value(b);
    if (av === null)
      return bv === null ? a.name.localeCompare(b.name, "ru") : 1;
    if (bv === null) return -1;
    const band = (price) => (price <= 1 ? 0 : price <= 5 ? 1 : 2);
    if (["price-budget", "price-mid", "price-premium"].includes(key)) {
      const order =
        key === "price-mid"
          ? [1, 0, 2]
          : key === "price-premium"
            ? [2, 1, 0]
            : [0, 1, 2];
      const rank = order.indexOf(band(av)) - order.indexOf(band(bv));
      if (rank) return rank * sign;
    }
    const descending = key === "price-desc" || key === "price-premium";
    return (
      (av - bv) * (descending ? -sign : sign) ||
      a.name.localeCompare(b.name, "ru")
    );
  }
  if (key === "release-new" || key === "release-old") {
    const av = a.releaseDate || a.release,
      bv = b.releaseDate || b.release;
    if (!av) return bv ? 1 : 0;
    if (!bv) return -1;
    return av.localeCompare(bv) * (key === "release-new" ? -sign : sign);
  }
  const value = (item) =>
    key === "country"
      ? item.country || ""
      : key === "skill"
        ? item.skills?.[0] || ""
        : item.name;
  return value(a).localeCompare(value(b), "ru") * sign;
}
