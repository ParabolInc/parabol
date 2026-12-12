import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadReplyBox_thread$key} from '../../../__generated__/SupportThreadReplyBox_thread.graphql'
import type {SupportThreadReplyBox_viewer$key} from '../../../__generated__/SupportThreadReplyBox_viewer.graphql'
import useAddSupportMessageMutation from '../../../mutations/useAddSupportMessageMutation'
import {Info} from '../../../ui/icons'
import SupportComposer from '../../support/SupportComposer'
import useSupportTypingStatus from '../../support/useSupportTypingStatus'
import getSupportStaffName from './getSupportStaffName'
import SupportPaneFoot from './SupportPaneFoot'

interface Props {
  thread: SupportThreadReplyBox_thread$key
  viewer: SupportThreadReplyBox_viewer$key
  onSent: () => void
}

const SupportThreadReplyBox = ({thread: threadRef, viewer: viewerRef, onSent}: Props) => {
  const {
    id: threadId,
    status,
    members
  } = useFragment(
    graphql`
      fragment SupportThreadReplyBox_thread on SupportThread {
        id
        status
        members {
          name
          isStaff
        }
      }
    `,
    threadRef
  )
  const {highestTier, picture} = useFragment(
    graphql`
      fragment SupportThreadReplyBox_viewer on User {
        highestTier
        picture
      }
    `,
    viewerRef
  )
  const [execute, submitting] = useAddSupportMessageMutation()
  const onTypingChange = useSupportTypingStatus(threadId, false)
  const isResolved = status === 'resolved'
  const placeholder = isResolved
    ? 'Write to reopen…'
    : `Reply to ${getSupportStaffName(members) ?? 'Parabol Support'}…`
  const send = (content: string, clearEditor: () => void) => {
    execute(
      {variables: {threadId, content, isInternal: false}},
      {
        onSuccess: () => {
          clearEditor()
          onSent()
        }
      }
    )
  }
  return (
    <SupportPaneFoot>
      {isResolved && (
        <p className='m-0 mb-2 flex items-center gap-1.5 text-fg-muted text-xs'>
          <Info className='shrink-0 text-sm' />
          This conversation is resolved. Write again to reopen it.
        </p>
      )}
      <SupportComposer
        placeholder={placeholder}
        isSubmitting={submitting}
        onSend={send}
        onTypingChange={onTypingChange}
        attachments={{assetScope: 'Support', scopeKey: threadId, highestTier, acceptsFiles: false}}
        showImageButton
        sendQueue={{
          threadId,
          isInternal: false,
          author: {name: 'You', picture},
          onQueued: onSent
        }}
      />
    </SupportPaneFoot>
  )
}

export default SupportThreadReplyBox
