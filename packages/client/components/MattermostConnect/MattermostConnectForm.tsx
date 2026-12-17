import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MattermostConnectForm_viewer$key} from '../../__generated__/MattermostConnectForm_viewer.graphql'
import useAddIntegrationProviderMutation from '../../mutations/useAddIntegrationProviderMutation'
import {Button} from '../../ui/Button/Button'
import {RadioGroup} from '../../ui/RadioGroup/RadioGroup'
import getMutationError from '../../utils/relay/getMutationError'
import DialogContent from '../DialogContent'
import DialogTitle from '../DialogTitle'
import InviteDialog from '../InviteDialog'
import TeamInvitationWrapper from '../TeamInvitationWrapper'
import MattermostConnectOrgOption from './MattermostConnectOrgOption'
import MattermostConnectServerChangeWarning from './MattermostConnectServerChangeWarning'
import MattermostConnectServerIntro from './MattermostConnectServerIntro'

interface Props {
  viewerRef: MattermostConnectForm_viewer$key
  serverUrl: string
  onConnected: (orgId: string) => void
}

const MattermostConnectForm = (props: Props) => {
  const {viewerRef, serverUrl, onConnected} = props
  const {organizations} = useFragment(
    graphql`
      fragment MattermostConnectForm_viewer on User {
        organizations {
          id
          name
          isOrgAdmin
          integrationProviders {
            id
            mattermostServerUrl
          }
        }
      }
    `,
    viewerRef
  )
  const adminOrgs = organizations
    .filter(({isOrgAdmin}) => isOrgAdmin)
    .map(({id, name, integrationProviders}) => ({
      id,
      name,
      pinnedServerUrl: integrationProviders.mattermostServerUrl ?? null
    }))
  const connectableOrgs = adminOrgs.filter(({pinnedServerUrl}) => pinnedServerUrl !== serverUrl)
  const [pickedOrgId, setPickedOrgId] = useState(
    connectableOrgs.length === 1 ? connectableOrgs[0]!.id : ''
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [addIntegrationProvider, submitting] = useAddIntegrationProviderMutation()
  const pickedOrg = connectableOrgs.find(({id}) => id === pickedOrgId)
  const isMovingServer = !!pickedOrg?.pinnedServerUrl

  const connect = () => {
    if (!pickedOrg) return
    setErrorMessage(null)
    addIntegrationProvider({
      variables: {
        input: {
          orgId: pickedOrg.id,
          scope: 'org',
          service: 'mattermost',
          authStrategy: 'sharedSecret',
          sharedSecretMetadataInput: {serverBaseUrl: serverUrl}
        }
      },
      onCompleted: () => onConnected(pickedOrg.id),
      onError: (error) => setErrorMessage(getMutationError(error).message)
    })
  }

  return (
    <TeamInvitationWrapper>
      <InviteDialog className='w-full max-w-lg'>
        <DialogTitle>Connect Mattermost</DialogTitle>
        <DialogContent className='flex flex-col gap-5'>
          <MattermostConnectServerIntro serverUrl={serverUrl} />
          <div className='flex flex-col gap-3'>
            <p className='m-0 font-semibold'>Organization</p>
            <RadioGroup
              aria-label='Organization'
              className='gap-3'
              value={pickedOrgId}
              onValueChange={setPickedOrgId}
            >
              {adminOrgs.map(({id, name, pinnedServerUrl}) => (
                <MattermostConnectOrgOption
                  key={id}
                  orgId={id}
                  name={name}
                  pinnedServerUrl={pinnedServerUrl}
                  serverUrl={serverUrl}
                />
              ))}
            </RadioGroup>
            {connectableOrgs.length === 0 && (
              <p className='m-0 text-fg-secondary'>
                {adminOrgs.length === 1
                  ? `${adminOrgs[0]!.name} is already connected to this server.`
                  : 'Every organization you administer is already connected to this server.'}{' '}
                Team members can link channels from Mattermost.
              </p>
            )}
          </div>
          {pickedOrg?.pinnedServerUrl && (
            <MattermostConnectServerChangeWarning
              orgName={pickedOrg.name}
              pinnedServerUrl={pickedOrg.pinnedServerUrl}
            />
          )}
          {errorMessage && (
            <p role='alert' className='m-0 text-fg-error'>
              {errorMessage}
            </p>
          )}
          <div className='flex justify-end'>
            <Button
              variant='primary'
              size='md'
              disabled={!pickedOrg || submitting}
              onClick={connect}
            >
              {isMovingServer ? 'Unlink channels and move' : 'Connect'}
            </Button>
          </div>
        </DialogContent>
      </InviteDialog>
    </TeamInvitationWrapper>
  )
}

export default MattermostConnectForm
