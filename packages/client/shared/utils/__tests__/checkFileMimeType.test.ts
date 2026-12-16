import {checkFileMimeType} from '../checkFileMimeType'

const webmHeader = new Uint8Array([
  0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d
])

test('a webm video is accepted as video/webm', () => {
  expect(checkFileMimeType(webmHeader, 'video/webm')).toBeUndefined()
})

test('a webm recording is accepted as audio/webm', () => {
  expect(checkFileMimeType(webmHeader, 'audio/webm')).toBeUndefined()
})

test('a matroska file is still accepted as video/x-matroska', () => {
  expect(checkFileMimeType(webmHeader, 'video/x-matroska')).toBeUndefined()
})

test('a webm file declared with a made-up type that ends in /webm is refused', () => {
  expect(checkFileMimeType(webmHeader, 'application/x-msdownload;x=/webm')).toBe(
    'Expected application/x-msdownload;x=/webm but received mkv. Is the file extension correct?'
  )
})

test('a webm file declared as an image is refused', () => {
  expect(checkFileMimeType(webmHeader, 'image/png')).toBe(
    'Expected image/png but received mkv. Is the file extension correct?'
  )
})
