import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../__generated__/NotificationPageExcerptQuery.graphql'
import PagePreviewExcerpt from './PagePreviewExcerpt'

interface Props {
  queryRef: PreloadedQuery<NotificationPageExcerptQuery>
}

const query = graphql`
  query NotificationPageExcerptQuery($notificationId: ID!) {
    viewer {
      notification(id: $notificationId) {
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
      }
    }
  }
`

const NotificationPageExcerpt = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationPageExcerptQuery>(query, queryRef)
  const content = viewer.notification?.page?.content
  if (!content) return null
  return <PagePreviewExcerpt markdown={content} />
}

export default NotificationPageExcerpt
