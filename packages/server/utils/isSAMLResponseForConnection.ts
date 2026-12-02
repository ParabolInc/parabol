import type {Extractor} from 'samlify'
import appOrigin from '../appOrigin'
import getSAMLEntityId from './getSAMLEntityId'

const isACSURL = (recipient: string, samlId: string) => {
  if (!URL.canParse(recipient)) return false
  const {hostname, pathname} = new URL(recipient)
  return hostname === new URL(appOrigin).hostname && pathname.toLowerCase() === `/saml/${samlId}`
}

const isSAMLResponseForConnection = (
  {subjectConfirmation, audience}: Extractor.ExtractorResult,
  samlId: string
) => {
  const isAudience = [audience ?? []].flat().includes(getSAMLEntityId(samlId))
  // samlify returns an array for two or more confirmations, but its types leave that out
  const confirmations = [subjectConfirmation ?? []].flat() as {recipient?: string}[]
  return (
    confirmations.length > 0 &&
    confirmations.every(({recipient}) => (recipient ? isACSURL(recipient, samlId) : isAudience))
  )
}

export default isSAMLResponseForConnection
