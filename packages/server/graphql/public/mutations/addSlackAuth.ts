import {GraphQLError} from 'graphql'
import generateUID from '../../../generateUID'
import upsertTeamNotificationChannel from '../../../notifications/upsertTeamNotificationChannel'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import SlackServerManager from '../../../utils/SlackServerManager'
import joinSlackChannel from '../../mutations/helpers/joinSlackChannel'
import type {MutationResolvers} from '../resolverTypes'

type SlackOAuthResponse = NonNullable<SlackServerManager['response']>

const upsertAuth = async (
  viewerId: string,
  teamId: string,
  teamChannelId: string,
  slackUserName: string,
  slackRes: SlackOAuthResponse
) => {
  const pg = getKysely()
  const res = await pg
    .insertInto('SlackAuth')
    .values({
      id: generateUID(),
      defaultTeamChannelId: teamChannelId,
      teamId,
      userId: viewerId,
      slackTeamId: slackRes.team.id,
      slackTeamName: slackRes.team.name,
      slackUserId: slackRes.authed_user.id,
      slackUserName,
      botUserId: slackRes.bot_user_id,
      botAccessToken: slackRes.access_token
    })
    .onConflict((oc) =>
      oc.columns(['teamId', 'userId']).doUpdateSet((eb) => ({
        isActive: true,
        defaultTeamChannelId: eb.ref('excluded.defaultTeamChannelId'),
        slackTeamId: eb.ref('excluded.slackTeamId'),
        slackTeamName: eb.ref('excluded.slackTeamName'),
        slackUserId: eb.ref('excluded.slackUserId'),
        slackUserName: eb.ref('excluded.slackUserName'),
        botUserId: eb.ref('excluded.botUserId'),
        botAccessToken: eb.ref('excluded.botAccessToken')
      }))
    )
    .returning('id')
    .executeTakeFirstOrThrow()

  return res.id
}

/** Every row of the viewer's for the workspace that still holds a token takes the new one, so no team keeps posting with a token Slack no longer accepts */
const refreshWorkspaceAuths = async (
  viewerId: string,
  slackUserName: string,
  slackRes: SlackOAuthResponse
) => {
  const refreshedAuths = await getKysely()
    .updateTable('SlackAuth')
    .set({
      slackTeamName: slackRes.team.name,
      slackUserId: slackRes.authed_user.id,
      slackUserName,
      botUserId: slackRes.bot_user_id,
      botAccessToken: slackRes.access_token
    })
    .where('userId', '=', viewerId)
    .where('slackTeamId', '=', slackRes.team.id)
    .where('botAccessToken', 'is not', null)
    .returning(['id', 'isActive'])
    .execute()
  return refreshedAuths.find(({isActive}) => isActive)?.id
}

const addSlackAuth: MutationResolvers['addSlackAuth'] = async (
  _source,
  {code, teamId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // RESOLUTION
  const manager = await SlackServerManager.init(code)
  const {response} = manager
  const slackUserId = response.authed_user.id
  const defaultChannelId = response.incoming_webhook.channel_id
  const [joinRes, userInfoRes] = await Promise.all([
    teamId ? joinSlackChannel(manager, defaultChannelId) : null,
    manager.getUserInfo(slackUserId)
  ])
  if (!userInfoRes.ok) {
    throw new GraphQLError(userInfoRes.error, {extensions: {code: 'SERVICE_UNAVAILABLE'}})
  }
  const slackUserName = userInfoRes.user.profile.display_name

  if (!teamId) {
    const refreshedAuthId = await refreshWorkspaceAuths(viewerId, slackUserName, response)
    dataLoader.clearAll('slackAuths')
    if (!refreshedAuthId) {
      throw new GraphQLError(
        `${response.team.name} is not one of your Slack workspaces. To add it, choose a team for it to post to`,
        {extensions: {code: 'BAD_USER_INPUT'}}
      )
    }
    return {slackAuthId: refreshedAuthId, userId: viewerId}
  }

  // If the bot can't post to the chosen channel (e.g. a private channel it wasn't invited to), DM the user from @Parabol instead
  const teamChannelId = joinRes?.ok ? joinRes.channelId : slackUserId

  // only this team gets the channel picked in the handshake, and the member's own alerts go to them directly
  const [, slackAuthId] = await Promise.all([
    upsertTeamNotificationChannel({
      userId: viewerId,
      teamId,
      service: 'slack',
      connectionId: response.team.id,
      channelId: teamChannelId,
      directChannelId: null
    }),
    upsertAuth(viewerId, teamId, teamChannelId, slackUserName, response)
  ])
  await refreshWorkspaceAuths(viewerId, slackUserName, response)
  dataLoader.clearAll('slackAuths')
  dataLoader.get('notificationChannelsByTeamId').clear(teamId)
  return {slackAuthId, userId: viewerId}
}

export default addSlackAuth
