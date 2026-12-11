import useRemoveIntegrationMutation from '../../../../mutations/useRemoveIntegrationMutation'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import getIntegrationLoginName from './getIntegrationLoginName'
import type {IntegrationLogin} from './integrationLoginTypes'

interface Props {
  isOpen: boolean
  onClose: () => void
  login: IntegrationLogin
  serviceTitle: string
}

const DisconnectIntegrationDialog = ({isOpen, onClose, login, serviceTitle}: Props) => {
  const [removeIntegration, submitting] = useRemoveIntegrationMutation()
  const disconnect = () => {
    removeIntegration({variables: {integrationId: login.id}}, {onSuccess: onClose})
  }
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <DialogTitle className='mb-3'>Disconnect {serviceTitle}?</DialogTitle>
        <p className='m-0 text-fg-secondary text-sm leading-5'>
          <span className='wrap-anywhere font-semibold text-fg-primary'>
            {getIntegrationLoginName(login) ?? 'This login'}
          </span>{' '}
          will be disconnected everywhere it is used, on all of your teams. You can connect it again
          at any time.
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

export default DisconnectIntegrationDialog
