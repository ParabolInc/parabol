import {compressImage} from '../compressImage'
import isExpectedError from '../isExpectedError'

test('rejects a file sharp cannot decode as bad input, not as a server fault', async () => {
  const error = await compressImage(Buffer.from('not an image'), 'png').catch((e) => e)
  expect(error).toMatchObject({
    message: "Parabol can't read that image",
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(isExpectedError(error)).toBe(true)
})
