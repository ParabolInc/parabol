import type {ReactNode} from 'react'
import MattermostSVG from '../../../../components/MattermostSVG'
import MSTeamsSVG from '../../../../components/MSTeamsSVG'
import SlackSVG from '../../../../components/SlackSVG'
import SlackClientManager from '../../../../utils/SlackClientManager'
import type {ChatConnection} from './integrationLoginTypes'

export type ChatService = ChatConnection['service']

export interface ChatTool {
  service: ChatService
  title: string
  logo: ReactNode
  /** Where the tool shows a webhook's URL; Slack signs in instead */
  webhookHelp?: string
}

export const CHAT_TOOLS: readonly ChatTool[] = [
  {service: 'slack', title: 'Slack', logo: <SlackSVG />},
  {
    service: 'mattermost',
    title: 'Mattermost',
    logo: (
      <span className='flex text-fg-primary [&_path]:fill-current'>
        <MattermostSVG />
      </span>
    ),
    webhookHelp: 'Make one in Mattermost under Main Menu › Integrations › Incoming Webhooks.'
  },
  {
    service: 'msTeams',
    title: 'Microsoft Teams',
    logo: <MSTeamsSVG />,
    webhookHelp:
      'Make one in Microsoft Teams from the team’s … menu › Connectors › Incoming Webhook.'
  }
]

export const isChatToolAvailable = (service: ChatService) =>
  service === 'slack'
    ? SlackClientManager.isAvailable
    : !window.__ACTION__.mattermostWebhookIntegrationDisabled

export type WebhookTool = ChatTool & {service: 'mattermost' | 'msTeams'}

export const isWebhookTool = (tool: ChatTool): tool is WebhookTool => tool.service !== 'slack'
