import {GraphQLError} from 'graphql'
import {Logger} from './Logger'

// Decoding and re-encoding an image runs in native memory outside the JS heap: about 0.5 GiB for a 12 MP photo
// going to AVIF, and glibc keeps much of it after the image is done. A bulk import through the MCP server
// on 2026-12-01 had up to five uploads in flight on a server and left each one 0.4-0.7 GiB bigger until it
// restarted. One at a time per server bounds that, at the cost of a queue: replayed through it, that import's
// uploads would have waited up to about 2 minutes on the busiest server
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
  // settle to nothing, so the queue doesn't hold the last image's output in memory until the next upload
  lastTransform = result.then(
    () => {},
    () => {}
  )
  return result
}

export default transformUploadedImage
