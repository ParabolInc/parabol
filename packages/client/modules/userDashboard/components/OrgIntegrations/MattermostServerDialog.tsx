import {useState} from 'react'
import parseMattermostServerUrl from '../../../../components/MattermostConnect/parseMattermostServerUrl'
import useAddIntegrationProviderMutation from '../../../../mutations/useAddIntegrationProviderMutation'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import {Input} from '../../../../ui/Input/Input'
import getMutationError from '../../../../utils/relay/getMutationError'
import MattermostServerChangeWarning from './MattermostServerChangeWarning'

interface Props {
  orgId: string
  orgName: string
  pinnedServerUrl: string | null
  linkedServerUrl: string | null
  onClose: () => void
}

const MattermostServerDialog = (props: Props) => {
  const {orgId, orgName, pinnedServerUrl, linkedServerUrl, onClose} = props
  const [serverInput, setServerInput] = useState(linkedServerUrl ?? pinnedServerUrl ?? '')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [addIntegrationProvider, submitting] = useAddIntegrationProviderMutation()
  const serverUrl = parseMattermostServerUrl(serverInput.trim())
  const isMovingServer = !!pinnedServerUrl && !!serverUrl && serverUrl !== pinnedServerUrl

  const connect = () => {
    if (!serverUrl) {
      setErrorMessage('Enter the address you open Mattermost at, starting with https://')
      return
    }
    if (serverUrl === pinnedServerUrl) {
      onClose()
      return
    }
    setErrorMessage(null)
    addIntegrationProvider({
      variables: {
        input: {
          orgId,
          scope: 'org',
          service: 'mattermost',
          authStrategy: 'sharedSecret',
          sharedSecretMetadataInput: {serverBaseUrl: serverUrl}
        }
      },
      onCompleted: onClose,
      onError: (error) => setErrorMessage(getMutationError(error).message)
    })
  }

  return (
    <Dialog isOpen onClose={onClose}>
      <DialogContent className='md:w-[520px]'>
        <DialogTitle className='mb-3 pr-8'>
          {pinnedServerUrl ? 'Change Mattermost server' : 'Connect Mattermost'}
        </DialogTitle>
        <form
          className='flex flex-col gap-4'
          onSubmit={(e) => {
            e.preventDefault()
            connect()
          }}
        >
          <p className='m-0 text-fg-secondary text-sm leading-5'>
            Parabol sends {orgName}’s meeting updates to the channels its teams link on this server.
            The Parabol plugin must be installed there.
          </p>
          <label className='flex flex-col gap-1 font-semibold text-fg-primary text-sm'>
            Mattermost server
            <Input
              autoFocus={!linkedServerUrl}
              className='font-normal placeholder:text-fg-muted'
              placeholder='https://mattermost.example.com'
              value={serverInput}
              onChange={(e) => setServerInput(e.target.value)}
            />
          </label>
          {linkedServerUrl && (
            <p className='m-0 text-fg-secondary text-sm leading-5'>
              Only continue if you opened this page from your own Mattermost server’s System
              Console.
            </p>
          )}
          {isMovingServer && (
            <MattermostServerChangeWarning orgName={orgName} pinnedServerUrl={pinnedServerUrl} />
          )}
          {errorMessage && (
            <p role='alert' className='m-0 font-semibold text-fg-error text-sm'>
              {errorMessage}
            </p>
          )}
          <DialogActions className='mt-2'>
            <Button variant='outline' size='md' type='button' onClick={onClose}>
              Cancel
            </Button>
            <Button variant='primary' size='md' type='submit' disabled={submitting}>
              {isMovingServer ? 'Unlink channels and move' : pinnedServerUrl ? 'Save' : 'Connect'}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default MattermostServerDialog
