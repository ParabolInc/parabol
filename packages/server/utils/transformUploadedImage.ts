import {GraphQLError} from 'graphql'
import {Logger} from './Logger'

// sharp throws a plain Error for a file it can't decode, which is a problem with the image, not the server
const transformUploadedImage = async <T>(transform: () => Promise<T>) => {
  try {
    return await transform()
  } catch (e) {
    Logger.warn("Couldn't read an uploaded image", e)
    throw new GraphQLError("Parabol can't read that image", {extensions: {code: 'BAD_USER_INPUT'}})
  }
}

export default transformUploadedImage
