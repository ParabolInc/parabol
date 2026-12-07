import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import isDomainJoinRequestExpired from '../../../utils/isDomainJoinRequestExpired'
import type {NotifyRequestToJoinOrgResolvers} from '../resolverTypes'

const NotifyRequestToJoinOrg: NotifyRequestToJoinOrgResolvers = {
  __isTypeOf: ({type}) => type === 'REQUEST_TO_JOIN_ORG',
  domainJoinRequestId: ({domainJoinRequestId}) => {
    return DomainJoinRequestId.join(domainJoinRequestId)
  },
  domainJoinRequest: async ({domainJoinRequestId}, _args, {dataLoader}) => {
    if (!domainJoinRequestId) return null
    const request = await dataLoader.get('domainJoinRequests').load(domainJoinRequestId)
    return !request || isDomainJoinRequestExpired(request) ? null : request
  }
}

export default NotifyRequestToJoinOrg
