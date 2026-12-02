import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportMessageList_messages$key} from '../../__generated__/SupportMessageList_messages.graphql'
import SupportMessageRow from './SupportMessageRow'

interface Props {
  messages: SupportMessageList_messages$key
}

const SupportMessageList = ({messages: messagesRef}: Props) => {
  const messages = useFragment(
    graphql`
      fragment SupportMessageList_messages on SupportMessage @relay(plural: true) {
        id
        isInternal
        ...SupportMessageRow_message
      }
    `,
    messagesRef
  )
  return (
    <div className='flex flex-col'>
      {messages.map((message) => (
        <SupportMessageRow key={message.id} message={message} />
      ))}
    </div>
  )
}

export default SupportMessageList
