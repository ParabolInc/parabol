import graphql from 'babel-plugin-relay/macro'
import type {useLinkTeamMutation} from 'parabol-client/__generated__/useLinkTeamMutation.graphql'
import {useCallback} from 'react'
import {useMutation} from 'react-relay'
import {useCurrentChannel} from './useCurrentChannel'

export const useLinkTeam = () => {
  const currentChannel = useCurrentChannel()

  const [mutation, isLoading] = useMutation<useLinkTeamMutation>(graphql`
    mutation useLinkTeamMutation(
      $teamId: ID!
      $channelId: ID!
      $channelName: String
      $webhookToken: String
    ) {
      linkMattermostChannel(
        teamId: $teamId
        channelId: $channelId
        channelName: $channelName
        webhookToken: $webhookToken
      ) {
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

  const linkTeam = useCallback(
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
            channelId: currentChannel.id,
            channelName: currentChannel.name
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

  return [linkTeam, isLoading] as const
}
