import graphql from 'babel-plugin-relay/macro'
import {useLayoutEffect, useRef} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {StaffThreadViewQuery} from '../../../__generated__/StaffThreadViewQuery.graphql'
import CommentingStatusText from '../../../components/CommentingStatusText'
import DetailPaneMessage from '../../../components/DetailPaneMessage'
import SupportMessageList from '../../support/SupportMessageList'
import OrgContextPanel from './OrgContextPanel'
import StaffBackToInboxLink from './StaffBackToInboxLink'
import StaffReplyBox from './StaffReplyBox'
import StaffThreadHeader from './StaffThreadHeader'

interface Props {
  queryRef: PreloadedQuery<StaffThreadViewQuery>
}

const query = graphql`
  query StaffThreadViewQuery($threadId: ID!) {
    viewer {
      supportThread(id: $threadId) {
        id
        ...StaffThreadHeader_thread
        ...OrgContextPanel_thread
        typingAuthors {
          name
        }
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
  const messages = supportThread?.messages
  const threadViewRef = useRef<HTMLDivElement>(null)
  const messagesRegionRef = useRef<HTMLDivElement>(null)
  const isAtNewestRef = useRef(true)
  const scrollToNewest = () => {
    const messagesRegion = messagesRegionRef.current
    if (!messagesRegion) return
    messagesRegion.scrollTop = messagesRegion.scrollHeight
    isAtNewestRef.current = true
  }
  const onScroll = () => {
    const messagesRegion = messagesRegionRef.current
    if (!messagesRegion) return
    const {scrollTop, scrollHeight, clientHeight} = messagesRegion
    isAtNewestRef.current = scrollTop + clientHeight >= scrollHeight - 20
  }
  useLayoutEffect(() => {
    const threadView = threadViewRef.current
    if (threadView) threadView.scrollTop = 0
    scrollToNewest()
  }, [threadId])
  useLayoutEffect(() => {
    if (isAtNewestRef.current) scrollToNewest()
  }, [messages, supportThread?.typingAuthors])
  if (!supportThread) {
    return (
      <div className='flex min-h-0 flex-1 flex-col'>
        <div className='px-4 pt-3 md:hidden'>
          <StaffBackToInboxLink />
        </div>
        <div className='min-h-0 flex-1'>
          <DetailPaneMessage message='That conversation was not found.' />
        </div>
      </div>
    )
  }
  return (
    <div
      ref={threadViewRef}
      className='flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden'
    >
      <div className='flex h-full min-w-0 flex-none flex-col lg:h-auto lg:flex-1'>
        <StaffThreadHeader thread={supportThread} />
        <div
          ref={messagesRegionRef}
          onScroll={onScroll}
          className='min-h-0 flex-1 overflow-y-auto py-4'
        >
          <SupportMessageList messages={supportThread.messages} />
          <CommentingStatusText
            commentorNames={supportThread.typingAuthors.map(({name}) => name)}
          />
        </div>
        <StaffReplyBox key={supportThread.id} threadId={supportThread.id} onSent={scrollToNewest} />
      </div>
      <OrgContextPanel thread={supportThread} />
    </div>
  )
}

export default StaffThreadView
