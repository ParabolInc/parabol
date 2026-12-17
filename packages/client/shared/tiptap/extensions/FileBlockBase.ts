import {mergeAttributes} from '@tiptap/core'
import {Node} from '@tiptap/react'
export type FileBlockAttrs = {
  src: string
  name: string
  size: number
  fileType: string
  poster?: string | null
  aspectRatio?: number | null
  displayMode?: 'card' | null
}

const parseAspectRatio = (element: HTMLElement) => {
  const aspectRatio = Number(element.getAttribute('data-aspect-ratio'))
  return Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : null
}

export const FileBlockBase = Node.create({
  name: 'fileBlock',

  isolating: true,

  defining: true,

  group: 'block',

  draggable: true,

  selectable: true,

  inline: false,
  addAttributes() {
    return {
      src: {
        default: '',
        parseHTML: (element) => element.getAttribute('src'),
        renderHTML: (attributes) => ({
          src: attributes.src
        })
      },
      fileType: {
        // mime type that comes from either the uploaded extension or based on the leading magic bytes
        default: '',
        parseHTML: (element) => element.getAttribute('data-file-type'),
        renderHTML: (attributes) => ({
          'data-file-type': attributes.fileType
        })
      },
      name: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-name'),
        renderHTML: (attributes) => ({
          'data-name': attributes.name
        })
      },
      size: {
        default: 0,
        parseHTML: (element) => element.getAttribute('data-size'),
        renderHTML: (attributes) => ({
          'data-size': attributes.size
        })
      },
      poster: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-poster'),
        renderHTML: (attributes) => (attributes.poster ? {'data-poster': attributes.poster} : {})
      },
      aspectRatio: {
        default: null,
        parseHTML: parseAspectRatio,
        renderHTML: (attributes) =>
          attributes.aspectRatio ? {'data-aspect-ratio': attributes.aspectRatio} : {}
      },
      displayMode: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute('data-display-mode') === 'card' ? 'card' : null,
        renderHTML: (attributes) =>
          attributes.displayMode ? {'data-display-mode': attributes.displayMode} : {}
      }
    }
  },

  parseHTML() {
    return [
      {
        tag: `div[data-type="${this.name}"]`
      }
    ]
  },

  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-type': this.name})]
  },

  renderMarkdown(node) {
    const {name, src} = node.attrs as FileBlockAttrs
    if (!src) return ''
    const label = (name || src).replace(/[[\]\\]/g, '\\$&')
    return `[${label}](${src})`
  }
})
