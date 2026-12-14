import ChatConnectionCard from './ChatConnectionCard'
import {CHAT_TOOLS} from './chatTools'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'

interface Props {
  connections: readonly ChatConnection[]
  viewerTeams: readonly ViewerTeam[]
}

const ChatConnectionCards = ({connections, viewerTeams}: Props) => (
  <>
    {CHAT_TOOLS.map((tool) => {
      const toolConnections = connections.filter(({service}) => service === tool.service)
      if (toolConnections.length === 0) return null
      return (
        <ChatConnectionCard
          key={tool.service}
          tool={tool}
          connections={toolConnections}
          viewerTeams={viewerTeams}
        />
      )
    })}
  </>
)

export default ChatConnectionCards
