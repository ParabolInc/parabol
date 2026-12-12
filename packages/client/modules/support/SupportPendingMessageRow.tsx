import {useMemo} from 'react'
import ThreadedAvatarColumn from '../../components/ThreadedAvatarColumn'
import ThreadedItemWrapper from '../../components/ThreadedItemWrapper'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
import useAtmosphere from '../../hooks/useAtmosphere'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import getPendingMessageCopy, {type PendingMessageAction} from './getPendingMessageCopy'
import getSupportAssetScope from './getSupportAssetScope'
import SupportInternalNoteFrame from './SupportInternalNoteFrame'
import SupportPendingMessageStatus from './SupportPendingMessageStatus'
import {
  discardPendingMessage,
  focusSupportDraftBox,
  type PendingSupportMessage,
  postPendingMessageWithout,
  retryPendingMessage
} from './supportSendQueue'
import useFadedAttachments from './useFadedAttachments'
import usePendingMessageAttachments from './usePendingMessageAttachments'

interface Props {
  message: PendingSupportMessage
  isBehindEarlierMessage: boolean
}

const SupportPendingMessageRow = ({message, isBehindEarlierMessage}: Props) => {
  const {id, threadId, isInternal, contentJSON, author, status} = message
  const atmosphere = useAtmosphere()
  const content = useMemo(() => JSON.stringify(contentJSON), [contentJSON])
  const {editor} = useTipTapCommentEditor(content, {
    readOnly: true,
    attachments: {
      assetScope: getSupportAssetScope(isInternal),
      scopeKey: threadId,
      highestTier: 'starter',
      acceptsFiles: true
    }
  })
  const {failedSrcs, ...attachments} = usePendingMessageAttachments(message)
  useFadedAttachments(editor, failedSrcs, content)
  const {statusText, actions} = getPendingMessageCopy({
    status,
    isBehindEarlierMessage,
    ...attachments
  })
  const onAction = (action: PendingMessageAction) => {
    if (action === 'Try again') retryPendingMessage(atmosphere, id)
    else if (action === 'Post without it') postPendingMessageWithout(atmosphere, id)
    else discardPendingMessage(id)
    focusSupportDraftBox(threadId)
  }
  if (!editor) return null
  const messageStatus = (
    <SupportPendingMessageStatus statusText={statusText} actions={actions} onAction={onAction} />
  )
  if (isInternal) {
    return (
      <div className='flex flex-col gap-1 pr-4 pb-3 pl-13'>
        <SupportInternalNoteFrame authorName={author.name} editedAt={null}>
          <TipTapEditor editor={editor} className='text-fg-primary' />
        </SupportInternalNoteFrame>
        {messageStatus}
      </div>
    )
  }
  return (
    <ThreadedItemWrapper isReply={false}>
      <ThreadedAvatarColumn isReply={false} picture={author.picture} />
      <div className='flex min-w-0 flex-1 flex-col pr-4 pb-3'>
        <div className='flex flex-wrap items-center gap-2 pt-1 text-sm'>
          <span className='font-semibold text-fg-primary'>{author.name}</span>
        </div>
        <TipTapEditor editor={editor} className='text-fg-primary' />
        {messageStatus}
      </div>
    </ThreadedItemWrapper>
  )
}

export default SupportPendingMessageRow
