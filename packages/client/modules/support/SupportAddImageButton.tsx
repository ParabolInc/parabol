import * as Popover from '@radix-ui/react-popover'
import type {Editor, EditorEvents} from '@tiptap/react'
import {useEffect, useState} from 'react'
import {Image as ImageIcon} from '~/ui/icons'
import getInsertedAttachmentSrcs from '../../tiptap/extensions/attachments/getInsertedAttachmentSrcs'
import moveSelectionPastAttachment from '../../tiptap/extensions/attachments/moveSelectionPastAttachment'
import {FileSelector} from '../../tiptap/extensions/fileUpload/FileSelector'
import {Button} from '../../ui/Button/Button'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'

const LABEL = 'Add an image'

interface Props {
  editor: Editor
  disabled?: boolean
}

const SupportAddImageButton = ({editor, disabled = false}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const onOpenChange = (willOpen: boolean) => {
    if (willOpen) moveSelectionPastAttachment(editor)
    setIsOpen(willOpen)
  }
  useEffect(() => {
    if (!isOpen) return
    const closeOnAddedAttachment = ({
      transaction,
      appendedTransactions
    }: EditorEvents['update']) => {
      if (getInsertedAttachmentSrcs([transaction, ...appendedTransactions]).size > 0) {
        setIsOpen(false)
      }
    }
    editor.on('update', closeOnAddedAttachment)
    return () => {
      editor.off('update', closeOnAddedAttachment)
    }
  }, [editor, isOpen])
  return (
    <Tooltip>
      <Popover.Root open={isOpen} onOpenChange={onOpenChange}>
        <Popover.Trigger asChild>
          <TooltipTrigger asChild>
            <Button
              variant='flat'
              shape='icon'
              aria-label={LABEL}
              disabled={disabled}
              className='my-2 size-8 text-fg-secondary'
            >
              <ImageIcon className='size-5' />
            </Button>
          </TooltipTrigger>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label={LABEL}
            align='end'
            side='top'
            sideOffset={4}
            collisionPadding={8}
            className='z-30 flex max-h-(--radix-popper-available-height) max-w-(--radix-popover-content-available-width) flex-col overflow-hidden'
            onCloseAutoFocus={(e) => {
              e.preventDefault()
              editor.commands.focus()
            }}
          >
            <FileSelector editor={editor} targetType='image' />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <TooltipContent>{LABEL}</TooltipContent>
    </Tooltip>
  )
}

export default SupportAddImageButton
