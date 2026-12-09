import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadPane_thread$key} from '../../../__generated__/SupportThreadPane_thread.graphql'
import SupportMessageList from '../../support/SupportMessageList'
import SupportThreadHeader from './SupportThreadHeader'
import SupportThreadPeople from './SupportThreadPeople'
import SupportThreadResolvedLine from './SupportThreadResolvedLine'
import SupportThreadSeeLine from './SupportThreadSeeLine'

interface Props {
  thread: SupportThreadPane_thread$key
  viewerId: string
}

graphql`
  query SupportThreadPaneQuery($threadId: ID!) {
    viewer {
      id
      supportThread(id: $threadId) {
        id
        ...SupportThreadPane_thread
      }
    }
  }
`

const SupportThreadPane = ({thread: threadRef, viewerId}: Props) => {
  const thread = useFragment(
    graphql`
      fragment SupportThreadPane_thread on SupportThread {
        id
        status
        organization {
          id
          name
        }
        messages {
          isInternal
          ...SupportMessageList_messages
        }
        ...SupportThreadHeader_thread
        ...SupportThreadPeople_thread
        ...SupportThreadResolvedLine_thread
      }
    `,
    threadRef
  )
  const {status, organization, messages} = thread
  const customerMessages = messages.filter(({isInternal}) => !isInternal)
  return (
    <>
      <SupportThreadHeader thread={thread} />
      <SupportThreadSeeLine orgName={organization.name} />
      <SupportThreadPeople thread={thread} viewerId={viewerId} />
      <div className='mt-4 flex flex-col'>
        <SupportMessageList messages={customerMessages} viewerId={viewerId} />
        {status === 'resolved' && <SupportThreadResolvedLine thread={thread} viewerId={viewerId} />}
      </div>
    </>
  )
}

export default SupportThreadPane
