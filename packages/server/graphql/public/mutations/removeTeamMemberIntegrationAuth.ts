import invalidateRepoIntegrationsCache from '../../../integrations/invalidateRepoIntegrationsCache'
import getKysely from '../../../postgres/getKysely'
import removeIntegrationFromTeam from '../../../postgres/queries/removeIntegrationFromTeam'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import {selectTeamMemberIntegrationAuth} from '../../../postgres/select'
import type {Integrationproviderserviceenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const removeTeamMemberIntegrationAuth: MutationResolvers['removeTeamMemberIntegrationAuth'] =
  async (_source, args, context) => {
    const {teamId} = args
    const service = args.service as Integrationproviderserviceenum
    const {authToken, dataLoader} = context
    const viewerId = getUserId(authToken)

    // RESOLUTION
    const auth = await selectTeamMemberIntegrationAuth([teamId], [viewerId])
      .where('service', '=', service)
      .executeTakeFirst()
    if (auth) {
      // a login assigned to this team leaves just this team; a default or organization-wide one has no place to leave
      const teamAssignment = await getKysely()
        .selectFrom('IntegrationAssignment')
        .select('id')
        .where('integrationId', '=', auth.id)
        .where('teamId', '=', teamId)
        .executeTakeFirst()
      if (teamAssignment) {
        await removeIntegrationFromTeam(auth.id, teamId)
        await getKysely()
          .deleteFrom('NotificationChannel')
          .where('userId', '=', viewerId)
          .where('teamId', '=', teamId)
          .where('connectionId', '=', String(auth.providerId))
          .where('service', 'in', ['mattermost', 'msTeams'])
          .execute()
        dataLoader.get('notificationChannelsByTeamId').clear(teamId)
      } else {
        await removeIntegrations([auth.id])
      }
      dataLoader.clearAll('integrations')
    }
    await Promise.all(
      authToken.tms.map((viewerTeamId) =>
        invalidateRepoIntegrationsCache(
          viewerTeamId,
          viewerId,
          service,
          viewerTeamId === teamId ? 'removed' : 'added'
        )
      )
    )

    const data = {userId: viewerId, teamId, service}
    return data
  }

export default removeTeamMemberIntegrationAuth
