import {
  getSecondsLeft,
  sampleUploadRate,
  startUploadRate,
  type UploadRateEstimate
} from './sampleUploadRate'

export type UploadPhase = 'starting' | 'sending' | 'finishing' | 'uploading'

export type UploadProgressUpdate =
  | {phase: 'sending'; loaded: number; total: number}
  | {phase: 'finishing' | 'uploading'}

export interface UploadProgress {
  phase: UploadPhase
  loaded: number
  total: number
  secondsLeft: number | null
  frameSrc: string | null
  cancel: () => void
}

const STALLED_AFTER_MS = 3000

const progressBySrc = new Map<string, UploadProgress>()
const rateBySrc = new Map<string, UploadRateEstimate>()
const stallTimerBySrc = new Map<string, ReturnType<typeof setTimeout>>()
const localPosterByVideoSrc = new Map<string, string>()
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((listener) => listener())

const setProgress = (src: string, progress: UploadProgress) => {
  progressBySrc.set(src, progress)
  notify()
}

const clearStallTimer = (src: string) => {
  clearTimeout(stallTimerBySrc.get(src))
  stallTimerBySrc.delete(src)
}

const armStallTimer = (src: string) => {
  clearStallTimer(src)
  const stallTimer = setTimeout(() => {
    stallTimerBySrc.delete(src)
    const progress = progressBySrc.get(src)
    if (progress?.secondsLeft != null) setProgress(src, {...progress, secondsLeft: null})
  }, STALLED_AFTER_MS)
  stallTimerBySrc.set(src, stallTimer)
}

export const subscribeToUploadProgress = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getUploadProgress = (src: string) => progressBySrc.get(src)

export const getLocalPoster = (videoSrc: string) => localPosterByVideoSrc.get(videoSrc)

export const startUploadProgress = (
  src: string,
  {phase, total, cancel}: Pick<UploadProgress, 'phase' | 'total' | 'cancel'>
) => setProgress(src, {phase, total, cancel, loaded: 0, secondsLeft: null, frameSrc: null})

const sendProgress = (src: string, progress: UploadProgress, loaded: number, total: number) => {
  const now = performance.now()
  const rate = rateBySrc.get(src)
  if (progress.phase !== 'sending' || !rate) {
    rateBySrc.set(src, startUploadRate(now, loaded))
    setProgress(src, {...progress, phase: 'sending', loaded, total})
    return
  }
  const sampledRate = sampleUploadRate(rate, now, loaded)
  if (!sampledRate) return
  rateBySrc.set(src, sampledRate)
  const secondsLeft = getSecondsLeft(sampledRate, loaded, total)
  setProgress(src, {...progress, loaded, total, secondsLeft})
  armStallTimer(src)
}

export const updateUploadProgress = (src: string, update: UploadProgressUpdate) => {
  const progress = progressBySrc.get(src)
  if (!progress) return
  if (update.phase === 'sending') {
    if (progress.phase === 'starting' || progress.phase === 'sending') {
      sendProgress(src, progress, update.loaded, update.total)
    }
    return
  }
  if (progress.phase === update.phase) return
  clearStallTimer(src)
  setProgress(src, {...progress, phase: update.phase, secondsLeft: null})
}

export const setUploadFrame = (src: string, frame: File) => {
  const progress = progressBySrc.get(src)
  if (!progress || progress.frameSrc) return
  setProgress(src, {...progress, frameSrc: URL.createObjectURL(frame)})
}

export const handOffUploadFrame = (src: string, videoSrc: string) => {
  const progress = progressBySrc.get(src)
  if (!progress?.frameSrc) return
  localPosterByVideoSrc.set(videoSrc, progress.frameSrc)
  notify()
}

export const releaseLocalPoster = (videoSrc: string) => {
  const localPoster = localPosterByVideoSrc.get(videoSrc)
  if (!localPoster) return
  localPosterByVideoSrc.delete(videoSrc)
  URL.revokeObjectURL(localPoster)
  notify()
}

export const forgetUploadProgress = (src: string) => {
  const progress = progressBySrc.get(src)
  if (!progress) return
  const {frameSrc} = progress
  const isFramePoster = !!frameSrc && [...localPosterByVideoSrc.values()].includes(frameSrc)
  if (frameSrc && !isFramePoster) URL.revokeObjectURL(frameSrc)
  progressBySrc.delete(src)
  rateBySrc.delete(src)
  clearStallTimer(src)
  notify()
}
