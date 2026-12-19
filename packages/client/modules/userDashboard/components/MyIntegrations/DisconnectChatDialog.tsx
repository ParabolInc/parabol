import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import useRemoveIntegrationMutation from '../../../../mutations/useRemoveIntegrationMutation'
import useRemoveIntegrationProviderMutation from '../../../../mutations/useRemoveIntegrationProviderMutation'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import getChatConnectionLabel from './getChatConnectionLabel'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'

interface Props {
  isOpen: boolean
  onClose: () => void
  definition: NotifierClientIntegration
  connection: ChatConnection | null
  viewerTeams: readonly ViewerTeam[]
}

const DisconnectChatDialog = ({isOpen, onClose, definition, connection, viewerTeams}: Props) => {
  const [removeIntegration, isRemovingLogin] = useRemoveIntegrationMutation()
  const [removeProvider, isRemovingProvider] = useRemoveIntegrationProviderMutation()
  if (!connection) return null
  const {name, detail} = getChatConnectionLabel(connection, viewerTeams)
  const {connectionId, provider} = connection
  const hasChosenChannels = !!definition.capabilities.notify.fetchChannels
  // a webhook is its team's, so it goes for everyone who turned it on. A login is the viewer's own
  const disconnect = () => {
    if (provider) {
      removeProvider({variables: {providerId: provider.id}}, {onSuccess: onClose})
    } else {
      removeIntegration({variables: {integrationId: connectionId}}, {onSuccess: onClose})
    }
  }
  const placeName = <span className='wrap-anywhere font-semibold text-fg-primary'>{name}</span>
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <DialogTitle className='mb-3 pr-8'>Disconnect {definition.title}?</DialogTitle>
        <p className='m-0 text-fg-secondary text-sm leading-5'>
          {!provider ? (
            <>
              Parabol stops posting to {placeName} on all of your teams
              {hasChosenChannels && ' and forgets the channels you chose there'}.
            </>
          ) : (
            <>
              Parabol stops posting{' '}
              {detail ? (
                <>
                  {placeName}’s notifications to {detail}
                </>
              ) : (
                <>to {placeName}</>
              )}
              .
            </>
          )}{' '}
          You can connect it again at any time.
        </p>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='primary'
            size='md'
            disabled={isRemovingLogin || isRemovingProvider}
            onClick={disconnect}
          >
            Disconnect
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default DisconnectChatDialog
