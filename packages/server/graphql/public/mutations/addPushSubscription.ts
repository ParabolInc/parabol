import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getVapidKeys from '../../../notifications/getVapidKeys'
import isPushServiceEndpoint from '../../../notifications/isPushServiceEndpoint'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

// A person signs in from a handful of browsers. Past that, the one unused the longest gives way
const MAX_SUBSCRIPTIONS_PER_USER = 10
const P256_PUBLIC_KEY_LENGTH = 65
const UNCOMPRESSED_POINT = 4
const AUTH_SECRET_LENGTH = 16

const addPushSubscription: MutationResolvers['addPushSubscription'] = async (
  _source,
  {endpoint, p256dh, auth},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  if (!getVapidKeys()) {
    throw new GraphQLError('This server is not set up to send browser notifications', {
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  }
  if (!isPushServiceEndpoint(endpoint)) {
    throw new GraphQLError('That is not a push service Parabol sends to', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const publicKey = Buffer.from(p256dh, 'base64url')
  const authSecret = Buffer.from(auth, 'base64url')
  if (
    publicKey.length !== P256_PUBLIC_KEY_LENGTH ||
    publicKey[0] !== UNCOMPRESSED_POINT ||
    authSecret.length !== AUTH_SECRET_LENGTH
  ) {
    throw new GraphQLError('Those are not the keys of a push subscription', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  // RESOLUTION
  const pg = getKysely()
  const subscriptionKeys = {
    p256dh: publicKey.toString('base64url'),
    auth: authSecret.toString('base64url')
  }
  // a browser has one subscription, so it follows whoever signed in to it last
  await pg
    .insertInto('PushSubscription')
    .values({userId: viewerId, endpoint, ...subscriptionKeys})
    .onConflict((oc) =>
      oc
        .column('endpoint')
        .doUpdateSet({userId: viewerId, ...subscriptionKeys, lastUsedAt: sql`CURRENT_TIMESTAMP`})
    )
    .execute()
  await pg
    .deleteFrom('PushSubscription')
    .where('userId', '=', viewerId)
    .where('id', 'not in', (qb) =>
      qb
        .selectFrom('PushSubscription')
        .select('id')
        .where('userId', '=', viewerId)
        .orderBy('lastUsedAt', 'desc')
        .orderBy('id', 'desc')
        .limit(MAX_SUBSCRIPTIONS_PER_USER)
    )
    .execute()
  dataLoader.get('pushSubscriptionsByUserId').clear(viewerId)
  return {userId: viewerId}
}

export default addPushSubscription
