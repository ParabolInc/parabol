import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {NewActivityRouteQuery} from '../../__generated__/NewActivityRouteQuery.graphql'
import useQueryRefLease from '../../routing/useQueryRefLease'
import NewActivityPage from './NewActivityPage'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/new-activity')

const NewActivityRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<NewActivityRouteQuery>(
    graphql`
      query NewActivityRouteQuery {
        viewer {
          ...useIsNewActivityEnabled_viewer @relay(mask: false)
          ...NewActivityPage_viewer
        }
      }
    `,
    queryRef
  )
  return <NewActivityPage viewerRef={viewer} />
}

export default NewActivityRoute
