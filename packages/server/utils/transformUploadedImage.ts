import {GraphQLError} from 'graphql'
import {Logger} from './Logger'

// Decoding and re-encoding an image runs in native memory outside the JS heap: about 0.5 GiB for a 12 MP photo
// going to AVIF, and glibc keeps much of it after the image is done. A bulk import through the MCP server
// on 2026-12-01 had up to five uploads in flight on a server and left each one 0.4-0.7 GiB bigger until it
// restarted. Two at a time per server bounds that to about 1 GiB at the peak. Replayed through this limit,
// that import's uploads would have waited up to about 45 s on the busiest server; one at a time, 2 minutes
export const MAX_CONCURRENT_IMAGE_TRANSFORMS = 2
let running = 0
// each entry starts one waiting transform, in the order they arrived
const waiting: (() => void)[] = []

const takeSlot = () => {
  if (running < MAX_CONCURRENT_IMAGE_TRANSFORMS) {
    running++
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => waiting.push(resolve))
}

// a finished transform hands its slot straight to the next one waiting, so a newcomer can't jump the queue
const releaseSlot = () => {
  const next = waiting.shift()
  if (next) next()
  else running--
}

// sharp throws a plain Error for a file it can't decode, which is a problem with the image, not the server
const transformUploadedImage = async <T>(transform: () => Promise<T>) => {
  await takeSlot()
  try {
    return await transform()
  } catch (e) {
    Logger.warn("Couldn't read an uploaded image", e)
    throw new GraphQLError("Parabol can't read that image", {extensions: {code: 'BAD_USER_INPUT'}})
  } finally {
    releaseSlot()
  }
}

export default transformUploadedImage
