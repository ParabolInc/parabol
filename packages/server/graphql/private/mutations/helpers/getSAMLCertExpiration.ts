import {X509Certificate} from 'crypto'
import * as samlify from 'samlify'

// loginSAML accepts a response signed by any of the IdP's signing certs, so the latest expiration is the one that matters
export const getSAMLCertExpiration = (metadata: string) => {
  let signingCerts: string | string[] | null
  try {
    signingCerts = samlify
      .IdentityProvider({metadata: metadata.trim()})
      .entityMeta.getX509Certificate('signing')
  } catch {
    return null
  }
  const expirationTimes = [signingCerts ?? []].flat().flatMap((certBody) => {
    try {
      return [new X509Certificate(Buffer.from(certBody, 'base64')).validToDate.getTime()]
    } catch {
      return []
    }
  })
  return expirationTimes.length > 0 ? new Date(Math.max(...expirationTimes)) : null
}
