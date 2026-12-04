import type {Extractor} from 'samlify'
import appOrigin from '../appOrigin'
import isSAMLAudience from './isSAMLAudience'

const isACSURL = (recipient: string, samlId: string) => {
  if (!URL.canParse(recipient)) return false
  const {hostname, pathname} = new URL(recipient)
  return hostname === new URL(appOrigin).hostname && pathname.toLowerCase() === `/saml/${samlId}`
}

const isSAMLResponseForConnection = (extract: Extractor.ExtractorResult, samlId: string) => {
  // samlify returns an array for two or more confirmations, but its types leave that out
  const confirmations = [extract.subjectConfirmation ?? []].flat() as {recipient?: string}[]
  return (
    confirmations.length > 0 &&
    confirmations.every(({recipient}) =>
      recipient ? isACSURL(recipient, samlId) : isSAMLAudience(extract, samlId)
    )
  )
}

export default isSAMLResponseForConnection
