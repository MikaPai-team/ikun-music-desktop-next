export interface SmartCrossfadePlan {
  duration: number
  nextOffset: number
  confidence: number
}

const DEFAULT_PLAN: SmartCrossfadePlan = { duration: 20000, nextOffset: 0, confidence: 0 }
const MIN_DURATION = 5000
const MAX_DURATION = 30000
const ANALYSIS_SECONDS = 20
const FRAME_MS = 50
const planCache = new Map<string, SmartCrossfadePlan>()
// shortcut: waveform access is unavailable for some remote URLs; use the fixed plan when decoding fails.

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const normalizeRequestedDuration = (duration: number) =>
  clamp(Number.isFinite(duration) ? duration : DEFAULT_PLAN.duration, MIN_DURATION, MAX_DURATION)

const getOnsetFrames = (samples: Float32Array, sampleRate: number) => {
  const frameSize = Math.max(1, Math.round(sampleRate * FRAME_MS / 1000))
  const frameCount = Math.min(Math.floor(samples.length / frameSize), ANALYSIS_SECONDS * 1000 / FRAME_MS)
  const energy = new Array<number>(frameCount).fill(0)
  for (let frame = 0; frame < frameCount; frame++) {
    const start = frame * frameSize
    const end = Math.min(start + frameSize, samples.length)
    let sum = 0
    for (let i = start; i < end; i++) sum += samples[i] * samples[i]
    energy[frame] = Math.sqrt(sum / Math.max(end - start, 1))
  }

  const onsets: number[] = []
  for (let i = 2; i < energy.length - 2; i++) {
    const baselineStart = Math.max(0, i - 6)
    const baselineEnd = Math.min(energy.length, i + 1)
    let baseline = 0
    for (let j = baselineStart; j < baselineEnd; j++) baseline += energy[j]
    baseline /= Math.max(baselineEnd - baselineStart, 1)
    if (energy[i] >= energy[i - 1] && energy[i] > energy[i + 1] && energy[i] > Math.max(0.015, baseline * 1.28)) {
      onsets.push(i * FRAME_MS)
    }
  }
  return { energy, onsets }
}

const estimateBeatMs = (onsets: number[]) => {
  const intervals: number[] = []
  for (let i = 1; i < onsets.length; i++) {
    const interval = onsets[i] - onsets[i - 1]
    if (interval >= 300 && interval <= 1500) intervals.push(interval)
  }
  if (!intervals.length) return null
  intervals.sort((a, b) => a - b)
  const median = intervals[Math.floor(intervals.length / 2)]
  const nearby = intervals.filter((interval) => Math.abs(interval - median) <= 120)
  return nearby.length >= 2 ? nearby.reduce((sum, interval) => sum + interval, 0) / nearby.length : median
}

const buildPlan = (buffer: AudioBuffer, requestedDuration: number): SmartCrossfadePlan => {
  const samples = buffer.getChannelData(0)
  const { energy, onsets } = getOnsetFrames(samples, buffer.sampleRate)
  const beatMs = estimateBeatMs(onsets)
  const duration = beatMs == null
    ? clamp(requestedDuration, MIN_DURATION, MAX_DURATION)
    : clamp(Math.round(requestedDuration / beatMs) * beatMs, MIN_DURATION, MAX_DURATION)
  const peak = Math.max(...energy, 0.001)
  const firstOnset = onsets.find((time) => time >= 100 && time <= 3500)
  const firstFrame = energy.slice(0, Math.min(energy.length, 40))
  const earlyEnergy = firstFrame.reduce((sum, value) => sum + value, 0) / Math.max(firstFrame.length, 1)
  const nextOffset = earlyEnergy < peak * 0.18 && firstOnset != null
    ? clamp(Math.round(firstOnset / 50) * 50, 0, 2500)
    : 0
  const confidence = clamp((onsets.length / 12) * (beatMs == null ? 0.35 : 1), 0, 1)
  return { duration, nextOffset, confidence }
}

export const getDefaultSmartCrossfadePlan = (requestedDuration = DEFAULT_PLAN.duration) => ({
  ...DEFAULT_PLAN,
  duration: normalizeRequestedDuration(requestedDuration),
})

export const getSmartCrossfadePlan = async (
  src: string,
  requestedDuration = DEFAULT_PLAN.duration
): Promise<SmartCrossfadePlan> => {
  requestedDuration = normalizeRequestedDuration(requestedDuration)
  const cacheKey = `${src}|${requestedDuration}`
  const cached = planCache.get(cacheKey)
  if (cached) return cached
  let timeout: ReturnType<typeof setTimeout> | null = null
  try {
    const controller = new AbortController()
    timeout = setTimeout(() => controller.abort(), 2500)
    const response = await fetch(src, { cache: 'force-cache', signal: controller.signal })
    clearTimeout(timeout)
    timeout = null
    if (!response.ok) return getDefaultSmartCrossfadePlan(requestedDuration)
    const data = await response.arrayBuffer()
    const context = new window.OfflineAudioContext(1, 1, 44100)
    const buffer = await context.decodeAudioData(data.slice(0))
    const plan = buildPlan(buffer, requestedDuration)
    planCache.set(cacheKey, plan)
    if (planCache.size > 24) planCache.delete(planCache.keys().next().value!)
    return plan
  } catch {
    return getDefaultSmartCrossfadePlan(requestedDuration)
  } finally {
    if (timeout != null) clearTimeout(timeout)
  }
}
