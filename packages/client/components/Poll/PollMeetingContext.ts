import {createContext} from 'react'
import type {PollCard_meeting$key} from '~/__generated__/PollCard_meeting.graphql'

const PollMeetingContext = createContext<PollCard_meeting$key | null>(null)

export default PollMeetingContext
