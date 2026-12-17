import type {IntegrationProviderSharedSecretResolvers} from '../resolverTypes'
import IntegrationProvider from './IntegrationProvider'

const IntegrationProviderSharedSecret: IntegrationProviderSharedSecretResolvers = {
  ...IntegrationProvider,
  __isTypeOf: ({authStrategy}) => authStrategy === 'sharedSecret'
}

export default IntegrationProviderSharedSecret
