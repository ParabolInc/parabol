import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import {Button} from '../../ui/Button/Button'
import {RadioGroup} from '../../ui/RadioGroup/RadioGroup'
import DialogContent from '../DialogContent'
import DialogTitle from '../DialogTitle'
import InviteDialog from '../InviteDialog'
import TeamInvitationWrapper from '../TeamInvitationWrapper'
import MattermostConnectOrgOption from './MattermostConnectOrgOption'

interface AdminOrg {
  id: string
  name: string
  pinnedServerUrl: string | null
}

interface Props {
  adminOrgs: AdminOrg[]
  serverUrl: string
}

const MattermostConnectOrgPicker = (props: Props) => {
  const {adminOrgs, serverUrl} = props
  const [pickedOrgId, setPickedOrgId] = useState('')
  const navigate = useNavigate()
  const goToOrgIntegrations = () => {
    navigate({
      to: '/me/organizations/$orgId/integrations',
      params: {orgId: pickedOrgId},
      search: {mattermostServer: serverUrl},
      replace: true
    })
  }
  return (
    <TeamInvitationWrapper>
      <InviteDialog className='w-full max-w-lg'>
        <DialogTitle>Connect Mattermost</DialogTitle>
        <DialogContent className='flex flex-col gap-5'>
          <p className='wrap-anywhere m-0'>
            Which organization should use <span className='font-semibold'>{serverUrl}</span>?
          </p>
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
          <div className='flex justify-end'>
            <Button
              variant='primary'
              size='md'
              disabled={!pickedOrgId}
              onClick={goToOrgIntegrations}
            >
              Continue
            </Button>
          </div>
        </DialogContent>
      </InviteDialog>
    </TeamInvitationWrapper>
  )
}

export default MattermostConnectOrgPicker
