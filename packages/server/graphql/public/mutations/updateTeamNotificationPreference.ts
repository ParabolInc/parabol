import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import setTeamFollowsAllTeams from '../../../notifications/setTeamFollowsAllTeams'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const updateTeamNotificationPreference: MutationResolvers['updateTeamNotificationPreference'] =
  async (_source, {teamId, isMuted, followsAllTeams}, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)

    // RESOLUTION
    if (typeof isMuted === 'boolean') {
      await getKysely()
        .updateTable('TeamMember')
        .set({isNotificationMuted: isMuted})
        .where('id', '=', toTeamMemberId(teamId, viewerId))
        .execute()
      dataLoader.clearAll('teamMembers')
    }
    if (typeof followsAllTeams === 'boolean') {
      await setTeamFollowsAllTeams(viewerId, teamId, followsAllTeams)
      dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
    }
    dataLoader.get('notificationWays').clearAll()
    return {userId: viewerId}
  }

export default updateTeamNotificationPreference
