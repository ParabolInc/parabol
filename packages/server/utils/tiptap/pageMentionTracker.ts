import type * as Y from 'yjs'
import type {PageMention} from '../../notifications/notifyPageMentions'
import logError from '../logError'
import {getAddedXmlElements} from './getAddedXmlElements'
import {getPageUserMentionElements, isPageUserMention} from './getPageUserMentionElements'
import {getUserIdFromTransaction} from './getUserIdFromTransaction'

const MAX_PENDING_MENTIONED_USERS = 500

type PageMentionTracking = {
  baselineCountByUserId: Map<string, number>
  authorIdByMentionedUserId: Map<string, string>
}

const trackingByDocumentName = new Map<string, PageMentionTracking>()

const getMentionedUserId = (mention: Y.XmlElement) => {
  const mentionedUserId = mention.getAttribute('id')
  return typeof mentionedUserId === 'string' && mentionedUserId ? mentionedUserId : null
}

const countMentionsByUserId = (document: Y.Doc) => {
  const mentionCountByUserId = new Map<string, number>()
  getPageUserMentionElements(document.getXmlFragment('default')).forEach((mention) => {
    const mentionedUserId = getMentionedUserId(mention)
    if (!mentionedUserId) return
    mentionCountByUserId.set(mentionedUserId, (mentionCountByUserId.get(mentionedUserId) ?? 0) + 1)
  })
  return mentionCountByUserId
}

export const startPageMentionTracking = (documentName: string, document: Y.Doc) => {
  try {
    trackingByDocumentName.set(documentName, {
      baselineCountByUserId: countMentionsByUserId(document),
      authorIdByMentionedUserId: new Map()
    })
  } catch (error) {
    trackingByDocumentName.delete(documentName)
    logError(error as Error, {extras: {documentName}})
  }
}

export const collectAddedPageMentions = (e: Y.YEvent<any>, documentName: string) => {
  try {
    const tracking = trackingByDocumentName.get(documentName)
    if (!tracking) return
    const addedMentions = getAddedXmlElements(e, isPageUserMention)
    if (isPageUserMention(e.target) && e.changes.keys.has('id')) addedMentions.push(e.target)
    if (addedMentions.length === 0) return
    const authorId = getUserIdFromTransaction(e.transaction)
    if (!authorId) return
    const {authorIdByMentionedUserId} = tracking
    addedMentions.forEach((mention) => {
      const mentionedUserId = getMentionedUserId(mention)
      if (!mentionedUserId || authorIdByMentionedUserId.has(mentionedUserId)) return
      if (authorIdByMentionedUserId.size >= MAX_PENDING_MENTIONED_USERS) return
      authorIdByMentionedUserId.set(mentionedUserId, authorId)
    })
  } catch (error) {
    logError(error as Error, {extras: {documentName}})
  }
}

export const takeNewPageMentions = (documentName: string, document: Y.Doc): PageMention[] => {
  try {
    const tracking = trackingByDocumentName.get(documentName)
    if (!tracking) return []
    const {baselineCountByUserId, authorIdByMentionedUserId} = tracking
    const presentCountByUserId = countMentionsByUserId(document)
    const newMentions: PageMention[] = []
    authorIdByMentionedUserId.forEach((authorId, mentionedUserId) => {
      const presentCount = presentCountByUserId.get(mentionedUserId) ?? 0
      const baselineCount = baselineCountByUserId.get(mentionedUserId) ?? 0
      if (presentCount > baselineCount) newMentions.push({mentionedUserId, authorId})
    })
    trackingByDocumentName.set(documentName, {
      baselineCountByUserId: presentCountByUserId,
      authorIdByMentionedUserId: new Map()
    })
    return newMentions
  } catch (error) {
    logError(error as Error, {extras: {documentName}})
    return []
  }
}

export const stopPageMentionTracking = (documentName: string) => {
  trackingByDocumentName.delete(documentName)
}
