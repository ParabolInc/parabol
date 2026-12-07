import type {GraphQLResolveInfo} from 'graphql'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import {redisHocusPocus} from '../../../../hocusPocus'
import {scheduleMeetTranscriptJob} from '../../../../integrations/gmeet/scheduleMeetTranscriptJob'
import {attachHeldZoomEvents} from '../../../../integrations/zoom/zoomWebhookHandler'
import getKysely from '../../../../postgres/getKysely'
import {getUserId} from '../../../../utils/authorization'
import {CipherId} from '../../../../utils/CipherId'
import {Logger} from '../../../../utils/Logger'
import {createNewPage} from '../../../../utils/tiptap/createNewPage'
import type {InternalContext} from '../../../graphql'
import {ensureMeetingTOCPage} from './ensureMeetingTOCPage'
import {getTitleBlock} from './getTitleBlock'
import isTranscriptLookupSkipped from './isTranscriptLookupSkipped'
import {streamSummaryBlocksToPage} from './streamSummaryBlocksToPage'

interface PublishSummaryPageOptions {
  lastActivityAt: Date
  isSeriesEnd: boolean
  contentReady?: Promise<unknown>
}

// The page is created right away, but its blocks only stream once contentReady settles, so callers can
// create the page while the writes that the blocks read (e.g. archiving tasks) are still running
export const publishSummaryPage = async (
  meetingId: string,
  contextWithoutDataLoader: Omit<InternalContext, 'dataLoader'>,
  info: GraphQLResolveInfo,
  options: PublishSummaryPageOptions
) => {
  const {lastActivityAt, isSeriesEnd, contentReady} = options
  const {authToken, socketId: mutatorId} = contextWithoutDataLoader
  const dataLoader = getNewDataLoader('publishSummaryPage')
  const context = {...contextWithoutDataLoader, dataLoader}
  dataLoader.share()
  let streamStarted = false
  try {
    const userId = getUserId(authToken)
    const meeting = await dataLoader.get('newMeetings').loadNonNull(meetingId)
    const {teamId} = meeting
    const pg = getKysely()
    // Get or create the meeting TOC page for this team
    const meetingTOCpageId = await ensureMeetingTOCPage(userId, teamId, dataLoader, mutatorId)
    const titleBlock = getTitleBlock(meeting)
    const title = titleBlock.content[0]?.text ?? '<Untitled>'
    const meetingSummaryPage = await createNewPage({
      parentPageId: meetingTOCpageId,
      userId,
      summaryMeetingId: meetingId,
      content: {
        type: 'doc',
        content: [
          // we do this here instead of in the stream
          // because the schema enforces a title
          // so we need a title before we can insert a thinking block
          titleBlock,
          {
            type: 'thinkingBlock'
          }
        ]
      }
    })
    const documentName = CipherId.toClient(meetingTOCpageId, 'page')
    redisHocusPocus
      .handleEvent('addCanonicalPageLink', documentName, {
        title,
        pageCode: CipherId.encrypt(meetingSummaryPage.id),
        isDatabase: false,
        isSyncedBlock: false
      })
      .catch(Logger.error)
    const {id: pageId} = meetingSummaryPage
    await pg
      .updateTable('NewMeeting')
      .set({summaryPageId: pageId})
      .where('id', '=', meetingId)
      .execute()
    meeting.summaryPageId = pageId
    if (
      !isTranscriptLookupSkipped({
        lastActivityAt,
        endedAt: meeting.endedAt ?? new Date(),
        isSeriesEnd
      })
    ) {
      scheduleMeetTranscriptJob(meetingId, teamId).catch(Logger.log)
      attachHeldZoomEvents(teamId).catch(Logger.log)
    }
    // don't wait for the stream to finish
    streamStarted = true
    Promise.allSettled([contentReady])
      .then(() => streamSummaryBlocksToPage(pageId, meetingId, context, info))
      .catch(Logger.log)
      .finally(() => dataLoader.dispose())
    return meetingSummaryPage
  } catch (e) {
    if (!streamStarted) {
      dataLoader.dispose()
    }
    throw e
  }
}
