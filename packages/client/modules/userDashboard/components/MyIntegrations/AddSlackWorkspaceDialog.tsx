import {useState} from 'react'
import useConnectSlack from '../../../../hooks/useConnectSlack'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import getTeamsWithoutSlack from './getTeamsWithoutSlack'
import type {ViewerTeam} from './integrationLoginTypes'
import TeamSelect from './TeamSelect'

interface Props {
  isOpen: boolean
  onClose: () => void
  viewerTeams: readonly ViewerTeam[]
}

const AddSlackWorkspaceDialog = ({isOpen, onClose, viewerTeams}: Props) => {
  const teams = getTeamsWithoutSlack(viewerTeams)
  const hasTeamsWithSlack = teams.length < viewerTeams.length
  const [pickedTeamId, setPickedTeamId] = useState<string>()
  const teamId = pickedTeamId ?? teams[0]?.id
  const [connectSlack, submitting] = useConnectSlack()
  const lonelyTeamName = teams.length === 1 ? teams[0]?.name : undefined
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <DialogTitle className='mb-1 pr-8'>Add a Slack workspace</DialogTitle>
        <p className='m-0 text-fg-secondary text-sm leading-5'>
          Slack asks you to pick a channel. Parabol posts{' '}
          {lonelyTeamName ? `${lonelyTeamName}’s` : 'the team’s'} meetings there, and you can change
          it later in Notification settings.
          {hasTeamsWithSlack && ' Teams already connected to Slack aren’t listed.'}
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
            onClick={() => teamId && connectSlack(teamId, onClose)}
          >
            Continue to Slack
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default AddSlackWorkspaceDialog
