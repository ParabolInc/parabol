import type {NotifyPageMentionedResolvers} from '../resolverTypes'

const NotifyPageMentioned: NotifyPageMentionedResolvers = {
  __isTypeOf: ({type}) => type === 'PAGE_MENTIONED',
  page: ({pageId}, _args, {dataLoader}) => dataLoader.get('pages').loadNonNull(pageId),
  author: ({authorId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(authorId)
}

export default NotifyPageMentioned
