import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../__generated__/NotificationPageExcerptQuery.graphql'

const PagePreviewExcerpt = lazy(
  () => import(/* webpackChunkName: 'PagePreviewExcerpt' */ './PagePreviewExcerpt')
)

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

const hasTextUnderTitle = (markdown: string) => {
  const titleEnd = markdown.indexOf('\n')
  return titleEnd !== -1 && markdown.slice(titleEnd).trim() !== ''
}

const NotificationPageExcerpt = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<NotificationPageExcerptQuery>(query, queryRef)
  const content = viewer.notification?.page?.content
  if (!content || !hasTextUnderTitle(content)) return null
  return (
    <Suspense fallback={<div className='mt-2 h-[22px]' />}>
      <PagePreviewExcerpt markdown={content} />
    </Suspense>
  )
}

export default NotificationPageExcerpt
