// The file's URL is decoded again to find the file, so an escape that is left in a segment
// counts as its character. Spaces at the end of the URL are dropped
const EMPTY_OR_DOTS = /^(\.|%2e){0,2} *$/i
// biome-ignore lint/suspicious/noControlCharactersInRegex: these are the characters to refuse
const UNSAFE_CHARACTER = /[\\/?#\u0000-\u001f\u007f]|%([01][\da-f]|2[3f]|3f|5c|7f)/i

const isPlainSegment = (segment: string) =>
  !EMPTY_OR_DOTS.test(segment) && !UNSAFE_CHARACTER.test(segment)

const decodePlainPathSegments = (rawPath: string) => {
  try {
    const segments = rawPath.split('/').map(decodeURIComponent)
    return segments.every(isPlainSegment) ? segments : null
  } catch {
    return null
  }
}

export default decodePlainPathSegments
