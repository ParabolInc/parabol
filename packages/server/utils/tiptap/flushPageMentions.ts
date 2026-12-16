import type * as Y from 'yjs'
import notifyPageMentions from '../../notifications/notifyPageMentions'
import logError from '../logError'
import {takeNewPageMentions} from './pageMentionTracker'

export const flushPageMentions = (documentName: string, document: Y.Doc, pageId: number) => {
  try {
    const newMentions = takeNewPageMentions(documentName, document)
    if (newMentions.length === 0) return
    notifyPageMentions(pageId, newMentions).catch((error) =>
      logError(error, {extras: {documentName, pageId}})
    )
  } catch (error) {
    logError(error as Error, {extras: {documentName}})
  }
}
