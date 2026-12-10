import {Link} from '@tanstack/react-router'
import type {SupportStartOrg} from '../../hooks/useSupportStartOrgs'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {MailOutline, Send} from '../../ui/icons'
import getSelectionSearch from './getSelectionSearch'
import NEW_SUPPORT_THREAD_ID from './support/NEW_SUPPORT_THREAD_ID'

interface Props {
  startOrgs: readonly SupportStartOrg[]
}

const buttonClassName = cn('gap-1.5', focusOutlineClassName)

const NotificationsListFoot = ({startOrgs}: Props) => {
  if (startOrgs.length === 0) return null
  const {SUPPORT_EMAIL_ENABLED, SUPPORT_EMAIL_ADDRESS} = window.__ACTION__
  return (
    <div className='flex shrink-0 gap-2 border-hairline border-t px-4 pt-3 pb-4'>
      <Button asChild variant='outline' size='md' className={cn(buttonClassName, 'min-w-0 flex-1')}>
        <Link
          to='/notifications'
          search={getSelectionSearch({kind: 'supportThread', id: NEW_SUPPORT_THREAD_ID})}
        >
          <Send className='size-4' />
          Message Parabol
        </Link>
      </Button>
      {SUPPORT_EMAIL_ENABLED && (
        <Button asChild variant='outline' size='md' className={buttonClassName}>
          <a href={`mailto:${SUPPORT_EMAIL_ADDRESS}`} aria-label='Email Parabol Support'>
            <MailOutline className='size-4' />
            Email us
          </a>
        </Button>
      )}
    </div>
  )
}

export default NotificationsListFoot
