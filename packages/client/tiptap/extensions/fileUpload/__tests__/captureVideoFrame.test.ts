import '../../__tests__/installHappyDom'
import {captureVideoFrame} from '../captureVideoFrame'

const drawImage = jest.fn()
let frameBlob: Blob | null
let createdVideo: HTMLVideoElement | undefined

const videoFile = new File(['frames'], 'sprint demo.mp4', {type: 'video/mp4'})

const setVideoShape = (video: HTMLVideoElement, width: number, height: number) => {
  Object.defineProperty(video, 'videoWidth', {value: width})
  Object.defineProperty(video, 'videoHeight', {value: height})
  Object.defineProperty(video, 'duration', {value: 30})
}

beforeEach(() => {
  jest.useFakeTimers()
  drawImage.mockClear()
  frameBlob = new Blob(['jpeg'], {type: 'image/jpeg'})
  createdVideo = undefined
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://parabol.test/frame-source')
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const canvas = {
    width: 0,
    height: 0,
    toBlob: (callback: (blob: Blob | null) => void) => callback(frameBlob),
    getContext: () => ({canvas, drawImage})
  }
  const createElement = document.createElement.bind(document)
  jest.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
    if (tagName === 'canvas') return canvas as unknown as HTMLCanvasElement
    const element = createElement(tagName)
    if (tagName === 'video') createdVideo = element as HTMLVideoElement
    return element
  })
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

test('a frame a second in becomes a jpeg poster, with the video’s shape', async () => {
  const capture = captureVideoFrame(videoFile)
  const video = createdVideo!
  expect(video.muted).toBe(true)
  setVideoShape(video, 1080, 1920)
  video.dispatchEvent(new Event('loadedmetadata'))
  expect(video.currentTime).toBe(1)
  video.dispatchEvent(new Event('seeked'))
  const frame = await capture
  expect(frame!.aspectRatio).toBe(0.5625)
  expect(frame!.image.type).toBe('image/jpeg')
  expect(frame!.image.name).toBe('sprint demo-poster.jpg')
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 720, 1280)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:https://parabol.test/frame-source')
})

test('a large video is scaled down to 1280 pixels on its longer side', async () => {
  const capture = captureVideoFrame(videoFile)
  setVideoShape(createdVideo!, 3840, 2160)
  createdVideo!.dispatchEvent(new Event('seeked'))
  expect((await capture)!.aspectRatio).toBe(1.7778)
  expect(drawImage).toHaveBeenCalledWith(createdVideo, 0, 0, 1280, 720)
})

test('a video the browser cannot decode gives no frame', async () => {
  const capture = captureVideoFrame(videoFile)
  createdVideo!.dispatchEvent(new Event('error'))
  expect(await capture).toBeNull()
  expect(URL.revokeObjectURL).toHaveBeenCalled()
})

test('a frame the browser cannot encode gives no frame', async () => {
  frameBlob = null
  const capture = captureVideoFrame(videoFile)
  setVideoShape(createdVideo!, 640, 480)
  createdVideo!.dispatchEvent(new Event('seeked'))
  expect(await capture).toBeNull()
})

test('a video that never loads gives up with no frame', async () => {
  const capture = captureVideoFrame(videoFile)
  jest.advanceTimersByTime(10_000)
  expect(await capture).toBeNull()
})
