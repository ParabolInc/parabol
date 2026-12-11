import {ErrorOutline} from '~/ui/icons'
import {Button} from '../../../../ui/Button/Button'
import getIntegrationPlacesLabel from './getIntegrationPlacesLabel'
import type {IntegrationLogin, ViewerOrganization} from './integrationLoginTypes'

interface Props {
  login: IntegrationLogin
  hasOtherLogins: boolean
  viewerOrganizations: readonly ViewerOrganization[]
  /** Absent when the viewer can no longer sign in to the login's provider */
  onReconnect: (() => void) | undefined
}

const IntegrationLoginStatus = ({
  login,
  hasOtherLogins,
  viewerOrganizations,
  onReconnect
}: Props) => {
  const {isDefault, expiredAt} = login
  if (expiredAt) {
    return (
      <div className='flex min-h-8 items-center gap-3 pl-8 text-[13px] text-fg-secondary'>
        <span className='flex min-w-0 flex-1 items-center gap-2'>
          <ErrorOutline className='text-[18px] text-fg-error' />
          <span className='font-semibold text-fg-primary'>Sign-in expired.</span>
        </span>
        {onReconnect && (
          <Button variant='outline' className='h-8 px-3 text-[13px]' onClick={onReconnect}>
            Reconnect
          </Button>
        )}
      </div>
    )
  }
  // a lone default is used everywhere, which needs no saying
  if (isDefault && !hasOtherLogins) return null
  return (
    <div className='pr-2 pl-8 text-[13px] text-fg-secondary leading-5'>
      {isDefault ? 'Default' : getIntegrationPlacesLabel(login, viewerOrganizations)}
    </div>
  )
}

export default IntegrationLoginStatus
