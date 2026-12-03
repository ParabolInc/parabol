import isDomainJoinRequestExpired from '../../../utils/isDomainJoinRequestExpired'
import type {NotifyPromptToJoinOrgResolvers} from '../resolverTypes'

const NotifyPromptToJoinOrg: NotifyPromptToJoinOrgResolvers = {
  __isTypeOf: ({type}) => type === 'PROMPT_TO_JOIN_ORG',
  domainJoinRequest: async ({userId, activeDomain}, _args, {dataLoader}) => {
    const requests = await dataLoader.get('domainJoinRequestsByCreatedBy').load(userId)
    const request = requests.find(({domain}) => domain === activeDomain)
    return !request || isDomainJoinRequestExpired(request) ? null : request
  }
}

export default NotifyPromptToJoinOrg
