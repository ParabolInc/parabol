import {rule} from 'graphql-shield'
import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import {getUserId} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {cacheByDotPath, getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isNotFormerTeamMember = <T>(teamIdDotPath: ResolverDotPath<T>) =>
  rule('isNotFormerTeamMember', {cache: cacheByDotPath(teamIdDotPath)})(
    async (source, args, {authToken, dataLoader}: RuleContext) => {
      const teamId: string = getResolverDotPath(teamIdDotPath, source, args)
      const teamMember = await dataLoader
        .get('teamMembers')
        .load(toTeamMemberId(teamId, getUserId(authToken)))
      return !teamMember || teamMember.isNotRemoved
    }
  )
