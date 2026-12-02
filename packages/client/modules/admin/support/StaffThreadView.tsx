import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {StaffThreadViewQuery} from '../../../__generated__/StaffThreadViewQuery.graphql'
import SupportMessageList from '../../support/SupportMessageList'
import StaffThreadHeader from './StaffThreadHeader'
import SupportThreadEmpty from './SupportThreadEmpty'

interface Props {
  queryRef: PreloadedQuery<StaffThreadViewQuery>
}

const query = graphql`
  query StaffThreadViewQuery($threadId: ID!) {
    viewer {
      supportThread(id: $threadId) {
        id
        ...StaffThreadHeader_thread
        messages {
          ...SupportMessageList_messages
        }
      }
    }
  }
`

const StaffThreadView = ({queryRef}: Props) => {
  const data = usePreloadedQuery<StaffThreadViewQuery>(query, queryRef)
  const {supportThread} = data.viewer
  if (!supportThread) return <SupportThreadEmpty message='That conversation was not found.' />
  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <StaffThreadHeader thread={supportThread} />
      <div className='min-h-0 flex-1 overflow-y-auto py-4'>
        <SupportMessageList messages={supportThread.messages} />
      </div>
    </div>
  )
}

export default StaffThreadView
