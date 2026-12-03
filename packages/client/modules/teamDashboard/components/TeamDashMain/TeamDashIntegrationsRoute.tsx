import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import TeamDashIntegrationsTab from '../TeamDashIntegrationsTab/TeamDashIntegrationsTab'

const routeApi = getRouteApi(
  '/tipTapLayout/privateLayout/dashboardLayout/team/$teamId/teamDashMainLayout/integrations'
)

const TeamDashIntegrationsRoute = () => {
  const {teamId} = routeApi.useParams()
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <TeamDashIntegrationsTab queryRef={queryRef} teamId={teamId} />
}

export default TeamDashIntegrationsRoute
