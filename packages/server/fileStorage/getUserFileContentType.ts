import mime from 'mime-types'

const GENERIC_TYPE = 'application/octet-stream'

const PAGE_AND_SCRIPT_TYPES = [
  /^text\/html$/,
  /^(text|application)\/xml$/,
  /\+xml$/,
  /^(text|application)\/(x-)?(java|ecma)script$/
]

// Only Parabol writes here, and an <img> shows its SVG illustrations only if they keep their type
const ILLUSTRATIONS_PATH = 'Organization/aGhostOrg/template/'

const getUserFileContentType = (partialPath: string) => {
  const contentType = mime.lookup(partialPath) || GENERIC_TYPE
  if (partialPath.startsWith(ILLUSTRATIONS_PATH)) return contentType
  return PAGE_AND_SCRIPT_TYPES.some((type) => type.test(contentType)) ? GENERIC_TYPE : contentType
}

export default getUserFileContentType
