import type {Editor} from '@tiptap/react'
import type {CommentAttachmentsConfig} from '../../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import getSupportAttachmentHint, {
  type ComposerAttachmentState
} from '../../support/getSupportAttachmentHint'
import SupportAttachFileButton from '../../support/SupportAttachFileButton'
import SupportComposerField from '../../support/SupportComposerField'
import SupportHeldSendStatus from '../../support/SupportHeldSendStatus'
import type {HeldSupportSendState} from '../../support/useHeldSupportSend'

interface Props {
  editor: Editor
  attachments: CommentAttachmentsConfig
  isLocked: boolean
  heldSend: HeldSupportSendState
  attachmentState: ComposerAttachmentState
}

const NewSupportThreadMessageField = (props: Props) => {
  const {editor, attachments, isLocked, heldSend, attachmentState} = props
  return (
    <div className='flex flex-col'>
      <SupportComposerField
        editor={editor}
        label='Message'
        attachments={attachments}
        isLocked={isLocked}
      >
        <SupportAttachFileButton editor={editor} disabled={isLocked} />
      </SupportComposerField>
      <SupportHeldSendStatus heldSend={heldSend} hint={getSupportAttachmentHint(attachmentState)} />
    </div>
  )
}

export default NewSupportThreadMessageField
