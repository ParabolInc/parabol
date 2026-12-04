import {GraphQLError} from 'graphql'
import {Logger} from './Logger'

// Decoding and re-encoding an image runs in native memory outside the JS heap: about 0.5 GiB for a 12 MP photo
// going to AVIF, and glibc keeps much of it after the image is done. A bulk import through the MCP server
// on 2026-12-01 ran several at once on every server and left each one 0.4-0.7 GiB bigger until it restarted.
// One at a time per server bounds that. A queued upload waits, but no longer than it would have run alongside
let lastTransform: Promise<unknown> = Promise.resolve()

// sharp throws a plain Error for a file it can't decode, which is a problem with the image, not the server
const transformUploadedImage = <T>(transform: () => Promise<T>) => {
  const result = lastTransform.then(async () => {
    try {
      return await transform()
    } catch (e) {
      Logger.warn("Couldn't read an uploaded image", e)
      throw new GraphQLError("Parabol can't read that image", {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
  })
  lastTransform = result.catch(() => {})
  return result
}

export default transformUploadedImage
