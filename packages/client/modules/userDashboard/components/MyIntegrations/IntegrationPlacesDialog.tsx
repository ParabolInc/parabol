import type {MyIntegrations_viewer$data} from '../../../../__generated__/MyIntegrations_viewer.graphql'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import IntegrationPlacesForm from './IntegrationPlacesForm'
import type {IntegrationLogin} from './integrationLoginTypes'

interface Props {
  isOpen: boolean
  onClose: () => void
  login: IntegrationLogin
  /** Every login the viewer has for this service, this one included */
  serviceLogins: readonly IntegrationLogin[]
  serviceTitle: string
  viewer: MyIntegrations_viewer$data
}

const IntegrationPlacesDialog = ({isOpen, onClose, ...formProps}: Props) => {
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:w-[480px]'>
        <IntegrationPlacesForm onClose={onClose} {...formProps} />
      </DialogContent>
    </Dialog>
  )
}

export default IntegrationPlacesDialog
