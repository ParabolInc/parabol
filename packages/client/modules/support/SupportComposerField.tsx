import type {Editor} from '@tiptap/react'
import {type ReactNode, useEffect} from 'react'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'

interface Props {
  editor: Editor
  label?: string
  children?: ReactNode
}

const SupportComposerField = ({editor, label, children}: Props) => {
  useEffect(() => {
    if (label) editor.setOptions({editorProps: {attributes: {'aria-label': label}}})
  }, [editor, label])
  return (
    <div className='flex items-end rounded-md border border-hairline-field bg-surface-input'>
      <TipTapEditor
        editor={editor}
        className='max-h-[min(15rem,40dvh)] min-w-0 grow overflow-auto px-3 py-3 text-fg-primary'
      />
      {children}
    </div>
  )
}

export default SupportComposerField
