import linkify from '../../../../utils/linkify'

/** Why no chat tool could take this as a webhook's URL, or an empty string when one could */
const validateWebhookUrl = (webhookUrl: string) => {
  if (!webhookUrl) return 'Paste the webhook’s URL'
  if (!linkify.match(webhookUrl)) return 'That doesn’t look like a URL'
  return ''
}

export default validateWebhookUrl
