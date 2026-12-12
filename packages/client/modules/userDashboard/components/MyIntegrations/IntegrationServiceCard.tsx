import {useState} from 'react'
import type {MyIntegrations_viewer$data} from '../../../../__generated__/MyIntegrations_viewer.graphql'
import {initials} from '../../../../shared/initials'
import DisconnectIntegrationDialog from './DisconnectIntegrationDialog'
import getAddLoginOptions from './getAddLoginOptions'
import getIntegrationLoginName from './getIntegrationLoginName'
import getLoginService from './getLoginService'
import IntegrationLoginIdentity from './IntegrationLoginIdentity'
import IntegrationLoginRow from './IntegrationLoginRow'
import IntegrationOptionsMenu from './IntegrationOptionsMenu'
import type {IntegrationLogin, LoginProvider} from './integrationLoginTypes'
import useConnectIntegration from './useConnectIntegration'

interface Props {
  service: string
  logins: readonly IntegrationLogin[]
  providers: readonly LoginProvider[]
  viewer: MyIntegrations_viewer$data
}

const IntegrationServiceCard = ({service, logins, providers, viewer}: Props) => {
  const [connect] = useConnectIntegration(viewer.teams)
  const [isDisconnectOpen, setIsDisconnectOpen] = useState(false)
  const loginService = getLoginService(service)
  const [firstLogin] = logins
  if (!loginService || !firstLogin) return null
  const {title, logo} = loginService
  const viewerInitials = initials(viewer.preferredName)
  const headerLogin =
    logins.length === 1 && firstLogin.isDefault && !firstLogin.expiredAt ? firstLogin : null
  // a login keeps its avatar color when the list reorders, e.g. after it becomes the default
  const loginIdsInColorOrder = logins.map(({id}) => id).sort()
  const addLoginOptions = getAddLoginOptions(providers, connect)
  const headerLoginProvider = providers.find(({id}) => id === headerLogin?.provider.id)
  const reconnectOptions = headerLoginProvider
    ? [{label: 'Reconnect', onSelect: () => connect(headerLoginProvider)}]
    : []
  const options = headerLogin
    ? [
        ...addLoginOptions,
        ...reconnectOptions,
        {label: 'Disconnect', onSelect: () => setIsDisconnectOpen(true)}
      ]
    : addLoginOptions
  return (
    <section className='mb-3 rounded-lg border border-hairline bg-surface-card'>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pr-3 pl-4'>
        <div className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline'>
          {logo}
        </div>
        <h2 className='m-0 min-w-0 flex-1 truncate font-semibold text-base leading-6'>{title}</h2>
        {headerLogin && (
          <IntegrationLoginIdentity
            name={getIntegrationLoginName(headerLogin)}
            viewerInitials={viewerInitials}
            className='order-last w-full sm:order-none sm:w-auto sm:max-w-[50%]'
          />
        )}
        <IntegrationOptionsMenu ariaLabel={`${title} options`} options={options} />
      </div>
      {!headerLogin && (
        <div className='pb-2.5'>
          {logins.map((login) => (
            <IntegrationLoginRow
              key={login.id}
              login={login}
              loginIndex={logins.length > 1 ? loginIdsInColorOrder.indexOf(login.id) : undefined}
              serviceLogins={logins}
              serviceTitle={title}
              reconnectProvider={providers.find(({id}) => id === login.provider.id)}
              onReconnect={connect}
              viewer={viewer}
            />
          ))}
        </div>
      )}
      {headerLogin && (
        <DisconnectIntegrationDialog
          isOpen={isDisconnectOpen}
          onClose={() => setIsDisconnectOpen(false)}
          login={headerLogin}
          serviceTitle={title}
        />
      )}
    </section>
  )
}

export default IntegrationServiceCard
