import graphql from 'babel-plugin-relay/macro'
import {useLayoutEffect, useRef} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {StaffThreadViewQuery} from '../../../__generated__/StaffThreadViewQuery.graphql'
import SupportMessageList from '../../support/SupportMessageList'
import StaffBackToInboxLink from './StaffBackToInboxLink'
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
  const threadId = supportThread?.id
  const messagesRegionRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const messagesRegion = messagesRegionRef.current
    if (messagesRegion) messagesRegion.scrollTop = messagesRegion.scrollHeight
  }, [threadId])
  if (!supportThread) {
    return (
      <div className='flex min-h-0 flex-1 flex-col'>
        <div className='px-4 pt-3 md:hidden'>
          <StaffBackToInboxLink />
        </div>
        <div className='min-h-0 flex-1'>
          <SupportThreadEmpty message='That conversation was not found.' />
        </div>
      </div>
    )
  }
  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <StaffThreadHeader thread={supportThread} />
      <div ref={messagesRegionRef} className='min-h-0 flex-1 overflow-y-auto py-4'>
        <SupportMessageList messages={supportThread.messages} />
      </div>
    </div>
  )
}

export default StaffThreadView
