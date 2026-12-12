import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportInternalNoteRow_message$key} from '../../__generated__/SupportInternalNoteRow_message.graphql'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import DELETED_USER_NAME from './DELETED_USER_NAME'
import SupportInternalNoteFrame from './SupportInternalNoteFrame'
import SupportMessageActions from './SupportMessageActions'
import SupportMessageEditHint from './SupportMessageEditHint'
import useSupportMessageEditing from './useSupportMessageEditing'

interface Props {
  message: SupportInternalNoteRow_message$key
  editableAuthorId?: string
}

const SupportInternalNoteRow = ({message: messageRef, editableAuthorId}: Props) => {
  const message = useFragment(
    graphql`
      fragment SupportInternalNoteRow_message on SupportMessage {
        id
        content
        createdAt
        editedAt
        author {
          userId
          name
        }
      }
    `,
    messageRef
  )
  const {id: messageId, content, createdAt, editedAt, author} = message
  const canEdit = !!editableAuthorId && author?.userId === editableAuthorId
  const {editor, isEditing, startEditing, error} = useSupportMessageEditing({
    messageId,
    content,
    canEdit
  })
  if (!editor) return null
  return (
    <div className='group relative pr-4 pb-3 pl-13'>
      <SupportInternalNoteFrame
        authorName={author?.name ?? DELETED_USER_NAME}
        createdAt={createdAt}
        editedAt={editedAt ?? null}
      >
        <TipTapEditor editor={editor} className='text-fg-primary' />
        {isEditing && <SupportMessageEditHint error={error} />}
      </SupportInternalNoteFrame>
      {canEdit && !isEditing && (
        <SupportMessageActions onEdit={startEditing} className='absolute top-1.5 right-6' />
      )}
    </div>
  )
}

export default SupportInternalNoteRow
