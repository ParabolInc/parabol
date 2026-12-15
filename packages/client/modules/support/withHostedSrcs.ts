import type {JSONContent} from '@tiptap/core'
import {getUpload} from '../../tiptap/extensions/fileUpload/uploadRegistry'
import mapAttachmentNodes from './mapAttachmentNodes'

const withHostedSrcs = (contentJSON: JSONContent) =>
  mapAttachmentNodes(contentJSON, (attachment) => {
    const hostedUrl = getUpload(attachment.attrs?.src)?.hostedUrl
    return hostedUrl ? {...attachment, attrs: {...attachment.attrs, src: hostedUrl}} : attachment
  })

export default withHostedSrcs
