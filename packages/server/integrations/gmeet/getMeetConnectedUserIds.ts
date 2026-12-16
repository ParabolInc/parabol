import getKysely from '../../postgres/getKysely'
import {selectTeamMemberIntegrationAuth} from '../../postgres/select'

/** The team's members whose Meet login is in use on this team */
const getMeetConnectedUserIds = async (teamId: string) => {
  const teamMembers = await getKysely()
    .selectFrom('TeamMember')
    .select('userId')
    .where('teamId', '=', teamId)
    .where('isNotRemoved', '=', true)
    .execute()
  if (teamMembers.length === 0) return []
  const meetAuths = await selectTeamMemberIntegrationAuth(
    [teamId],
    teamMembers.map(({userId}) => userId)
  )
    .select('userId')
    .where('service', '=', 'gmeet')
    .where('isActive', '=', true)
    .execute()
  return meetAuths.map(({userId}) => userId)
}

export default getMeetConnectedUserIds
