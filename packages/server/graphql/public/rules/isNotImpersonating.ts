import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import {isImpersonation} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'

export const isNotImpersonating = rule('isNotImpersonating', {cache: 'contextual'})(
  (_source, _args, {authToken}: RuleContext) =>
    authToken && !isImpersonation(authToken)
      ? true
      : new GraphQLError('An impersonation session cannot do this', {
          extensions: {code: 'FORBIDDEN'}
        })
)
