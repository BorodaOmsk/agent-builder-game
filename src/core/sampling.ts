/** softmax с температурой. При temperature ≈ 0 — «жадный» выбор (вся вероятность у максимума). */
export function softmax(logits: number[], temperature: number): number[] {
  if (logits.length === 0) return [];
  if (temperature <= 0.01) {
    let best = 0;
    logits.forEach((l, i) => {
      if (l > logits[best]) best = i;
    });
    return logits.map((_, i) => (i === best ? 1 : 0));
  }
  const scaled = logits.map((l) => l / temperature);
  const max = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/** Выбор индекса по распределению вероятностей. */
export function sampleIndex(probs: number[], rnd: () => number): number {
  const r = rnd();
  let acc = 0;
  for (let i = 0; i < probs.length; i++) {
    acc += probs[i];
    if (r < acc) return i;
  }
  return probs.length - 1;
}

/** Вероятность «шума» (сбоя формата/ответа) в зависимости от температуры. */
export function noiseProbability(temperature: number): number {
  if (temperature <= 0.3) return 0;
  return Math.min(0.6, (temperature - 0.3) * 0.35);
}
