import type {Editor} from '@tiptap/react'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import {cn} from '../../ui/cn'
import SupportMessageEditHint from './SupportMessageEditHint'

interface Props {
  editor: Editor
  isEditing: boolean
  error: string | null
}

const SupportMessageEditableContent = ({editor, isEditing, error}: Props) => {
  return (
    <>
      <TipTapEditor
        editor={editor}
        className={cn(
          'text-fg-primary',
          isEditing &&
            '-mx-[9px] rounded-md border border-hairline-field bg-surface-card px-2 py-1 focus-within:border-accent'
        )}
      />
      {isEditing && <SupportMessageEditHint error={error} />}
    </>
  )
}

export default SupportMessageEditableContent
