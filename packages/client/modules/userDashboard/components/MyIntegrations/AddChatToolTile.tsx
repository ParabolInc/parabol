import {useState} from 'react'
import AddChatConnectionDialog from './AddChatConnectionDialog'
import AddIntegrationTile from './AddIntegrationTile'
import type {ChatTool} from './chatTools'
import type {ViewerTeam} from './integrationLoginTypes'

interface Props {
  tool: ChatTool
  viewerTeams: readonly ViewerTeam[]
}

const AddChatToolTile = ({tool, viewerTeams}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <AddIntegrationTile logo={tool.logo} title={tool.title} onClick={() => setIsOpen(true)} />
      <AddChatConnectionDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        tool={tool}
        viewerTeams={viewerTeams}
      />
    </>
  )
}

export default AddChatToolTile
