import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../__generated__/NotificationPageExcerptQuery.graphql'
import PageContentExcerpt from './PageContentExcerpt'
import PageMentionExcerpt from './PageMentionExcerpt'

interface Props {
  queryRef: PreloadedQuery<NotificationPageExcerptQuery>
}

const query = graphql`
  query NotificationPageExcerptQuery($notificationId: ID!) {
    viewer {
      notification(id: $notificationId) {
        __typename
        ... on NotifyPageAccessGranted {
          page {
            content(format: markdown)
          }
        }
        ... on NotifyPageAccessRequested {
          page {
            content(format: markdown)
          }
        }
        ... on NotifyPageMentioned {
          excerpt @catch(to: RESULT)
        }
      }
    }
  }
`

const NotificationPageExcerpt = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationPageExcerptQuery>(query, queryRef)
  const {notification} = viewer
  if (notification?.__typename === 'NotifyPageMentioned') {
    const {excerpt} = notification
    return excerpt.ok ? <PageMentionExcerpt excerpt={excerpt.value ?? null} /> : null
  }
  const content = notification && 'page' in notification ? notification.page.content : null
  return content ? <PageContentExcerpt markdown={content} /> : null
}

export default NotificationPageExcerpt
