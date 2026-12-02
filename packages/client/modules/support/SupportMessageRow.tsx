import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportMessageRow_message$key} from '../../__generated__/SupportMessageRow_message.graphql'
import ThreadedAvatarColumn from '../../components/ThreadedAvatarColumn'
import ThreadedItemWrapper from '../../components/ThreadedItemWrapper'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import deletedAvatar from '../../styles/theme/images/deleted-avatar-placeholder.svg'
import {DELETED_USER_NAME} from '../admin/support/getSupportThreadPerson'
import formatSupportMessageTime from './formatSupportMessageTime'

interface Props {
  message: SupportMessageRow_message$key
}

const SupportMessageRow = ({message: messageRef}: Props) => {
  const message = useFragment(
    graphql`
      fragment SupportMessageRow_message on SupportMessage {
        content
        createdAt
        isInternal
        author {
          name
          picture
          isStaff
        }
      }
    `,
    messageRef
  )
  const {content, createdAt, isInternal, author} = message
  const {editor} = useTipTapCommentEditor(content, {readOnly: true})
  if (!editor) return null
  return (
    <ThreadedItemWrapper isReply={false}>
      <ThreadedAvatarColumn isReply={false} picture={author?.picture ?? deletedAvatar} />
      <div className='flex min-w-0 flex-1 flex-col pr-4 pb-3'>
        <div className='flex flex-wrap items-center gap-2 pt-1 text-sm'>
          <span className='font-semibold text-fg-primary'>{author?.name ?? DELETED_USER_NAME}</span>
          {author?.isStaff && (
            <span className='rounded-sm border border-hairline px-1 text-fg-secondary text-xs'>
              Parabol
            </span>
          )}
          {isInternal && (
            <span className='font-semibold text-fg-secondary text-xs'>Internal note</span>
          )}
          <span className='text-fg-secondary text-xs'>{formatSupportMessageTime(createdAt)}</span>
        </div>
        <TipTapEditor editor={editor} className='text-fg-primary' />
      </div>
    </ThreadedItemWrapper>
  )
}

export default SupportMessageRow
