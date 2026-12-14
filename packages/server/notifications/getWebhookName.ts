/** What to call a webhook: the host it posts to, which tells two webhooks of one chat tool apart */
const getWebhookName = (webhookUrl: string | null | undefined, chatToolTitle: string) =>
  URL.parse(webhookUrl ?? '')?.host ?? chatToolTitle

export default getWebhookName
