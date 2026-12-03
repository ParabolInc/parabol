import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import type {SupportMessage as SupportMessageDB} from '../../../postgres/types'
import {isSuperUser} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {cacheByDotPath} from './getResolverDotPath'

export const isSupportMessageVisible = rule('isSupportMessageVisible', {
  cache: cacheByDotPath('source.id')
})((source: SupportMessageDB, _args, {authToken}: RuleContext) =>
  !source.isInternal || isSuperUser(authToken)
    ? true
    : new GraphQLError('Support message not found', {extensions: {code: 'NOT_FOUND'}})
)
