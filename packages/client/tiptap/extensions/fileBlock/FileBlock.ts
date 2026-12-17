import {ReactNodeViewRenderer} from '@tiptap/react'
import {FileBlockBase} from '../../../shared/tiptap/extensions/FileBlockBase'
import {FileBlockView} from './FileBlockView'

const isVideoMouseDown = (event: Event) =>
  event.type === 'mousedown' && event.target instanceof HTMLVideoElement

export const FileBlock = FileBlockBase.extend({
  addKeyboardShortcuts(this) {
    return {
      Enter: ({editor}) => {
        if (editor.isActive('fileBlock')) {
          editor.emit('enter', {editor})
          return true
        }
        return false
      }
    }
  },
  addNodeView() {
    // By convention, components rendered here are named with a *View suffix
    const renderer = ReactNodeViewRenderer(FileBlockView, {
      className: 'group'
    })
    return (props) => {
      const nodeView = renderer(props)
      const stopEvent = nodeView.stopEvent?.bind(nodeView)
      // ProseMirror makes a draggable node's DOM draggable on mousedown, so a drag along the seek bar would move the block
      nodeView.stopEvent = (event: Event) => isVideoMouseDown(event) || !!stopEvent?.(event)
      return nodeView
    }
  }
})

export default FileBlock
