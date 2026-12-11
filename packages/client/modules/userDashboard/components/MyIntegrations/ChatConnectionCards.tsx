import MattermostSVG from '../../../../components/MattermostSVG'
import MSTeamsSVG from '../../../../components/MSTeamsSVG'
import SlackSVG from '../../../../components/SlackSVG'
import ChatConnectionCard from './ChatConnectionCard'

interface Props {
  connections: readonly {
    service: string
    connectionId: string
    name: string
    accountName?: string | null
  }[]
}

const CHAT_TOOLS = [
  {service: 'slack', title: 'Slack', logo: <SlackSVG />},
  {service: 'mattermost', title: 'Mattermost', logo: <MattermostSVG />},
  {service: 'msTeams', title: 'Microsoft Teams', logo: <MSTeamsSVG />}
]

const ChatConnectionCards = ({connections}: Props) => (
  <>
    {CHAT_TOOLS.map(({service, title, logo}) => {
      const toolConnections = connections.filter((connection) => connection.service === service)
      if (toolConnections.length === 0) return null
      return (
        <ChatConnectionCard key={service} title={title} logo={logo} connections={toolConnections} />
      )
    })}
  </>
)

export default ChatConnectionCards
