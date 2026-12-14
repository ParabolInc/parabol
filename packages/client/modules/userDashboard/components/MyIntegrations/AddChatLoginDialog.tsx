import {useState} from 'react'
import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'
import TeamSelect from './TeamSelect'
import useConnectIntegration from './useConnectIntegration'

interface Props {
  isOpen: boolean
  onClose: () => void
  definition: NotifierClientIntegration
  provider: LoginProvider
  viewerTeams: readonly ViewerTeam[]
}

const AddChatLoginDialog = ({isOpen, onClose, definition, provider, viewerTeams}: Props) => {
  const {title} = definition
  const teams = [...viewerTeams].sort((teamA, teamB) => teamA.name.localeCompare(teamB.name))
  const [pickedTeamId, setPickedTeamId] = useState<string>()
  const teamId = pickedTeamId ?? teams[0]?.id
  const [connect, submitting] = useConnectIntegration(viewerTeams)
  const lonelyTeamName = teams.length === 1 ? teams[0]?.name : undefined
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <DialogTitle className='mb-1 pr-8'>Add a {title} workspace</DialogTitle>
        <p className='m-0 text-fg-secondary text-sm leading-5'>
          {title} asks you to pick a channel. Parabol posts{' '}
          {lonelyTeamName ? `${lonelyTeamName}’s` : 'the team’s'} meetings there, and you can change
          it later in Notification settings.
        </p>
        {teams.length > 1 && teamId && (
          <TeamSelect label='Team' teams={teams} value={teamId} onChange={setPickedTeamId} />
        )}
        <DialogActions className='mt-4'>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='primary'
            size='md'
            disabled={!teamId || submitting}
            onClick={() => teamId && connect(provider, {teamId, onConnected: onClose})}
          >
            Continue to {title}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default AddChatLoginDialog
