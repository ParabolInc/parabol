import {useNavigate} from '@tanstack/react-router'
import type {ReactNode} from 'react'
import {Button} from '../../ui/Button/Button'
import DialogContent from '../DialogContent'
import DialogTitle from '../DialogTitle'
import InviteDialog from '../InviteDialog'
import TeamInvitationWrapper from '../TeamInvitationWrapper'

interface Props {
  title: string
  children: ReactNode
}

const MattermostConnectNotice = (props: Props) => {
  const {title, children} = props
  const navigate = useNavigate()
  return (
    <TeamInvitationWrapper>
      <InviteDialog className='w-full max-w-md'>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <div className='wrap-anywhere flex flex-col gap-2'>{children}</div>
          <div className='flex justify-end pt-6'>
            <Button variant='outline' size='md' onClick={() => navigate({to: '/meetings'})}>
              Go to Parabol
            </Button>
          </div>
        </DialogContent>
      </InviteDialog>
    </TeamInvitationWrapper>
  )
}

export default MattermostConnectNotice
