import graphql from 'babel-plugin-relay/macro'
import type {isTeamLinkedToChannel_team$key} from 'parabol-client/__generated__/isTeamLinkedToChannel_team.graphql'
import {readInlineData} from 'react-relay'

/** true when the plugin linked the channel to the team, whoever on the team linked it */
const isTeamLinkedToChannel = (teamRef: isTeamLinkedToChannel_team$key, channelId: string) => {
  const team = readInlineData(
    graphql`
      fragment isTeamLinkedToChannel_team on Team @inline {
        viewerTeamMember {
          id
          services {
            id
            ... on MattermostIntegrationService {
              linkedChannelIds
            }
          }
        }
      }
    `,
    teamRef
  )
  return !!team.viewerTeamMember?.services.some((service) =>
    service.linkedChannelIds?.includes(channelId)
  )
}

export default isTeamLinkedToChannel
