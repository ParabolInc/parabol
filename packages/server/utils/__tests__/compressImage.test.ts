import {compressImage, MAX_IMAGE_EDGE} from '../compressImage'
import isExpectedError from '../isExpectedError'
import loadSharp from '../loadSharp'

const makePng = async (width: number, height: number) => {
  const sharp = await loadSharp()
  return sharp({create: {width, height, channels: 3, background: '#4a7bd8'}})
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
