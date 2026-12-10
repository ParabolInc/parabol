import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {useInboxWhatsNew_viewer$key} from '../../../__generated__/useInboxWhatsNew_viewer.graphql'
import type {WhatsNewCard_whatsNewEntry$key} from '../../../__generated__/WhatsNewCard_whatsNewEntry.graphql'
import type {WhatsNewListRow_whatsNewEntry$key} from '../../../__generated__/WhatsNewListRow_whatsNewEntry.graphql'

export interface InboxWhatsNewEntry {
  id: string
  status: 'UNREAD' | 'READ'
  createdAt: string
  searchText: string
  scope: null
  burst: null
  whatsNewEntryRef: WhatsNewCard_whatsNewEntry$key & WhatsNewListRow_whatsNewEntry$key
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
          ...WhatsNewCard_whatsNewEntry
          ...WhatsNewListRow_whatsNewEntry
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
        (whatsNewEntry): InboxWhatsNewEntry => ({
          id: whatsNewEntry.id,
          status: whatsNewEntry.readAt ? 'READ' : 'UNREAD',
          createdAt: whatsNewEntry.createdAt,
          searchText: [whatsNewEntry.title, ...whatsNewEntry.body].join('\n'),
          scope: null,
          burst: null,
          whatsNewEntryRef: whatsNewEntry
        })
      )
  }, [whatsNew])
}

export default useInboxWhatsNew
