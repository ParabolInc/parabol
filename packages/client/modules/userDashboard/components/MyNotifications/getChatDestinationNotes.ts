import type {NotificationWay} from './notificationSettingsTypes'
import {notificationWayNames} from './notificationWays'

const joinNames = (ways: readonly NotificationWay[]) => {
  const names = ways.map((way) => notificationWayNames[way])
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
}

const getChatDestinationNotes = (chatWays: readonly NotificationWay[]) => {
  if (chatWays.length === 0) return {meetings: null, aboutYou: null}
  const webhookWays = chatWays.filter((way) => way !== 'slack')
  const hasSlack = chatWays.includes('slack')
  const post = chatWays.length > 1 ? 'post' : 'posts'
  const use = webhookWays.length > 1 ? 'use' : 'uses'
  const webhookNote = `${joinNames(webhookWays)} ${use} the team’s channel`
  return {
    meetings: `${joinNames(chatWays)} ${post} these in each team’s channel`,
    aboutYou: !hasSlack
      ? webhookNote
      : webhookWays.length === 0
        ? 'Slack sends these to you as a direct message'
        : `Slack sends these to you directly. ${webhookNote}`
  }
}

export default getChatDestinationNotes
