import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {SupportThreadRow_thread$key} from '../../../__generated__/SupportThreadRow_thread.graphql'
import type {useInboxSupportThreads_viewer$key} from '../../../__generated__/useInboxSupportThreads_viewer.graphql'
import type {NotificationScope} from '../getNotificationScope'
import getSupportStaffName from './getSupportStaffName'
import getSupportThreadTitle from './getSupportThreadTitle'

export interface InboxSupportThread {
  id: string
  status: 'UNREAD' | 'READ'
  isOpen: boolean
  unreadCount: number
  createdAt: string
  searchText: string
  scope: NotificationScope
  burst: null
  supportThreadRef: SupportThreadRow_thread$key
}

const useInboxSupportThreads = (viewerRef: useInboxSupportThreads_viewer$key) => {
  const {supportThreads} = useFragment(
    graphql`
      fragment useInboxSupportThreads_viewer on User {
        id
        supportThreads {
          id
          status
          subject
          lastMessageAt
          unreadCount
          organization {
            id
            name
          }
          lastMessage {
            plaintextContent
          }
          members {
            name
            isStaff
          }
          ...SupportThreadRow_thread
        }
      }
    `,
    viewerRef
  )
  return useMemo(
    () =>
      supportThreads
        .map(
          (supportThread): InboxSupportThread => ({
            id: supportThread.id,
            status: supportThread.unreadCount > 0 ? 'UNREAD' : 'READ',
            isOpen: supportThread.status === 'open',
            unreadCount: supportThread.unreadCount,
            createdAt: supportThread.lastMessageAt,
            searchText: [
              supportThread.subject,
              supportThread.lastMessage?.plaintextContent,
              getSupportThreadTitle(getSupportStaffName(supportThread.members)),
              supportThread.organization.name
            ]
              .filter(Boolean)
              .join('\n'),
            scope: {
              kind: 'organization',
              option: {id: supportThread.organization.id, name: supportThread.organization.name}
            },
            burst: null,
            supportThreadRef: supportThread
          })
        )
        .sort(
          (thread, otherThread) =>
            new Date(otherThread.createdAt).getTime() - new Date(thread.createdAt).getTime()
        ),
    [supportThreads]
  )
}

export default useInboxSupportThreads
