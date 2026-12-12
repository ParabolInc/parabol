import {rule} from 'graphql-shield'
import {type ShieldRule, shieldOptions} from '../../composeResolvers'
import type {AssetScopeEnum} from '../resolverTypes'

export const forAssetScope = (scope: AssetScopeEnum, scopeRule: ShieldRule) =>
  rule(`forAssetScope-${scope}`, {cache: 'no_cache'})(
    (source, args: {scope: AssetScopeEnum}, context, info) =>
      args.scope === scope ? scopeRule.resolve(source, args, context, info, shieldOptions) : true
  )
