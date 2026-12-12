import type {JSONContent} from '@tiptap/core'
import appOrigin from '../../appOrigin'

export const supportAssetSrc = (assetPath: string) => `${appOrigin}${assetPath}`

export const imageNode = (src: string): JSONContent => ({type: 'imageBlock', attrs: {src}})

export const fileNode = (src: string, name: string): JSONContent => ({
  type: 'fileBlock',
  attrs: {src, name, size: 5, fileType: 'application/pdf'}
})

export const textParagraph = (text: string): JSONContent => ({
  type: 'paragraph',
  content: [{type: 'text', text}]
})

export const docOf = (...nodes: JSONContent[]) => JSON.stringify({type: 'doc', content: nodes})
