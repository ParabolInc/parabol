import {createSigner, httpbis} from 'http-message-signatures'
import postWebhook from './postWebhook'

// Mattermost is a server-only integration for now, unlike the Slack integration

// We're following a similar manager pattern here should we wish to refactor the
// Mattermost integration. We might want to do this if we decide to use Mattermost's
// upcoming "App" framework

export interface MattermostApiResponse {
  ok: boolean
  status: number
  message?: string
  error?: string
}

interface MattermostCredentials {
  sharedSecret?: string | null
  bearerToken?: string | null
}

class MattermostServerManager {
  webhookUrl: string
  credentials: MattermostCredentials

  constructor(webhookUrl: string, credentials: MattermostCredentials = {}) {
    this.webhookUrl = webhookUrl
    this.credentials = credentials
  }

  // See: https://developers.mattermost.com/integrate/incoming-webhooks/

  private async post(payload: any) {
    const url = this.webhookUrl
    const method = 'POST'
    const body = JSON.stringify(payload)
    const digestArray = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
    const digest = Array.from(new Uint8Array(digestArray))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Content-Digest': 'SHA-256=' + digest
    } as Record<string, string>

    const {sharedSecret, bearerToken} = this.credentials
    if (sharedSecret) {
      const key = createSigner(sharedSecret, 'hmac-sha256', 'foo')
      const signedRequest = await httpbis.signMessage(
        {
          key,
          name: 'parabol',
          fields: ['@request-target', 'content-digest']
        },
        {
          method,
          url,
          headers,
          body
        }
      )
      headers['Signature'] = signedRequest.headers['Signature']!
      headers['Signature-Input'] = signedRequest.headers['Signature-Input']!
    } else if (bearerToken) {
      headers['Authorization'] = `Bearer ${bearerToken}`
    }

    return postWebhook('Mattermost', url, {headers, body})
  }

  async postMessage(textOrAttachmentsArray: string | unknown[], notificationText?: string) {
    const prop =
      typeof textOrAttachmentsArray === 'string'
        ? 'text'
        : Array.isArray(textOrAttachmentsArray)
          ? 'attachments'
          : null
    if (!prop) return new Error('Invalid mattermost message')
    const defaultPayload = {
      [prop]: textOrAttachmentsArray
    }
    const payload =
      prop === 'text'
        ? defaultPayload
        : {
            ...defaultPayload,
            text: notificationText
          }

    return await this.post(payload)
  }
}

export default MattermostServerManager
