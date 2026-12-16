import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'

/** A Slack workspace with the viewer's name in it, or a webhook's team with the host it posts to */
const getChatConnectionLabel = (connection: ChatConnection, viewerTeams: readonly ViewerTeam[]) => {
  const {name, accountName, provider} = connection
  if (!provider) return {name, detail: accountName ? `@${accountName}` : null}
  const host = hostOf(provider.webhookUrl) ?? name
  const team = viewerTeams.find(({id}) => id === provider.teamId)
  return team ? {name: team.name, detail: host} : {name: host, detail: null}
}

export default getChatConnectionLabel
