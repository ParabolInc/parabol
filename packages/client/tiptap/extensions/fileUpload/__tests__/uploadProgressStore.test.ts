import {
  forgetUploadProgress,
  getLocalPoster,
  getUploadProgress,
  handOffUploadFrame,
  releaseLocalPoster,
  setUploadFrame,
  startUploadProgress,
  subscribeToUploadProgress,
  updateUploadProgress
} from '../uploadProgressStore'

const SRC = 'blob:https://parabol.test/upload'
const MB = 1_000_000
const TOTAL = 100 * MB
const listener = jest.fn()
let unsubscribe: () => void

const sendAt = async (ms: number, loaded: number) => {
  await jest.advanceTimersByTimeAsync(ms)
  updateUploadProgress(SRC, {phase: 'sending', loaded, total: TOTAL})
}

const sendSteadily = async (untilMs: number) => {
  for (let now = 250; now <= untilMs; now += 250) await sendAt(250, (now / 1000) * MB)
}

beforeEach(() => {
  jest.useFakeTimers()
  listener.mockClear()
  unsubscribe = subscribeToUploadProgress(listener)
  startUploadProgress(SRC, {phase: 'starting', total: TOTAL, cancel: jest.fn()})
})

afterEach(() => {
  forgetUploadProgress(SRC)
  unsubscribe()
  jest.useRealTimers()
  jest.restoreAllMocks()
})

test('the first bytes move a starting upload to sending', async () => {
  await sendAt(0, MB)
  expect(getUploadProgress(SRC)).toMatchObject({phase: 'sending', loaded: MB, secondsLeft: null})
})

test('progress events closer than a quarter second apart do not re-render', async () => {
  await sendAt(0, 0)
  listener.mockClear()
  await sendAt(100, MB)
  await sendAt(100, 2 * MB)
  expect(listener).not.toHaveBeenCalled()
  expect(getUploadProgress(SRC)!.loaded).toBe(0)
  await sendAt(50, 3 * MB)
  expect(listener).toHaveBeenCalledTimes(1)
  expect(getUploadProgress(SRC)!.loaded).toBe(3 * MB)
})

test('time left appears after a second and a half of sending', async () => {
  await sendAt(0, 0)
  await sendSteadily(1250)
  expect(getUploadProgress(SRC)!.secondsLeft).toBeNull()
  await sendAt(250, 1.5 * MB)
  expect(getUploadProgress(SRC)!.secondsLeft).toBeCloseTo(98.5)
})

test('time left is hidden when no bytes move for three seconds, and comes back when they do', async () => {
  await sendAt(0, 0)
  await sendSteadily(2000)
  expect(getUploadProgress(SRC)!.secondsLeft).not.toBeNull()
  await jest.advanceTimersByTimeAsync(2999)
  expect(getUploadProgress(SRC)!.secondsLeft).not.toBeNull()
  listener.mockClear()
  await jest.advanceTimersByTimeAsync(1)
  expect(getUploadProgress(SRC)!.secondsLeft).toBeNull()
  expect(listener).toHaveBeenCalledTimes(1)
  await sendAt(0, 3 * MB)
  expect(getUploadProgress(SRC)!.secondsLeft).not.toBeNull()
})

test('a late progress event after finishing is ignored', async () => {
  await sendAt(0, MB)
  updateUploadProgress(SRC, {phase: 'finishing'})
  await sendAt(300, 2 * MB)
  expect(getUploadProgress(SRC)).toMatchObject({phase: 'finishing', loaded: MB, secondsLeft: null})
})

test('an upload that falls back to GraphQL drops its time left and takes no more byte counts', async () => {
  await sendAt(0, 0)
  await sendSteadily(2000)
  updateUploadProgress(SRC, {phase: 'uploading'})
  expect(getUploadProgress(SRC)).toMatchObject({phase: 'uploading', secondsLeft: null})
  await sendAt(300, 3 * MB)
  expect(getUploadProgress(SRC)!.phase).toBe('uploading')
})

test('a forgotten upload stops its stall timer and frees its frame, unless the player still shows it', async () => {
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://parabol.test/frame')
  const revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  setUploadFrame(SRC, new File(['jpeg'], 'frame.jpg', {type: 'image/jpeg'}))
  await sendAt(0, 0)
  await sendSteadily(2000)
  handOffUploadFrame(SRC, '/assets/clip.mp4')
  forgetUploadProgress(SRC)
  expect(getUploadProgress(SRC)).toBeUndefined()
  expect(revokeObjectURL).not.toHaveBeenCalled()
  expect(getLocalPoster('/assets/clip.mp4')).toBe('blob:https://parabol.test/frame')
  expect(jest.getTimerCount()).toBe(0)
  releaseLocalPoster('/assets/clip.mp4')
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:https://parabol.test/frame')
  expect(getLocalPoster('/assets/clip.mp4')).toBeUndefined()
})
