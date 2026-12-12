import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportInternalNoteRow_message$key} from '../../__generated__/SupportInternalNoteRow_message.graphql'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import DELETED_USER_NAME from './DELETED_USER_NAME'
import SupportInternalNoteFrame from './SupportInternalNoteFrame'

interface Props {
  message: SupportInternalNoteRow_message$key
}

const SupportInternalNoteRow = ({message: messageRef}: Props) => {
  const message = useFragment(
    graphql`
      fragment SupportInternalNoteRow_message on SupportMessage {
        content
        createdAt
        editedAt
        author {
          name
        }
      }
    `,
    messageRef
  )
  const {content, createdAt, editedAt, author} = message
  const {editor} = useTipTapCommentEditor(content, {readOnly: true})
  if (!editor) return null
  return (
    <div className='pr-4 pb-3 pl-13'>
      <SupportInternalNoteFrame
        authorName={author?.name ?? DELETED_USER_NAME}
        createdAt={createdAt}
        editedAt={editedAt ?? null}
      >
        <TipTapEditor editor={editor} className='text-fg-primary' />
      </SupportInternalNoteFrame>
    </div>
  )
}

export default SupportInternalNoteRow
