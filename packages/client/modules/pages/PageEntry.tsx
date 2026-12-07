import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {PageEntryQuery} from '../../__generated__/PageEntryQuery.graphql'
import Page from './Page'
import {PageNoAccess} from './PageNoAccess'

graphql`
  fragment PageEntry_page on Page {
    id
    access {
      viewer
      public
    }
  }
`

interface Props {
  queryRef: PreloadedQuery<PageEntryQuery>
  isPublic?: boolean
  pageId: string
}

export const PageEntry = (props: Props) => {
  const {queryRef, isPublic, pageId} = props
  const query = usePreloadedQuery<PageEntryQuery>(
    graphql`
      query PageEntryQuery($pageId: ID!, $isSignedIn: Boolean!) {
        viewer @include(if: $isSignedIn) {
          ...Page_viewer
        }
        public {
          page(pageId: $pageId) {
            ...Page_page
            ...PageEntry_page @relay(mask: false)
          }
        }
      }
    `,
    queryRef
  )

  const {viewer, public: publicQuery} = query
  const {page} = publicQuery
  const canAccess = page?.access.viewer || page?.access.public
  if (!canAccess) return <PageNoAccess pageId={pageId} />
  return <Page pageRef={page} viewerRef={viewer ?? null} isPublic={isPublic} />
}
