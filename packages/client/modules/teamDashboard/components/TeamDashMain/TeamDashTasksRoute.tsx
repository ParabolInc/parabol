import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import TeamDashTasksTab from '../TeamDashTasksTab/TeamDashTasksTab'

const routeApi = getRouteApi(
  '/tipTapLayout/privateLayout/dashboardLayout/team/$teamId/teamDashMainLayout/tasks'
)

const TeamDashTasksRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <TeamDashTasksTab queryRef={queryRef} />
}

export default TeamDashTasksRoute
