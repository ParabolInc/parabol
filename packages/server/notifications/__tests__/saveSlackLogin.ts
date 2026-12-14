import getKysely from '../../postgres/getKysely'

/** A Slack provider of an organization's own, so a test's logins work whatever credentials the environment has */
export const saveSlackProvider = async (orgId: string) => {
  const provider = await getKysely()
    .insertInto('IntegrationProvider')
    .values({
      service: 'slack',
      authStrategy: 'oauth2',
      scope: 'org',
      orgId,
      clientId: 'clientId',
      clientSecret: 'clientSecret',
      serverBaseUrl: 'https://slack.com'
    })
    .onConflict((oc) =>
      oc.columns(['orgId', 'teamId', 'service', 'authStrategy']).doUpdateSet({isActive: true})
    )
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

/** A user's login to a Slack workspace as addIntegration saves it, by its id */
const saveSlackLogin = async (userId: string, providerId: number, slackTeamId = 'W1') => {
  const login = await getKysely()
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service: 'slack',
      providerUserId: slackTeamId,
      accountName: 'tester',
      accessToken: `xoxb-${slackTeamId}`,
      meta: {slackTeamName: 'Workspace', slackUserId: `U-${userId}`, botUserId: 'bot'}
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return login.id
}

export default saveSlackLogin
