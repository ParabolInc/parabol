import '../../__tests__/installHappyDom'
import {isLocalEmbedSource as isLocalEmbedSourceReal} from '../localEmbedSources'
import {getEmbedPhase} from '../useEmbedNewUserAsset'

jest.mock('../localEmbedSources', () => ({isLocalEmbedSource: jest.fn(() => false)}))

const isLocalEmbedSource = jest.mocked(isLocalEmbedSourceReal)
const scopeKey = 'supportThread:abc'

beforeEach(() => isLocalEmbedSource.mockReturnValue(false))

test('a local upload, an inline image, a hosted asset and a link each get their own phase', () => {
  expect(getEmbedPhase('blob:https://localhost:3000/1', scopeKey, 'Support')).toBe('uploading')
  expect(getEmbedPhase('data:image/png;base64,AA==', scopeKey, 'Support')).toBe('inline')
  expect(
    getEmbedPhase(`${window.location.origin}/assets/Support/abc/assets/x.avif`, scopeKey, 'Support')
  ).toBe('hosted')
  expect(
    getEmbedPhase(
      `${window.location.origin}/assets/Support/abc/assets/x.avif`,
      scopeKey,
      'SupportNote'
    )
  ).not.toBe('hosted')
  expect(getEmbedPhase('https://example.com/x.png', scopeKey, 'Support')).toBe('external')
})

test('a link this user added is still to be copied into the thread folder', () => {
  isLocalEmbedSource.mockImplementation((src) => src === 'https://example.com/x.png')
  expect(getEmbedPhase('https://example.com/x.png', scopeKey, 'Support')).toBe('adding')
})

test("a support note image in the thread's note folder is hosted", () => {
  expect(
    getEmbedPhase(
      `${window.location.origin}/assets/SupportNote/abc/assets/x.avif`,
      scopeKey,
      'SupportNote'
    )
  ).toBe('hosted')
})

test("another thread's folder whose code starts the same is not hosted", () => {
  expect(
    getEmbedPhase(
      `${window.location.origin}/assets/Support/abcd/assets/x.avif`,
      scopeKey,
      'Support'
    )
  ).not.toBe('hosted')
})

test('a page asset is decoded from the page id as before', () => {
  expect(
    getEmbedPhase(`${window.location.origin}/assets/Page/12/assets/x.avif`, 'page:12', 'Page')
  ).toBe('hosted')
})

test("an image in the sender's own folder is hosted, though the browser escapes a character of the user id", () => {
  const userId = 'local|W8viVT3b2w'
  const folder = `${window.location.origin}/assets/User`
  expect(getEmbedPhase(`${folder}/local%7CW8viVT3b2w/assets/x.avif`, userId, 'User')).toBe('hosted')
  expect(getEmbedPhase(`${folder}/local|W8viVT3b2w/assets/x.avif`, userId, 'User')).toBe('hosted')
  expect(getEmbedPhase(`${folder}/local%7CW8viVT3b2wX/assets/x.avif`, userId, 'User')).not.toBe(
    'hosted'
  )
})
