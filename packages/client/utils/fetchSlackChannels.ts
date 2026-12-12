import SlackClientManager from './SlackClientManager'

export interface SlackChannel {
  id: string
  name: string
}

/** refused: Slack answered but won't list channels for the token, which signing in again fixes. unreachable: Slack didn't answer, or asked to slow down */
export type SlackChannelsFailure = 'refused' | 'unreachable'

/** The workspace's public channels and the private ones Parabol was added to, by name */
const fetchSlackChannels = async (
  botAccessToken: string
): Promise<SlackChannel[] | SlackChannelsFailure> => {
  const botManager = new SlackClientManager(botAccessToken)
  const [publicChannelRes, privateChannelRes] = await Promise.all([
    botManager.getConversationList(),
    botManager.getConversationList(['private_channel'])
  ]).catch(() => [null, null] as const)
  if (!publicChannelRes) return 'unreachable'
  if (!publicChannelRes.ok) {
    return publicChannelRes.error === 'ratelimited' ? 'unreachable' : 'refused'
  }
  const privateChannels = privateChannelRes?.ok ? privateChannelRes.channels : []
  const channels: SlackChannel[] = [...privateChannels, ...publicChannelRes.channels].map(
    ({id, name}) => ({id, name})
  )
  return channels.sort((a, b) => (a.name > b.name ? 1 : -1))
}

export default fetchSlackChannels
