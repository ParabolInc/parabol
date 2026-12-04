import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {OrgIntegrationsRouteQuery} from '../../../../__generated__/OrgIntegrationsRouteQuery.graphql'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import OrgIntegrations from '../OrgIntegrations/OrgIntegrations'

const routeApi = getRouteApi(
  '/tipTapLayout/privateLayout/dashboardLayout/me/organizations/$orgId/integrations'
)

const OrgIntegrationsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<OrgIntegrationsRouteQuery>(
    graphql`
      query OrgIntegrationsRouteQuery($orgId: ID!) {
        viewer {
          organization(orgId: $orgId) {
            ...OrgIntegrations_organization
          }
        }
      }
    `,
    queryRef
  )
  if (!viewer.organization) return null
  return <OrgIntegrations organizationRef={viewer.organization} />
}

export default OrgIntegrationsRoute
