import {getPageSlug} from '../../tiptap/getPageSlug'
import {GQLID} from '../GQLID'

type MeetingSummaryLinkOptions =
  | {to: '/pages/$pageSlug'; params: {pageSlug: string}}
  | {to: '/new-summary/$meetingId'; params: {meetingId: string}}

const getMeetingSummaryLinkOptions = (
  meetingId: string,
  summaryPageId: string | null | undefined
): MeetingSummaryLinkOptions =>
  summaryPageId
    ? {
        to: '/pages/$pageSlug',
        params: {pageSlug: getPageSlug(GQLID.fromKey(summaryPageId)[0], undefined)}
      }
    : {to: '/new-summary/$meetingId', params: {meetingId}}

export default getMeetingSummaryLinkOptions
