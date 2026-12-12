import type {Editor} from '@tiptap/react'
import {type ChangeEvent, useRef} from 'react'
import {AttachFile} from '~/ui/icons'
import uploadCommentAttachmentFiles from '../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {Button} from '../../ui/Button/Button'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'

const LABEL = 'Attach a file'

interface Props {
  editor: Editor
  disabled?: boolean
}

const SupportAttachFileButton = ({editor, disabled = false}: Props) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const pickedFiles = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (disabled || pickedFiles.length === 0) return
    uploadCommentAttachmentFiles(editor, pickedFiles, true)
    editor.commands.focus()
  }
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant='flat'
            shape='icon'
            aria-label={LABEL}
            disabled={disabled}
            className='my-2 size-8 text-fg-secondary'
            onClick={() => inputRef.current?.click()}
          >
            <AttachFile className='size-5' />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{LABEL}</TooltipContent>
      </Tooltip>
      <input ref={inputRef} type='file' multiple hidden onChange={onChange} />
    </>
  )
}

export default SupportAttachFileButton
