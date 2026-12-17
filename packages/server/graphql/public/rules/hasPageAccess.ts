import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import {rule} from 'graphql-shield'
import type {Pageroleenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {RuleContext} from '../../graphql'
import {cacheByDotPath, getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const PAGE_ROLES = ['owner', 'editor', 'commenter', 'viewer'] as const

export const hasPageAccess = <T>(
  dotPath: ResolverDotPath<T>,
  roleRequired: Pageroleenum,
  // ignore the public link, e.g. for what anyone with the link shouldn't see
  {ignorePublicLink = false} = {}
) =>
  rule(`hasPageAccess-${roleRequired}${ignorePublicLink ? '-granted' : ''}`, {
    cache: cacheByDotPath(dotPath)
  })(async (source, args, context: RuleContext, info: GraphQLResolveInfo) => {
    try {
      const pageId = getResolverDotPath(dotPath, source, args)
      if (!pageId) {
        // may access the page if it doesn't exist. e.g. a parentPage where parentPageId is null
        return true
      }
      const {authToken, dataLoader} = context
      const viewerId = getUserId(authToken)
      const dbPageId = dotPath.startsWith('source') ? pageId : CipherId.fromClient(pageId)[0]
      const loaderName = ignorePublicLink ? 'pageGrantByPageIdUserId' : 'pageAccessByPageIdUserId'
      const userRole = await dataLoader.get(loaderName).load({pageId: dbPageId, userId: viewerId})
      if (!userRole || PAGE_ROLES.indexOf(roleRequired) < PAGE_ROLES.indexOf(userRole)) {
        return new GraphQLError(
          `Insufficient permission. User role: ${userRole || 'None'} Role required: ${roleRequired}`,
          {extensions: {code: 'FORBIDDEN'}}
        )
      }
      if (info.operation.operation === 'mutation') {
        dataLoader.get(loaderName).clearAll()
      }
      if (context.resourceGrants && !(await context.resourceGrants.hasPage(dbPageId))) {
        return new GraphQLError(`PAT does not grant access to this page`, {
          extensions: {code: 'FORBIDDEN'}
        })
      }
      return true
    } finally {
      // whatever this check loaded predates the mutation's writes, which PageAccess.viewer and PageAccess.public read.
      // That includes a failed check inside an or(), and resourceGrants.hasPage reloading the role after the clear
      if (info.operation.operation === 'mutation') {
        context.dataLoader.get('pageRolesByPageIdUserId').clearAll()
      }
    }
  })
