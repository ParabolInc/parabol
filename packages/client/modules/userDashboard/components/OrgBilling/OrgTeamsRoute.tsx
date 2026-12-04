import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {OrgTeamsRouteQuery} from '../../../../__generated__/OrgTeamsRouteQuery.graphql'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import OrgTeams from '../OrgTeams/OrgTeams'

const routeApi = getRouteApi(
  '/tipTapLayout/privateLayout/dashboardLayout/me/organizations/$orgId/teams'
)

const OrgTeamsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<OrgTeamsRouteQuery>(
    graphql`
      query OrgTeamsRouteQuery($orgId: ID!) {
        viewer {
          organization(orgId: $orgId) {
            ...OrgTeams_organization
          }
        }
      }
    `,
    queryRef
  )
  if (!viewer.organization) return null
  return <OrgTeams organizationRef={viewer.organization} />
}

export default OrgTeamsRoute
