import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import {MoreVert as MoreVertIcon} from '~/ui/icons'
import type {MattermostProviderRow_integrationProvider$key} from '../../../../__generated__/MattermostProviderRow_integrationProvider.graphql'
import ProviderActions from '../../../../components/ProviderActions'
import RowInfoCopy from '../../../../components/Row/RowInfoCopy'
import {Button} from '../../../../ui/Button/Button'
import {useDialogState} from '../../../../ui/Dialog/useDialogState'
import {Menu} from '../../../../ui/Menu/Menu'
import {MenuContent} from '../../../../ui/Menu/MenuContent'
import {MenuItem} from '../../../../ui/Menu/MenuItem'
import MattermostDisconnectDialog from './MattermostDisconnectDialog'

interface Props {
  integrationProviderRef: MattermostProviderRow_integrationProvider$key
  orgName: string
  onChangeServer: () => void
}

const MattermostProviderRow = (props: Props) => {
  const {integrationProviderRef, orgName, onChangeServer} = props
  const integrationProvider = useFragment(
    graphql`
      fragment MattermostProviderRow_integrationProvider on IntegrationProviderSharedSecret {
        id
        serverBaseUrl
      }
    `,
    integrationProviderRef
  )
  const {id: providerId, serverBaseUrl} = integrationProvider
  const {isOpen, open, close} = useDialogState()
  if (!serverBaseUrl) return null
  return (
    <>
      <div className='flex flex-center items-center border-hairline border-t p-4'>
        <div className='flex min-w-0 flex-col px-2'>
          <div className='wrap-anywhere font-semibold text-fg-primary'>
            {serverBaseUrl.replace(/^https?:\/\//, '')}
          </div>
          <RowInfoCopy>Teams link their channels from Mattermost.</RowInfoCopy>
        </div>
        <ProviderActions>
          <Menu
            modal={false}
            trigger={
              <Button
                variant='flat'
                size='sm'
                className='p-2'
                aria-label='Mattermost server options'
              >
                <MoreVertIcon />
              </Button>
            }
          >
            <MenuContent>
              <MenuItem onSelect={onChangeServer}>Change server</MenuItem>
              <MenuItem onSelect={open}>Disconnect</MenuItem>
            </MenuContent>
          </Menu>
        </ProviderActions>
      </div>
      <MattermostDisconnectDialog
        isOpen={isOpen}
        onClose={close}
        providerId={providerId}
        orgName={orgName}
        serverUrl={serverBaseUrl}
      />
    </>
  )
}

export default MattermostProviderRow
