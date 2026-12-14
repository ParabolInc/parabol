import {useCallback, useEffect, useState} from 'react'
import fetchSlackChannels, {
  type SlackChannel,
  type SlackChannelsFailure
} from '../../../../utils/fetchSlackChannels'
import {type ChatChannels, getConnectionOptions} from './chatChannelOptions'
import type {ChatConnection} from './notificationSettingsTypes'

type SlackChannelsByConnectionId = Record<string, readonly SlackChannel[] | SlackChannelsFailure>

/** Every channel each of the viewer's chat connections can post to. A webhook only has the one it was made for */
const useChatChannels = (connections: readonly ChatConnection[]): ChatChannels => {
  const [slackChannels, setSlackChannels] = useState<SlackChannelsByConnectionId>({})
  const [loadCount, setLoadCount] = useState(0)
  const reload = useCallback(() => setLoadCount((count) => count + 1), [])
  const slackTokens = connections
    .filter(({botAccessToken}) => botAccessToken)
    .map(({connectionId, botAccessToken}) => `${connectionId} ${botAccessToken}`)
    .join('\n')
  useEffect(() => {
    if (!slackTokens) return
    let isCurrent = true
    const loadChannels = async () => {
      const channelsByConnection = await Promise.all(
        slackTokens.split('\n').map(async (slackToken) => {
          const [connectionId, botAccessToken] = slackToken.split(' ')
          return [connectionId!, await fetchSlackChannels(botAccessToken!)] as const
        })
      )
      if (isCurrent) setSlackChannels(Object.fromEntries(channelsByConnection))
    }
    loadChannels()
    return () => {
      isCurrent = false
    }
  }, [slackTokens, loadCount])
  const failuresByConnectionId: ChatChannels['failuresByConnectionId'] = {}
  Object.entries(slackChannels).forEach(([connectionId, channels]) => {
    if (typeof channels === 'string') failuresByConnectionId[connectionId] = channels
  })
  return {
    optionsByConnectionId: Object.fromEntries(
      connections.map((connection) => {
        const channels = slackChannels[connection.connectionId]
        const listedChannels = typeof channels === 'string' || !channels ? [] : channels
        return [connection.connectionId, getConnectionOptions(connection, listedChannels)]
      })
    ),
    failuresByConnectionId,
    reload
  }
}

export default useChatChannels
