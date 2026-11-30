import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import type {RuleContext} from '../../graphql'

export const isNotImpersonating = rule('isNotImpersonating', {cache: 'contextual'})(
  (_source, _args, {authToken}: RuleContext) =>
    authToken && authToken.rol !== 'impersonate' && !authToken.act
      ? true
      : new GraphQLError('An impersonation session cannot do this', {
          extensions: {code: 'FORBIDDEN'}
        })
)
