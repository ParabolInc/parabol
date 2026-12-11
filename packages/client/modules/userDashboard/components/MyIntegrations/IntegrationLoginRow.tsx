import {useState} from 'react'
import type {MyIntegrations_viewer$data} from '../../../../__generated__/MyIntegrations_viewer.graphql'
import {initials} from '../../../../shared/initials'
import {Button} from '../../../../ui/Button/Button'
import DisconnectIntegrationDialog from './DisconnectIntegrationDialog'
import getIntegrationLoginName from './getIntegrationLoginName'
import IntegrationLoginIdentity from './IntegrationLoginIdentity'
import IntegrationLoginStatus from './IntegrationLoginStatus'
import IntegrationOptionsMenu from './IntegrationOptionsMenu'
import IntegrationPlacesDialog from './IntegrationPlacesDialog'
import type {IntegrationLogin, LoginProvider} from './integrationLoginTypes'

interface Props {
  login: IntegrationLogin
  loginIndex: number | undefined
  /** Every login the viewer has for this service, this one included */
  serviceLogins: readonly IntegrationLogin[]
  serviceTitle: string
  /** The login's provider when the viewer can still sign in to it */
  reconnectProvider: LoginProvider | undefined
  onReconnect: (provider: LoginProvider) => void
  viewer: MyIntegrations_viewer$data
}

const IntegrationLoginRow = (props: Props) => {
  const {login, loginIndex, serviceLogins, serviceTitle, reconnectProvider, onReconnect, viewer} =
    props
  const [isPlacesOpen, setIsPlacesOpen] = useState(false)
  const [isDisconnectOpen, setIsDisconnectOpen] = useState(false)
  const name = getIntegrationLoginName(login)
  const {isDefault, expiredAt, provider} = login
  // a login to an organization's or team's own provider only ever works there
  const canChangePlaces = !isDefault && !expiredAt && provider.scope === 'global'
  return (
    <div className='py-1.5 pr-3 pl-4 sm:pl-16'>
      <div className='flex min-h-8 items-center gap-2'>
        <IntegrationLoginIdentity
          name={name}
          viewerInitials={initials(viewer.preferredName)}
          loginIndex={loginIndex}
          className='flex-1'
        />
        {canChangePlaces && (
          <Button
            variant='flat'
            className='px-2 py-1 font-semibold text-[13px] text-accent-strong leading-5'
            onClick={() => setIsPlacesOpen(true)}
          >
            Change
          </Button>
        )}
        <IntegrationOptionsMenu
          ariaLabel={`${name ?? `${serviceTitle} login`} options`}
          options={[{label: 'Disconnect', onSelect: () => setIsDisconnectOpen(true)}]}
        />
      </div>
      <IntegrationLoginStatus
        login={login}
        hasOtherLogins={serviceLogins.length > 1}
        viewerOrganizations={viewer.organizations}
        onReconnect={reconnectProvider && (() => onReconnect(reconnectProvider))}
      />
      <IntegrationPlacesDialog
        isOpen={isPlacesOpen}
        onClose={() => setIsPlacesOpen(false)}
        login={login}
        serviceLogins={serviceLogins}
        serviceTitle={serviceTitle}
        viewer={viewer}
      />
      <DisconnectIntegrationDialog
        isOpen={isDisconnectOpen}
        onClose={() => setIsDisconnectOpen(false)}
        login={login}
        serviceTitle={serviceTitle}
      />
    </div>
  )
}

export default IntegrationLoginRow
