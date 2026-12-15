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

interface DraggedFiles {
  imageCount: number
  hasOtherFiles: boolean
}

const NO_DRAGGED_FILES: DraggedFiles = {imageCount: 0, hasOtherFiles: false}

const getDraggedFiles = ({items}: DataTransfer, acceptsFiles: boolean): DraggedFiles => {
  const draggedTypes = Array.from(items)
    .filter(({kind}) => kind === 'file')
    .map(({type}) => type)
  if (acceptsFiles && draggedTypes.some((type) => !type.startsWith('image/'))) {
    return {imageCount: 0, hasOtherFiles: true}
  }
  const imageCount = draggedTypes.filter((type) => /^(image\/|$)/.test(type)).length
  return {imageCount, hasOtherFiles: false}
}

const SupportComposerField = (props: Props) => {
  const {editor, label, attachments, isLocked = false, children} = props
  const [draggedFiles, setDraggedFiles] = useState(NO_DRAGGED_FILES)
  const dragDepthRef = useRef(0)
  useEffect(() => {
    if (label) editor.setOptions({editorProps: {attributes: {'aria-label': label}}})
  }, [editor, label])
  const isFileDrag = (e: DragEvent) => !!attachments && e.dataTransfer.types.includes('Files')
  const endDrag = () => {
    dragDepthRef.current = 0
    setDraggedFiles(NO_DRAGGED_FILES)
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
        if (!attachments || !isFileDrag(e) || isLocked) return
        dragDepthRef.current++
        setDraggedFiles(getDraggedFiles(e.dataTransfer, attachments.acceptsFiles))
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
      {attachments && (draggedFiles.imageCount > 0 || draggedFiles.hasOtherFiles) && !isLocked && (
        <SupportComposerDropPanel
          imageCount={draggedFiles.imageCount}
          hasOtherFiles={draggedFiles.hasOtherFiles}
          highestTier={attachments.highestTier}
        />
      )}
    </div>
  )
}

export default SupportComposerField
