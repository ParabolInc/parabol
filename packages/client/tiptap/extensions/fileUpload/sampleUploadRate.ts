const MIN_SAMPLE_GAP_MS = 250
const MIN_SENDING_MS = 1500
const SMOOTHING = 0.2

export interface UploadRateEstimate {
  startedAt: number
  sampledAt: number
  sampledBytes: number
  bytesPerMs: number | null
}

export const startUploadRate = (now: number, loaded: number): UploadRateEstimate => ({
  startedAt: now,
  sampledAt: now,
  sampledBytes: loaded,
  bytesPerMs: null
})

export const sampleUploadRate = (
  estimate: UploadRateEstimate,
  now: number,
  loaded: number
): UploadRateEstimate | null => {
  const elapsedMs = now - estimate.sampledAt
  if (elapsedMs < MIN_SAMPLE_GAP_MS) return null
  const sampleBytesPerMs = Math.max(0, loaded - estimate.sampledBytes) / elapsedMs
  const {bytesPerMs} = estimate
  return {
    ...estimate,
    sampledAt: now,
    sampledBytes: loaded,
    bytesPerMs:
      bytesPerMs === null
        ? sampleBytesPerMs
        : bytesPerMs + SMOOTHING * (sampleBytesPerMs - bytesPerMs)
  }
}

export const getSecondsLeft = (estimate: UploadRateEstimate, loaded: number, total: number) => {
  const {bytesPerMs, sampledAt, startedAt} = estimate
  if (!bytesPerMs || sampledAt - startedAt < MIN_SENDING_MS) return null
  return Math.max(0, total - loaded) / bytesPerMs / 1000
}
