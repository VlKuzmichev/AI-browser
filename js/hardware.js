const positive = (value) =>
  typeof value === "number" && Number.isFinite(value) && value > 0;
export function estimateMemory(model, variant, hardware) {
  const { ramGB, vramGB, device, contextTokens } = hardware;
  if (
    !positive(ramGB) ||
    !positive(contextTokens) ||
    !Number.isFinite(vramGB) ||
    vramGB < 0
  ) {
    throw new Error(
      "Укажите положительные RAM и контекст, неотрицательную VRAM.",
    );
  }
  if (!["nvidia", "amd", "apple", "cpu"].includes(device))
    throw new Error("Выберите тип устройства.");
  const devices=variant.devices ?? model.devices;
  const cpuSupported=variant.cpuSupported ?? model.cpuSupported;
  if (!Array.isArray(devices) || !devices.includes(device))
    return {
      status: "unknown",
      reason: "Совместимость с устройством не подтверждена.",
    };
  if (!positive(model.contextTokens))
    return { status: "unknown", reason: "Предельный контекст неизвестен." };
  if (contextTokens > model.contextTokens)
    return {
      status: "insufficient",
      reason: "Контекст превышает заявленный предел модели.",
    };
  let weightsGB = variant.fileSizeGB;
  let approximate = false;
  if (!positive(weightsGB)) {
    if (!positive(model.totalParameters) || !positive(variant.bits))
      return {
        status: "unknown",
        reason: "Нет размера весов или общего числа параметров и битности.",
      };
    weightsGB = ((model.totalParameters * variant.bits) / 8) * 1.15;
    approximate = true;
  }
  const kv = model.kvCache;
  if (
    !kv ||
    ![kv.layers, kv.heads, kv.headDimension, kv.bytesPerElement].every(positive)
  )
    return {
      status: "unknown",
      reason: "Нет данных для оценки KV-кэша.",
      weightsGB,
    };
  const kvGB =
    (2 *
      kv.layers *
      kv.heads *
      kv.headDimension *
      kv.bytesPerElement *
      contextTokens) /
    1e9;
  const overheadGB = Math.max(1, weightsGB * 0.1);
  const requiredGB = weightsGB + kvGB + overheadGB;
  if (![weightsGB, kvGB, requiredGB].every(Number.isFinite))
    return {
      status: "unknown",
      reason: "Значения превышают диапазон расчёта.",
    };
  const ramAvailable = Math.max(0, ramGB - 4);
  const vramAvailable = Math.max(0, vramGB - 1);
  const base = { weightsGB, kvGB, overheadGB, requiredGB, approximate };
  if (device === "apple")
    return {
      ...base,
      status: requiredGB <= ramAvailable ? "fits" : "insufficient",
      reason:
        "Единая память RAM с резервом ОС 4 ГБ. VRAM отдельно не прибавляется.",
    };
  if (device !== "cpu" && requiredGB <= vramAvailable)
    return {
      ...base,
      status: "fits",
      reason: "Оценка помещается в VRAM с резервом 1 ГБ.",
    };
  if(device!=='cpu'&&vramAvailable>0&&cpuSupported&&requiredGB<=ramAvailable&&variant.offloadRuntimeIds?.includes(hardware.runtime))return {...base,status:'offload',reason:'Полная оценка помещается в RAM. Выбранная среда поддерживает перенос части слоёв в VRAM. Число GPU-слоёв и скорость необходимо проверить при запуске.'};
  if (cpuSupported && requiredGB <= ramAvailable)
    return {
      ...base,
      status: "cpu",
      reason: "Возможен CPU-запуск в RAM. Скорость требует отдельной проверки.",
    };
  if (cpuSupported == null && requiredGB <= ramAvailable)
    return {
      ...base,
      status: "unknown",
      reason:
        "Объёма RAM достаточно по оценке, но поддержка CPU не подтверждена.",
    };
  return {
    ...base,
    status: "insufficient",
    reason:
      "Недостаточно отдельной RAM или VRAM. Режим частичного offload требует подтверждения для выбранной среды.",
  };
}
