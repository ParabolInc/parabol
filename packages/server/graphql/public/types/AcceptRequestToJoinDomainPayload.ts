import type {AcceptRequestToJoinDomainPayloadResolvers} from '../resolverTypes'

export type AcceptRequestToJoinDomainPayloadSource = {
  viewerId: string
  domainJoinRequestId: number
}

const AcceptRequestToJoinDomainPayload: AcceptRequestToJoinDomainPayloadResolvers = {
  viewer: async ({viewerId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(viewerId)
  },
  domainJoinRequest: ({domainJoinRequestId}, _args, {dataLoader}) => {
    return dataLoader.get('domainJoinRequests').loadNonNull(domainJoinRequestId)
  }
}

export default AcceptRequestToJoinDomainPayload
