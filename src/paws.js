// Short mono samples generated once per paw/surface variant. The soft
// compression of the pad trails the toes, followed by a little grain as
// the paw takes weight. Avoid pitched beeps at galloping cadence.
const surfaces = {
  // Grain brightness, friction, decay in ms, board or plate resonance.
  grass: [0.48, 0.82, 44, 0],
  wood: [0.27, 0.25, 23, 295],
  asphalt: [0.6, 0.53, 22, 0],
  metal: [0.67, 0.32, 23, 862],
  tile: [0.46, 0.28, 15, 430],
  rubber: [0.19, 0.28, 22, 0],
}

export function pawSample(ctx, surface, front) {
  const [brightness, friction, tail, resonance] = surfaces[surface] || surfaces.tile
  const rate = 24000
  const buf = ctx.createBuffer(1, Math.ceil(rate * tail * 0.004), rate)
  const data = buf.getChannelData(0)
  let low = 0,
    mid = 0,
    high = 0
  const pad = front ? 0.005 : 0.007
  for (let j = 0; j < data.length; j++) {
    const t = j / rate,
      age = Math.max(0, t - pad)
    const noise = Math.random() * 2 - 1
    low += 0.056 * (noise - low)
    mid += 0.19 * (noise - mid)
    high += brightness * (noise - high)
    const press = Math.min(1, age * 370) * Math.exp(-age * 98)
    const toes = Math.min(1, t * 850) * Math.exp(-t * 261)
    const grain = (high - low) * (toes * 0.47 + friction * Math.exp((-1000 * age) / tail))
    const body = (low * 2.7 + mid * 0.49) * press
    const ring = resonance
      ? 0.072 * Math.sin(2 * Math.PI * resonance * age) * Math.exp(-age * 76)
      : 0
    data[j] = (body + grain + ring) * Math.min(1, t * 1200, (data.length - j) / 120)
  }
  return buf
}
