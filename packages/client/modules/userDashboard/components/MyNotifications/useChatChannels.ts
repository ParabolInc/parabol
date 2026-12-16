import {useCallback, useEffect, useState} from 'react'
import type {
  ChatChannel,
  ChatChannelsFailure
} from '../../../../integrations/platform/ClientIntegrationDefinition'
import {
  getNotifierClientIntegration,
  notifierClientIntegrations
} from '../../../../integrations/platform/registry'
import {type ChatChannels, getConnectionOptions} from './chatChannelOptions'
import type {ChatConnection, ChatLoginProvider} from './notificationSettingsTypes'

type ChannelsByConnectionId = Record<string, readonly ChatChannel[] | ChatChannelsFailure>

/** Every channel each of the viewer's chat connections can post to. A webhook only has the one it was made for */
const useChatChannels = (
  connections: readonly ChatConnection[],
  providers: readonly ChatLoginProvider[]
): ChatChannels => {
  const [listedChannels, setListedChannels] = useState<ChannelsByConnectionId>({})
  const [loadCount, setLoadCount] = useState(0)
  const reload = useCallback(() => setLoadCount((count) => count + 1), [])
  const connectionTokens = connections
    .filter(({accessToken}) => accessToken)
    .map(({service, connectionId, accessToken}) => `${service} ${connectionId} ${accessToken}`)
    .join('\n')
  useEffect(() => {
    if (!connectionTokens) return
    let isCurrent = true
    const loadChannels = async () => {
      const channelsByConnection = await Promise.all(
        connectionTokens.split('\n').map(async (connectionToken) => {
          const [service, connectionId, accessToken] = connectionToken.split(' ')
          const {fetchChannels} = getNotifierClientIntegration(service!)?.capabilities.notify ?? {}
          return [connectionId!, (await fetchChannels?.(accessToken!)) ?? []] as const
        })
      )
      if (isCurrent) setListedChannels(Object.fromEntries(channelsByConnection))
    }
    loadChannels()
    return () => {
      isCurrent = false
    }
  }, [connectionTokens, loadCount])
  const failuresByConnectionId: ChatChannels['failuresByConnectionId'] = {}
  Object.entries(listedChannels).forEach(([connectionId, channels]) => {
    if (typeof channels === 'string') failuresByConnectionId[connectionId] = channels
  })
  return {
    optionsByConnectionId: Object.fromEntries(
      connections.map((connection) => {
        const channels = listedChannels[connection.connectionId]
        const connectionChannels = typeof channels === 'string' || !channels ? [] : channels
        return [connection.connectionId, getConnectionOptions(connection, connectionChannels)]
      })
    ),
    failuresByConnectionId,
    loginTools: notifierClientIntegrations.flatMap((definition) => {
      const provider = providers.find(({service}) => service === definition.service)
      return provider ? [{definition, provider}] : []
    }),
    reload
  }
}

export default useChatChannels
