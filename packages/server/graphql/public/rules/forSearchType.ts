import {rule} from 'graphql-shield'
import {type ShieldRule, shieldOptions} from '../../composeResolvers'
import type {SearchTypeEnum, UserSearchArgs} from '../resolverTypes'

// and() and or() run every rule they hold, so or(not(isType), typeRule) would also count other searches against a rate limit
export const forSearchType = (type: SearchTypeEnum, typeRule: ShieldRule) =>
  rule(`forSearchType-${type}`, {cache: 'no_cache'})(
    (source, args: UserSearchArgs, context, info) =>
      args.type === type ? typeRule.resolve(source, args, context, info, shieldOptions) : true
  )
