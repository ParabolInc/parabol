import {compressImage, MAX_IMAGE_EDGE} from '../compressImage'
import isExpectedError from '../isExpectedError'
import loadSharp from '../loadSharp'

const makePng = async (width: number, height: number, background = '#4a7bd8') => {
  const sharp = await loadSharp()
  return sharp({create: {width, height, channels: 3, background}})
    .png()
    .toBuffer()
}

test('rejects a file sharp cannot decode as bad input, not as a server fault', async () => {
  const error = await compressImage(Buffer.from('not an image'), 'png').catch((e) => e)
  expect(error).toMatchObject({
    message: "Parabol can't read that image",
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(isExpectedError(error)).toBe(true)
})

test('shrinks an image wider than the longest edge it keeps, keeping its shape', async () => {
  const sharp = await loadSharp()
  const {buffer, extension} = await compressImage(await makePng(MAX_IMAGE_EDGE * 2, 200), 'png')
  expect(extension).toBe('avif')
  const {width, height} = await sharp(buffer).metadata()
  expect(width).toBe(MAX_IMAGE_EDGE)
  expect(height).toBe(100)
})

test('leaves a smaller image at its own size', async () => {
  const sharp = await loadSharp()
  const {buffer} = await compressImage(await makePng(640, 480), 'png')
  const {width, height} = await sharp(buffer).metadata()
  expect([width, height]).toEqual([640, 480])
})

test('shrinks an animated GIF to WebP that keeps every frame', async () => {
  const sharp = await loadSharp()
  // the GIF encoder merges identical frames, so each one gets its own color
  const frames = [
    await makePng(MAX_IMAGE_EDGE * 2, 200),
    await makePng(MAX_IMAGE_EDGE * 2, 200, '#d84a4a')
  ]
  const gif = await sharp(frames, {join: {animated: true}})
    .gif()
    .toBuffer()
  const {buffer, extension} = await compressImage(gif, 'gif')
  expect(extension).toBe('webp')
  const {width, pages, pageHeight} = await sharp(buffer, {animated: true}).metadata()
  expect([width, pageHeight, pages]).toEqual([MAX_IMAGE_EDGE, 100, 2])
})
