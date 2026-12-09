export function calculateCost({
  inputTokens,
  outputTokens,
  inputPrice,
  outputPrice,
  requests,
  days,
}) {
  const values = [
    inputTokens,
    outputTokens,
    inputPrice,
    outputPrice,
    requests,
    days,
  ];
  if (
    values.some(
      (value) =>
        typeof value !== "number" || !Number.isFinite(value) || value < 0,
    )
  ) {
    throw new Error("Заполните все поля конечными неотрицательными числами.");
  }
  const input = (inputTokens * inputPrice) / 1000000;
  const output = (outputTokens * outputPrice) / 1000000;
  const request = input + output;
  const dailyInput = input * requests;
  const dailyOutput = output * requests;
  const periodInput = dailyInput * days;
  const periodOutput = dailyOutput * days;
  const daily = dailyInput + dailyOutput;
  const period = periodInput + periodOutput;
  if (![input, output, request, daily, period].every(Number.isFinite))
    throw new Error("Слишком большие значения для расчёта.");
  return { input, output, request, daily, period, dailyInput, dailyOutput, periodInput, periodOutput };
}
