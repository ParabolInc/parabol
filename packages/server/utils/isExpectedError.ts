import {GraphQLError} from 'graphql'
import {ThirdPartyResponseError} from './ThirdPartyResponseError'

// A provider answering 5xx is the provider down, like an Atlassian outage page, not a bug in Parabol
const isProviderOutage = (error: unknown) =>
  error instanceof ThirdPartyResponseError && error.response.status >= 500

const isExpectedError = (error: unknown): boolean =>
  isProviderOutage(error) ||
  (error instanceof GraphQLError &&
    error.extensions.code !== 'INTERNAL_SERVER_ERROR' &&
    (!error.originalError || isExpectedError(error.originalError)))

export default isExpectedError
