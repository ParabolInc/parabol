import sanitizeSVG from '@mattkrick/sanitize-svg'
import {GraphQLError} from 'graphql'
import mime from 'mime-types'

const validateAvatarUpload = async (
  contentType: string,
  buffer: Buffer
): Promise<[string, Buffer]> => {
  if (!contentType || !contentType.startsWith('image/')) {
    throw new GraphQLError('file must be an image', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const ext = mime.extension(contentType)
  if (!ext) {
    throw new GraphQLError(`unable to determine extension for ${contentType}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (ext === 'svg') {
    // happy-dom is megabytes of code, so the first SVG evaluates it instead of every server's startup
    const {Window} = await import(/* webpackMode: "eager" */ 'happy-dom')
    const localWindow = new Window()
    try {
      const safeBuffer = await sanitizeSVG(buffer, localWindow as any)
      if (!safeBuffer) {
        throw new GraphQLError(
          "That SVG has elements Parabol doesn't allow, like scripts or links",
          {extensions: {code: 'BAD_USER_INPUT'}}
        )
      }
      return [ext, safeBuffer as Buffer]
    } finally {
      localWindow.happyDOM.abort()
      localWindow.happyDOM.close()
    }
  }
  return [ext, buffer]
}

export default validateAvatarUpload
