import {randomUUID} from 'crypto'
import {Threshold} from 'parabol-client/types/constEnums'
import makeAppURL from '../../../client/utils/makeAppURL'
import appOrigin from '../../appOrigin'
import {toEpochSeconds} from '../../utils/epochTime'

// RFC 8693 actor claim: the staff member acting as `sub` during an impersonation
interface Actor {
  sub: string
}

interface Input {
  sub: string
  tms: string[]
  rol?: 'su' | 'impersonate' | null
  bet?: 1
  lifespan_ms?: number
  exp?: number
  scope?: string[]
  aud?: string
  jti?: string
  act?: Actor
  client_id?: string
  grant_id?: number
  resource?: string
  auth_time?: number
}

export default class AuthToken {
  sub: string
  tms: string[]
  rol: 'su' | 'impersonate' | null
  bet?: 1
  scope?: string[]
  iat: number
  auth_time?: number
  iss: string
  exp: number
  aud: string
  jti: string
  act?: Actor
  client_id?: string
  grant_id?: number
  resource?: string
  constructor(input: Input) {
    const {
      act,
      bet,
      rol,
      sub,
      tms,
      lifespan_ms,
      exp,
      scope,
      aud,
      jti,
      client_id,
      grant_id,
      resource,
      auth_time
    } = input
    const now = new Date()
    this.sub = sub
    this.tms = tms
    this.iat = toEpochSeconds(now)
    // to the millisecond, so a session that starts just after a cutoff is told apart from the ones it ends
    this.auth_time = auth_time ?? now.getTime() / 1000
    this.aud = aud ?? 'action'
    this.iss = makeAppURL(appOrigin, '/')
    const lifespanExp = toEpochSeconds(now.getTime() + (lifespan_ms ?? Threshold.JWT_LIFESPAN))
    // re-issuing a token refreshes the session, but an impersonation can't outlive its first token
    this.exp = rol === 'impersonate' && exp ? Math.min(exp, lifespanExp) : lifespanExp
    this.rol = rol ?? null
    this.scope = scope
    this.jti = jti ?? randomUUID()
    this.client_id = client_id
    this.grant_id = grant_id
    this.resource = resource

    if (bet) {
      this.bet = bet
    }
    if (act) {
      this.act = act
    }
  }
}
