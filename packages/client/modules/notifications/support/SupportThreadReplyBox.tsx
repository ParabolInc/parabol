import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadReplyBox_thread$key} from '../../../__generated__/SupportThreadReplyBox_thread.graphql'
import useAddSupportMessageMutation from '../../../mutations/useAddSupportMessageMutation'
import {Info} from '../../../ui/icons'
import SupportComposer from '../../support/SupportComposer'
import useSupportTypingStatus from '../../support/useSupportTypingStatus'
import getSupportStaffName from './getSupportStaffName'
import SupportThreadFoot from './SupportThreadFoot'

interface Props {
  thread: SupportThreadReplyBox_thread$key
  onSent: () => void
}

const SupportThreadReplyBox = ({thread: threadRef, onSent}: Props) => {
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
    <SupportThreadFoot>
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
      />
    </SupportThreadFoot>
  )
}

export default SupportThreadReplyBox
