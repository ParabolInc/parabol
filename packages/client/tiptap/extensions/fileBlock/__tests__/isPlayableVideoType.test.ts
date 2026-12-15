import {happyWindow} from '../../__tests__/installHappyDom'
import {isPlayableVideoType} from '../isPlayableVideoType'

beforeEach(() => {
  jest
    .spyOn(happyWindow.HTMLMediaElement.prototype, 'canPlayType')
    .mockImplementation((type: string) =>
      type === 'video/mp4' ? 'maybe' : type === 'audio/mpeg' ? 'probably' : ''
    )
})

afterEach(() => jest.restoreAllMocks())

test('a video type the browser says it may play is playable', () => {
  expect(isPlayableVideoType('video/mp4')).toBe(true)
})

test('a video type the browser cannot play is not', () => {
  expect(isPlayableVideoType('video/x-msvideo')).toBe(false)
})

test('audio and other files are never shown as video, even when the browser can play them', () => {
  expect(isPlayableVideoType('audio/mpeg')).toBe(false)
  expect(isPlayableVideoType('')).toBe(false)
})
