import getSupportAuthor from '../../../support/getSupportAuthor'
import SupportMessageId from '../../../support/SupportMessageId'
import type {SupportMessageResolvers} from '../resolverTypes'

const SupportMessage: SupportMessageResolvers = {
  id: ({id}) => SupportMessageId.join(id),
  author: ({threadId, createdBy}, _args, {authToken, dataLoader}) =>
    getSupportAuthor(threadId, createdBy, dataLoader, authToken),
  content: ({content}) => JSON.stringify(content)
}

export default SupportMessage
