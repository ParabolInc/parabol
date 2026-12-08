import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../__generated__/NotificationPageExcerptQuery.graphql'
import PageContentExcerpt from './PageContentExcerpt'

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
  return content ? <PageContentExcerpt markdown={content} /> : null
}

export default NotificationPageExcerpt
