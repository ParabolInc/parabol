import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportMessageRow_message$key} from '../../__generated__/SupportMessageRow_message.graphql'
import ThreadedAvatarColumn from '../../components/ThreadedAvatarColumn'
import ThreadedItemWrapper from '../../components/ThreadedItemWrapper'
import deletedAvatar from '../../styles/theme/images/deleted-avatar-placeholder.svg'
import DELETED_USER_NAME from './DELETED_USER_NAME'
import formatSupportMessageTime from './formatSupportMessageTime'
import SupportMessageActions from './SupportMessageActions'
import SupportMessageEditableContent from './SupportMessageEditableContent'
import SupportMessageEditedLabel from './SupportMessageEditedLabel'
import useSupportMessageEditing from './useSupportMessageEditing'

interface Props {
  message: SupportMessageRow_message$key
  threadId: string
  viewerId?: string
  editableAuthorId?: string
}

const SupportMessageRow = ({message: messageRef, threadId, viewerId, editableAuthorId}: Props) => {
  const message = useFragment(
    graphql`
      fragment SupportMessageRow_message on SupportMessage {
        id
        content
        createdAt
        editedAt
        author {
          userId
          name
          picture
          isStaff
        }
      }
    `,
    messageRef
  )
  const {id: messageId, content, createdAt, editedAt, author} = message
  const canEdit = !!editableAuthorId && author?.userId === editableAuthorId
  const {editor, isEditing, startEditing, error, actionsTriggerRef} = useSupportMessageEditing({
    messageId,
    content,
    canEdit,
    attachments: {
      assetScope: 'Support',
      scopeKey: threadId,
      highestTier: 'starter',
      acceptsFiles: true
    }
  })
  const isViewerAuthor = !!viewerId && author?.userId === viewerId
  if (!editor) return null
  return (
    <ThreadedItemWrapper isReply={false} className='group relative'>
      <ThreadedAvatarColumn isReply={false} picture={author?.picture ?? deletedAvatar} />
      <div className='flex min-w-0 flex-1 flex-col pr-4 pb-3'>
        <div className='flex flex-wrap items-center gap-2 pt-1 text-sm'>
          <span className='font-semibold text-fg-primary'>
            {isViewerAuthor ? 'You' : (author?.name ?? DELETED_USER_NAME)}
          </span>
          {author?.isStaff && (
            <span className='rounded-sm border border-hairline px-1 text-fg-secondary text-xs'>
              Parabol
            </span>
          )}
          <span className='text-fg-secondary text-xs'>
            {formatSupportMessageTime(createdAt)}
            <SupportMessageEditedLabel editedAt={editedAt ?? null} />
          </span>
        </div>
        <SupportMessageEditableContent editor={editor} isEditing={isEditing} error={error} />
      </div>
      {canEdit && !isEditing && (
        <SupportMessageActions
          onEdit={startEditing}
          triggerRef={actionsTriggerRef}
          className='absolute top-0 right-4'
        />
      )}
    </ThreadedItemWrapper>
  )
}

export default SupportMessageRow
