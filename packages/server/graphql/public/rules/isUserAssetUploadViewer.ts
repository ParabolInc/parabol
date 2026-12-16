import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import {verifyUserAssetUploadToken} from '../../../fileStorage/directUploadToken'
import {getUserId} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {cacheByDotPath, getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isUserAssetUploadViewer = <T>(dotPath: ResolverDotPath<T>) =>
  rule('isUserAssetUploadViewer', {cache: cacheByDotPath(dotPath)})(
    (source, args, {authToken}: RuleContext) => {
      const claims = verifyUserAssetUploadToken(getResolverDotPath(dotPath, source, args))
      if (!claims) {
        return new GraphQLError('The upload is invalid or expired. Please try again', {
          extensions: {code: 'BAD_USER_INPUT'}
        })
      }
      if (claims.sub !== getUserId(authToken)) {
        return new GraphQLError('This upload belongs to someone else', {
          extensions: {code: 'FORBIDDEN'}
        })
      }
      return true
    }
  )
