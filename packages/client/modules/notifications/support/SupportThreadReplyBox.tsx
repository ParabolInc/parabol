import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadReplyBox_thread$key} from '../../../__generated__/SupportThreadReplyBox_thread.graphql'
import useAddSupportMessageMutation from '../../../mutations/useAddSupportMessageMutation'
import {Info} from '../../../ui/icons'
import SupportComposer from '../../support/SupportComposer'
import useSupportTypingStatus from '../../support/useSupportTypingStatus'
import getSupportStaffName from './getSupportStaffName'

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
    <div className='-mb-12 sidebar-left:-mb-16 sticky bottom-0 z-10 mt-4 ml-[calc(50%-50cqw)] w-[100cqw] border-hairline border-t bg-surface-card pt-3 pb-4'>
      <div className='mx-auto w-full max-w-180 px-4 sidebar-left:px-8'>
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
      </div>
    </div>
  )
}

export default SupportThreadReplyBox
