import {GraphQLError} from 'graphql'
import logError, {type ErrorOptions} from '../../../utils/logError'
import standardError from '../../../utils/standardError'

const logMeetingEndFailure = (error: unknown, options: ErrorOptions) => {
  const failure = error instanceof Error ? error : new Error(`Ending a meeting failed: ${error}`)
  if (error instanceof GraphQLError && error.extensions.code === 'CONFLICT') {
    return standardError(failure, options)
  }
  logError(failure, options)
  return {error: {message: failure.message}}
}

export default logMeetingEndFailure
