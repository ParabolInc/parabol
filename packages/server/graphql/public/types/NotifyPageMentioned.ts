import {readPageJSON} from '../../../utils/tiptap/getPageContent'
import {getPageMentionExcerpt} from '../../../utils/tiptap/getPageMentionExcerpt'
import type {NotifyPageMentionedResolvers} from '../resolverTypes'

const NotifyPageMentioned: NotifyPageMentionedResolvers = {
  __isTypeOf: ({type}) => type === 'PAGE_MENTIONED',
  page: ({pageId}, _args, {dataLoader}) => dataLoader.get('pages').loadNonNull(pageId),
  author: ({authorId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(authorId),
  excerpt: async ({pageId, userId}, _args, {dataLoader}) =>
    getPageMentionExcerpt(await readPageJSON(pageId, dataLoader), userId)
}

export default NotifyPageMentioned
