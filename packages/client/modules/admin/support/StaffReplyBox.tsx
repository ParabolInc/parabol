import {useState} from 'react'
import type {TierEnum} from '../../../__generated__/StaffThreadViewQuery.graphql'
import useAddSupportMessageMutation from '../../../mutations/useAddSupportMessageMutation'
import {cn} from '../../../ui/cn'
import getSupportAssetScope from '../../support/getSupportAssetScope'
import SupportComposer from '../../support/SupportComposer'
import type {PendingSupportAuthor} from '../../support/supportSendQueue'
import type {SupportSendTarget} from '../../support/useSupportComposerQueue'
import useSupportTypingStatus from '../../support/useSupportTypingStatus'
import StaffReplyModeToggle, {type StaffReplyMode} from './StaffReplyModeToggle'

interface Props {
  threadId: string
  highestTier: TierEnum
  author: PendingSupportAuthor
  onSent: () => void
}

const StaffReplyBox = ({threadId, highestTier, author, onSent}: Props) => {
  const [mode, setMode] = useState<StaffReplyMode>('reply')
  const [isSendWaiting, setIsSendWaiting] = useState(false)
  const [attachmentCount, setAttachmentCount] = useState(0)
  const [execute, submitting] = useAddSupportMessageMutation()
  const isNote = mode === 'note'
  const onTypingChange = useSupportTypingStatus(threadId, isNote)
  const send = (
    content: string,
    clearEditor: () => void,
    sendTarget: SupportSendTarget = {threadId, isInternal: isNote}
  ) => {
    execute(
      {variables: {threadId: sendTarget.threadId, content, isInternal: sendTarget.isInternal}},
      {
        onSuccess: () => {
          clearEditor()
          onSent()
        }
      }
    )
  }
  return (
    <div className='flex shrink-0 flex-col gap-2 border-hairline border-t px-4 pt-2 pb-4'>
      <StaffReplyModeToggle
        mode={mode}
        onChange={setMode}
        disabled={isSendWaiting}
        isLockedByAttachments={attachmentCount > 0}
      />
      <div
        role='tabpanel'
        aria-label={isNote ? 'Internal note' : 'Reply'}
        className={cn('flex flex-col gap-2 rounded-md', isNote && 'bg-surface-well p-2')}
      >
        <SupportComposer
          placeholder={isNote ? 'Write an internal note' : 'Write a reply'}
          isSubmitting={submitting}
          onSend={send}
          onTypingChange={onTypingChange}
          onSendWaitingChange={setIsSendWaiting}
          onAttachmentCountChange={setAttachmentCount}
          attachments={{
            assetScope: getSupportAssetScope(isNote),
            scopeKey: threadId,
            highestTier,
            acceptsFiles: false
          }}
          sendQueue={{
            threadId,
            isInternal: isNote,
            author,
            canWriteNotes: true,
            onQueued: onSent,
            onDraftRestored: ({isInternal}) => setMode(isInternal ? 'note' : 'reply')
          }}
        />
        {isNote && (
          <p className='m-0 text-fg-secondary text-xs'>Only Parabol staff see internal notes.</p>
        )}
      </div>
    </div>
  )
}

export default StaffReplyBox
