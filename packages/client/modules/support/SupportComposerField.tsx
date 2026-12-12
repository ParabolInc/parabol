import type {Editor} from '@tiptap/react'
import {type DragEvent, type ReactNode, useEffect, useRef, useState} from 'react'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import uploadCommentAttachmentFiles from '../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import SupportComposerDropPanel from './SupportComposerDropPanel'

interface Props {
  editor: Editor
  label?: string
  attachments?: CommentAttachmentsConfig
  isLocked?: boolean
  children?: ReactNode
}

const getDraggedImageCount = ({items}: DataTransfer) =>
  Array.from(items).filter(({kind, type}) => kind === 'file' && /^(image\/|$)/.test(type)).length

const SupportComposerField = (props: Props) => {
  const {editor, label, attachments, isLocked = false, children} = props
  const [draggedImageCount, setDraggedImageCount] = useState(0)
  const dragDepthRef = useRef(0)
  useEffect(() => {
    if (label) editor.setOptions({editorProps: {attributes: {'aria-label': label}}})
  }, [editor, label])
  const isFileDrag = (e: DragEvent) => !!attachments && e.dataTransfer.types.includes('Files')
  const endDrag = () => {
    dragDepthRef.current = 0
    setDraggedImageCount(0)
  }
  const onDrop = (e: DragEvent) => {
    if (!attachments || e.defaultPrevented || !e.dataTransfer.files.length) return
    e.preventDefault()
    if (isLocked) return
    uploadCommentAttachmentFiles(editor, Array.from(e.dataTransfer.files), attachments.acceptsFiles)
  }
  return (
    <div
      className='relative flex items-end rounded-md border border-hairline-field bg-surface-input'
      onDragEnter={(e) => {
        if (!isFileDrag(e) || isLocked) return
        dragDepthRef.current++
        setDraggedImageCount(getDraggedImageCount(e.dataTransfer))
      }}
      onDragLeave={() => {
        if (dragDepthRef.current === 0) return
        dragDepthRef.current--
        if (dragDepthRef.current <= 0) endDrag()
      }}
      onDragOver={(e) => {
        if (!isFileDrag(e)) return
        e.preventDefault()
        if (isLocked) e.dataTransfer.dropEffect = 'none'
      }}
      onDropCapture={endDrag}
      onDrop={onDrop}
    >
      <TipTapEditor
        editor={editor}
        className='max-h-[min(15rem,40dvh)] min-w-0 grow overflow-auto px-3 py-3 text-fg-primary'
      />
      {children}
      {draggedImageCount > 0 && !isLocked && (
        <SupportComposerDropPanel imageCount={draggedImageCount} />
      )}
    </div>
  )
}

export default SupportComposerField
