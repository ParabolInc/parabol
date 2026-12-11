import SlackClientManager from './SlackClientManager'

export interface SlackChannel {
  id: string
  name: string
}

/** The workspace's public channels and the private ones Parabol was added to, by name. Null when Slack refuses the token or can't be reached */
const fetchSlackChannels = async (botAccessToken: string) => {
  const botManager = new SlackClientManager(botAccessToken)
  const [publicChannelRes, privateChannelRes] = await Promise.all([
    botManager.getConversationList(),
    botManager.getConversationList(['private_channel'])
  ]).catch(() => [null, null] as const)
  if (!publicChannelRes?.ok) return null
  const privateChannels = privateChannelRes?.ok ? privateChannelRes.channels : []
  const channels: SlackChannel[] = [...privateChannels, ...publicChannelRes.channels].map(
    ({id, name}) => ({id, name})
  )
  return channels.sort((a, b) => (a.name > b.name ? 1 : -1))
}

export default fetchSlackChannels
