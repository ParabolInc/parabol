import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

const notificationNotFound = () =>
  new GraphQLError('Notification not found', {extensions: {code: 'NOT_FOUND'}})

export const isNotificationOwner = <T>(dotPath: ResolverDotPath<T>) =>
  rule('isNotificationOwner', {cache: 'strict'})(async (source, args, context: RuleContext) => {
    const notificationId = getResolverDotPath(dotPath, source, args)
    if (typeof notificationId !== 'string' || notificationId.includes('\u0000')) {
      return notificationNotFound()
    }
    const {authToken, dataLoader} = context
    const notification = await dataLoader.get('notifications').load(notificationId)
    return notification && notification.userId === authToken?.sub ? true : notificationNotFound()
  })
