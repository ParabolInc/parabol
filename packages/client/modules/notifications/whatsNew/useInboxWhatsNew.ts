import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {useInboxWhatsNew_viewer$key} from '../../../__generated__/useInboxWhatsNew_viewer.graphql'

export interface InboxWhatsNewEntry {
  id: string
  status: 'UNREAD' | 'READ'
  createdAt: string
  searchText: string
  scope: null
  burst: null
}

const useInboxWhatsNew = (viewerRef: useInboxWhatsNew_viewer$key): InboxWhatsNewEntry[] => {
  const {whatsNew} = useFragment(
    graphql`
      fragment useInboxWhatsNew_viewer on User {
        whatsNew {
          id
          title
          body
          createdAt
          expiresAt
          readAt
        }
      }
    `,
    viewerRef
  )
  return useMemo(() => {
    const now = Date.now()
    return whatsNew
      .filter(({expiresAt}) => new Date(expiresAt).getTime() > now)
      .map(
        ({id, title, body, createdAt, readAt}): InboxWhatsNewEntry => ({
          id,
          status: readAt ? 'READ' : 'UNREAD',
          createdAt,
          searchText: [title, ...body].join('\n'),
          scope: null,
          burst: null
        })
      )
  }, [whatsNew])
}

export default useInboxWhatsNew
