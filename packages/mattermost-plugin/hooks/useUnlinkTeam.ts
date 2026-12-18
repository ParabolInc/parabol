import graphql from 'babel-plugin-relay/macro'
import type {useUnlinkTeamMutation} from 'parabol-client/__generated__/useUnlinkTeamMutation.graphql'
import {useCallback} from 'react'
import {useMutation} from 'react-relay'
import {useCurrentChannel} from './useCurrentChannel'

export const useUnlinkTeam = () => {
  const currentChannel = useCurrentChannel()

  const [mutation, isLoading] = useMutation<useUnlinkTeamMutation>(graphql`
    mutation useUnlinkTeamMutation($teamId: ID!, $channelId: ID!) {
      unlinkMattermostChannel(teamId: $teamId, channelId: $channelId) {
        teamMember {
          id
          services {
            id
            ... on MattermostIntegrationService {
              linkedChannelIds
              notificationChannel {
                id
                channelId
              }
            }
          }
        }
      }
    }
  `)

  const unlinkTeam = useCallback(
    async (teamId: string) => {
      if (!currentChannel) {
        return
      }
      if (isLoading) {
        return
      }
      return new Promise((resolve, reject) =>
        mutation({
          variables: {
            teamId,
            channelId: currentChannel.id
          },
          onCompleted: (data) => {
            resolve(data)
          },
          onError: (error) => reject(error)
        })
      )
    },
    [currentChannel, mutation, isLoading]
  )

  return [unlinkTeam, isLoading] as const
}
