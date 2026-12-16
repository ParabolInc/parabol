import {GraphQLError} from 'graphql'
import {Logger} from '../../../utils/Logger'
import logError, {type ErrorOptions} from '../../../utils/logError'

const logMeetingEndFailure = (error: unknown, options: ErrorOptions) => {
  const failure = error instanceof Error ? error : new Error(`Ending a meeting failed: ${error}`)
  if (error instanceof GraphQLError && error.extensions.code === 'CONFLICT') {
    Logger.info(failure, options)
  } else {
    logError(failure, options)
  }
  return {error: {message: failure.message}}
}

export default logMeetingEndFailure
