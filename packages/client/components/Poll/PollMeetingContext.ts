import {createContext} from 'react'
import type {DiscussionThreadInput_meeting$key} from '~/__generated__/DiscussionThreadInput_meeting.graphql'
import type {PollCard_meeting$key} from '~/__generated__/PollCard_meeting.graphql'

export type PollMeetingRef = PollCard_meeting$key & DiscussionThreadInput_meeting$key

const PollMeetingContext = createContext<PollMeetingRef | null>(null)

export default PollMeetingContext
