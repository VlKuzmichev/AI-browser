export function benchmarkGroups(records, modelIds) {
  const groups = new Map();
  for (const result of records) {
    if (!modelIds.has(result.modelId) || !Number.isFinite(result.score) ||
        !result.testName || !result.testVersion || !result.conditions ||
        !result.unit || !result.sourceUrl || !result.verifiedAt ||
        !["higher", "lower"].includes(result.better)) continue;
    const key = JSON.stringify([result.testName, result.testVersion,
      result.conditions, result.unit, result.better]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(result);
  }
  return [...groups].filter(([, results]) => {
    const ids = new Set(results.map(r => r.modelId));
    return ids.size >= 2 && ids.size === results.length;
  });
}
