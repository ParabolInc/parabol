import {notifierClientIntegrations} from '../../../../integrations/platform/registry'
import ChatConnectionCard from './ChatConnectionCard'
import type {ChatConnection, LoginProvider, ViewerTeam} from './integrationLoginTypes'

interface Props {
  connections: readonly ChatConnection[]
  providers: readonly LoginProvider[]
  viewerTeams: readonly ViewerTeam[]
}

const ChatConnectionCards = ({connections, providers, viewerTeams}: Props) => (
  <>
    {notifierClientIntegrations.map((definition) => {
      const {service} = definition
      const toolConnections = connections.filter((connection) => connection.service === service)
      if (toolConnections.length === 0) return null
      return (
        <ChatConnectionCard
          key={service}
          definition={definition}
          connections={toolConnections}
          provider={providers.find((provider) => provider.service === service)}
          viewerTeams={viewerTeams}
        />
      )
    })}
  </>
)

export default ChatConnectionCards
