import type {TIntegrationProvider} from '../postgres/types/IntegrationProvider'

const WEBHOOK_TITLES = {mattermost: 'Mattermost', msTeams: 'Microsoft Teams'} as const

/** What to call a webhook: the host it posts to, which tells two webhooks of one chat tool apart */
const getWebhookName = (
  provider: Pick<TIntegrationProvider, 'webhookUrl'> & {service: 'mattermost' | 'msTeams'}
) => URL.parse(provider.webhookUrl ?? '')?.host ?? WEBHOOK_TITLES[provider.service]

export default getWebhookName
