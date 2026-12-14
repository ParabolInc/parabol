import {useState} from 'react'
import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import AddChatConnectionDialog from './AddChatConnectionDialog'
import AddIntegrationTile from './AddIntegrationTile'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'

interface Props {
  definition: NotifierClientIntegration
  provider: LoginProvider | undefined
  viewerTeams: readonly ViewerTeam[]
}

const AddChatToolTile = ({definition, provider, viewerTeams}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const {Icon, title} = definition
  return (
    <>
      <AddIntegrationTile logo={<Icon />} title={title} onClick={() => setIsOpen(true)} />
      <AddChatConnectionDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        definition={definition}
        provider={provider}
        viewerTeams={viewerTeams}
      />
    </>
  )
}

export default AddChatToolTile
