import graphql from 'babel-plugin-relay/macro'
import {Fragment} from 'react'
import {useFragment} from 'react-relay'
import type {SupportMessageList_messages$key} from '../../__generated__/SupportMessageList_messages.graphql'
import groupSupportMessagesByDay from './groupSupportMessagesByDay'
import SupportDateDivider from './SupportDateDivider'
import SupportInternalNoteRow from './SupportInternalNoteRow'
import SupportMessageRow from './SupportMessageRow'
import SupportPendingMessageRow from './SupportPendingMessageRow'
import useSupportSendQueue from './useSupportSendQueue'

interface Props {
  messages: SupportMessageList_messages$key
  threadId: string
  viewerId?: string
  editableAuthorId?: string
  canSeeInternalNotes?: boolean
}

const SupportMessageList = (props: Props) => {
  const {
    messages: messagesRef,
    threadId,
    viewerId,
    editableAuthorId,
    canSeeInternalNotes = false
  } = props
  const messages = useFragment(
    graphql`
      fragment SupportMessageList_messages on SupportMessage @relay(plural: true) {
        id
        isInternal
        createdAt
        ...SupportMessageRow_message
        ...SupportInternalNoteRow_message
      }
    `,
    messagesRef
  )
  const messagesByDay = groupSupportMessagesByDay(messages, new Date())
  const pendingMessages = useSupportSendQueue(threadId, canSeeInternalNotes)
  return (
    <div className='flex flex-col'>
      {messagesByDay.map(({dayKey, label, messages: dayMessages}) => (
        <Fragment key={dayKey}>
          <SupportDateDivider label={label} />
          {dayMessages.map((message) =>
            message.isInternal ? (
              <SupportInternalNoteRow
                key={message.id}
                message={message}
                threadId={threadId}
                editableAuthorId={editableAuthorId}
              />
            ) : (
              <SupportMessageRow
                key={message.id}
                message={message}
                threadId={threadId}
                viewerId={viewerId}
                editableAuthorId={editableAuthorId}
              />
            )
          )}
        </Fragment>
      ))}
      {pendingMessages.map((pendingMessage, messageIndex) => (
        <SupportPendingMessageRow
          key={pendingMessage.id}
          message={pendingMessage}
          isBehindEarlierMessage={messageIndex > 0}
        />
      ))}
    </div>
  )
}

export default SupportMessageList
