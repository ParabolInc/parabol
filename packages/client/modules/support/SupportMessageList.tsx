import graphql from 'babel-plugin-relay/macro'
import {Fragment} from 'react'
import {useFragment} from 'react-relay'
import type {SupportMessageList_messages$key} from '../../__generated__/SupportMessageList_messages.graphql'
import groupSupportMessagesByDay from './groupSupportMessagesByDay'
import SupportDateDivider from './SupportDateDivider'
import SupportInternalNoteRow from './SupportInternalNoteRow'
import SupportMessageRow from './SupportMessageRow'

interface Props {
  messages: SupportMessageList_messages$key
  threadId: string
  viewerId?: string
  editableAuthorId?: string
}

const SupportMessageList = ({
  messages: messagesRef,
  threadId,
  viewerId,
  editableAuthorId
}: Props) => {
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
    </div>
  )
}

export default SupportMessageList
