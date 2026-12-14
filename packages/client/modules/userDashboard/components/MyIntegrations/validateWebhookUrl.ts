import isMSTeamsAppLink, {MS_TEAMS_APP_LINK_ERROR} from '../../../../utils/isMSTeamsAppLink'
import linkify from '../../../../utils/linkify'
import type {ChatService} from './chatTools'

/** Why a webhook URL can't be saved, or an empty string when it can */
const validateWebhookUrl = (service: ChatService, webhookUrl: string) => {
  if (!webhookUrl) return 'Paste the webhook’s URL'
  if (!linkify.match(webhookUrl)) return 'That doesn’t look like a URL'
  if (service === 'msTeams' && isMSTeamsAppLink(webhookUrl)) return MS_TEAMS_APP_LINK_ERROR
  return ''
}

export default validateWebhookUrl
