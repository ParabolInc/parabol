import type {JSONContent} from '@tiptap/core'
import getAttachmentNodes from './getAttachmentNodes'

const getLocalAttachmentSrcs = (content: JSONContent) =>
  getAttachmentNodes(content)
    .map(({attrs}) => attrs?.src)
    .filter((src): src is string => typeof src === 'string' && src.startsWith('blob:'))

export default getLocalAttachmentSrcs
