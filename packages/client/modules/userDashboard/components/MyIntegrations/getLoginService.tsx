import type {ReactNode} from 'react'
import type Atmosphere from '../../../../Atmosphere'
import GoogleMeetProviderLogo from '../../../../components/GoogleMeetProviderLogo'
import ProviderLogo from '../../../../components/ProviderLogo'
import {ZoomSVG} from '../../../../components/ZoomSVG'
import type {ConnectParams} from '../../../../integrations/platform/ClientIntegrationDefinition'
import {
  clientIntegrationsByPopularity,
  getClientIntegration
} from '../../../../integrations/platform/registry'
import GmeetClientManager from '../../../../utils/GmeetClientManager'
import ZoomClientManager from '../../../../utils/ZoomClientManager'

export interface LoginService {
  title: string
  logo: ReactNode
  /** Opens the service's sign-in; false when the provider lacks what that sign-in needs */
  connect(atmosphere: Atmosphere, params: ConnectParams): boolean
}

// Meet and Zoom only attach call transcripts, so they have no client integration to read these from
const callServices: Record<string, LoginService> = {
  gmeet: {
    title: 'Google Meet',
    logo: <GoogleMeetProviderLogo />,
    connect: (atmosphere, {teamId, mutationProps, provider}) => {
      if (!provider?.clientId) return false
      GmeetClientManager.openOAuth(
        atmosphere,
        provider.id,
        provider.clientId,
        teamId,
        mutationProps
      )
      return true
    }
  },
  zoom: {
    title: 'Zoom',
    logo: (
      <div className='h-6 w-6'>
        <ZoomSVG />
      </div>
    ),
    connect: (atmosphere, {teamId, mutationProps, provider}) => {
      if (!provider?.clientId) return false
      ZoomClientManager.openOAuth(atmosphere, provider.id, provider.clientId, teamId, mutationProps)
      return true
    }
  }
}

/** Every service a user signs in to, most used first */
export const LOGIN_SERVICES: readonly string[] = [
  ...clientIntegrationsByPopularity,
  ...Object.keys(callServices)
]

const getLoginService = (service: string): LoginService | null => {
  const definition = getClientIntegration(service)
  if (!definition) return callServices[service] ?? null
  return {
    title: definition.title,
    logo: <ProviderLogo logo={definition.logo} className='h-6 w-6' />,
    connect: (atmosphere, params) => definition.connect(atmosphere, params)
  }
}

export default getLoginService
