import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import isMattermostPluginClient from '../../../integrations/mattermost/isMattermostPluginClient'
import loadMattermostPluginProvider from '../../../integrations/mattermost/loadMattermostPluginProvider'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

/**
 * The request comes from the Parabol plugin on the Mattermost server of the team's organization, as the OAuth client
 * whose every redirect is under that server's plugin. The instance-wide server's plugin may instead sign its users in
 * with a Parabol session, which only that server's shared secret can get
 */
export const isTeamMattermostPlugin = <T>(teamIdDotPath: ResolverDotPath<T>) =>
  rule(`isTeamMattermostPlugin-${teamIdDotPath}`, {cache: 'strict'})(
    async (source, args, {authToken, dataLoader}: RuleContext) => {
      const teamId = getResolverDotPath(teamIdDotPath, source, args)
      const mattermostProvider =
        typeof teamId === 'string' ? await loadMattermostPluginProvider(dataLoader, teamId) : null
      if (!mattermostProvider) {
        return new GraphQLError('Mattermost integration not found', {
          extensions: {code: 'NOT_FOUND'}
        })
      }
      if (authToken && mattermostProvider.scope === 'global' && authToken.aud === 'action') {
        return true
      }
      if (
        authToken &&
        (await isMattermostPluginClient(authToken, mattermostProvider.serverBaseUrl))
      ) {
        return true
      }
      return new GraphQLError(
        "Use the Parabol plugin on your organization's Mattermost server to do this",
        {extensions: {code: 'FORBIDDEN'}}
      )
    }
  )
