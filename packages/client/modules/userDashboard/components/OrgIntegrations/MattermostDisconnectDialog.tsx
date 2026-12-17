import useRemoveIntegrationProviderMutation from '../../../../mutations/useRemoveIntegrationProviderMutation'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'

interface Props {
  isOpen: boolean
  onClose: () => void
  providerId: string
  orgName: string
  serverUrl: string
}

const MattermostDisconnectDialog = (props: Props) => {
  const {isOpen, onClose, providerId, orgName, serverUrl} = props
  const [removeProvider, submitting] = useRemoveIntegrationProviderMutation()
  const disconnect = () => {
    removeProvider({variables: {providerId}}, {onSuccess: onClose})
  }
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <DialogTitle className='mb-3 pr-8'>Disconnect Mattermost?</DialogTitle>
        <p className='wrap-anywhere m-0 text-fg-secondary text-sm leading-5'>
          Parabol stops posting to{' '}
          <span className='font-semibold text-fg-primary'>{serverUrl}</span> and unlinks every
          channel {orgName}’s teams linked there. People can’t link channels from Mattermost until
          you connect a server again.
        </p>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='primary' size='md' disabled={submitting} onClick={disconnect}>
            Disconnect
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default MattermostDisconnectDialog
