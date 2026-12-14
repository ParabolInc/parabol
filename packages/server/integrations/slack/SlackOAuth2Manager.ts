import {fetch} from '@whatwg-node/fetch'
import {stringify} from 'querystring'
import {makeOAuth2Redirect} from '../../utils/makeOAuth2Redirect'
import SlackServerManager from '../../utils/SlackServerManager'
import OAuth2Manager, {type OAuth2AuthorizeResponse} from '../OAuth2Manager'

interface SlackOAuth2Response {
  ok: boolean
  error?: string
  access_token: string
  scope: string
  bot_user_id: string
  authed_user: {
    id: string
  }
  team: {
    id: string
    name: string
  }
  incoming_webhook?: {
    channel_id: string
  }
}

// Slack is never self-hosted, so a provider's serverBaseUrl is not trusted to say where a code is exchanged
const SLACK_TOKEN_URL = 'https://slack.com/api/oauth.v2.access'

export default class SlackOAuth2Manager extends OAuth2Manager {
  async authorize(code: string): Promise<Error | OAuth2AuthorizeResponse> {
    const grant = await this.fetchGrant(code)
    if (grant instanceof Error) return grant
    const {
      access_token: accessToken,
      scope,
      bot_user_id,
      authed_user,
      team,
      incoming_webhook
    } = grant
    const userInfoRes = await new SlackServerManager(accessToken).getUserInfo(authed_user.id)
    if (!userInfoRes.ok) return new Error(`Slack: ${userInfoRes.error}`)
    return {
      accessToken,
      refreshToken: undefined,
      scopes: scope,
      // a workspace hands out one bot token however often it is connected, so the workspace is the login
      providerUserId: team.id,
      accountName: userInfoRes.user.profile.display_name || null,
      meta: {slackTeamName: team.name, slackUserId: authed_user.id, botUserId: bot_user_id},
      pickedChannelId: incoming_webhook?.channel_id
    }
  }

  async refresh(_refreshToken: string) {
    return new Error('Slack bot tokens do not expire')
  }

  protected async fetchToken() {
    return new Error('Slack returns its token with the workspace it is for, see fetchGrant')
  }

  private async fetchGrant(code: string) {
    const queryParams = {
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code,
      redirect_uri: makeOAuth2Redirect()
    }
    const tokenRes = await fetch(`${SLACK_TOKEN_URL}?${stringify(queryParams)}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'parabol'
      }
    })
    const grant = (await tokenRes.json()) as SlackOAuth2Response
    return grant.error ? new Error(`Slack: ${grant.error}`) : grant
  }
}
