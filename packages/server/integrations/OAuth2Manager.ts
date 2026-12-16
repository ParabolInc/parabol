import type {JsonObject} from '../postgres/types/pg'
export interface OAuth2AuthorizationParams {
  grant_type: 'authorization_code'
  code: string
  redirect_uri: string
}

export interface OAuth2PkceAuthorizationParams extends OAuth2AuthorizationParams {
  code_verifier: string
}

export interface OAuth2RefreshAuthorizationParams {
  grant_type: 'refresh_token'
  refresh_token: string
}

export interface OAuth2PkceRefreshAuthorizationParams extends OAuth2RefreshAuthorizationParams {
  scope: string
  redirect_uri: string
}

export type OAuth2AuthorizeResponse = {
  accessToken: string
  refreshToken: string | undefined
  scopes: string
  expiresIn?: number
  /** The user's id on the provider, or null when the service exposes none */
  providerUserId: string | null
  /** What the provider calls the account, such as a username or an email, when it says */
  accountName?: string | null
  /** Service-specific bolt-ons stored on the auth row, e.g. jira: {cloudIds} */
  meta?: JsonObject
  /** The channel the person picked while signing in, for a chat tool whose consent asks for one */
  pickedChannelId?: string
}

/** What the token endpoint itself returns; the identity fields are fetched separately */
export type OAuth2TokenResponse = Omit<
  OAuth2AuthorizeResponse,
  'providerUserId' | 'accountName' | 'meta' | 'pickedChannelId'
>

export type OAuth2RefreshResponse = {
  accessToken: string
  refreshToken?: string | null
  scopes?: string
  expiresIn?: number
}

export default abstract class OAuth2Manager {
  protected clientId: string
  protected clientSecret: string
  protected serverBaseUrl: string
  constructor(clientId: string, clientSecret: string, serverBaseUrl: string) {
    this.clientId = clientId
    this.clientSecret = clientSecret
    this.serverBaseUrl = serverBaseUrl
  }
  abstract authorize(code: string): Promise<Error | OAuth2AuthorizeResponse>
  abstract refresh(refreshToken: string): Promise<Error | OAuth2RefreshResponse>
  protected abstract fetchToken(
    partialAuthParams: OAuth2RefreshAuthorizationParams | OAuth2AuthorizationParams
  ): Promise<
    | {
        accessToken: string
        refreshToken: string | undefined
        scopes: string | undefined
      }
    | Error
  >
}
