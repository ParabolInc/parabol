import {useEffect, useState} from 'react'
import type {ChatChannel} from '../integrations/platform/ClientIntegrationDefinition'
import {getNotifierClientIntegration} from '../integrations/platform/registry'

interface ChatConnection {
  service: string
  accessToken?: string | null
  directChannelId?: string | null
}

/** The channels a chat connection can post to, led by the one that reaches its owner alone */
const useChatChannelList = (connection: ChatConnection | null | undefined) => {
  const [channels, setChannels] = useState<ChatChannel[]>([])
  useEffect(() => {
    if (!connection?.accessToken) return
    const {service, accessToken, directChannelId} = connection
    const {fetchChannels} = getNotifierClientIntegration(service)?.capabilities.notify ?? {}
    if (!fetchChannels) return
    let isMounted = true
    const getChannels = async () => {
      const availableChannels = await fetchChannels(accessToken)
      if (!isMounted || typeof availableChannels === 'string') return
      const directChannels = directChannelId ? [{id: directChannelId, name: '@Parabol'}] : []
      setChannels([...directChannels, ...availableChannels])
    }
    getChannels().catch(() => {
      /*ignore*/
    })
    return () => {
      isMounted = false
    }
  }, [connection])
  return channels
}

export default useChatChannelList
