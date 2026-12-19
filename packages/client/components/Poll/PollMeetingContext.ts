import {createContext} from 'react'
import type {PollCard_meeting$key} from '~/__generated__/PollCard_meeting.graphql'
import type {usePollComposerShown_meeting$key} from '~/__generated__/usePollComposerShown_meeting.graphql'

export type PollMeetingRef = PollCard_meeting$key & usePollComposerShown_meeting$key

const PollMeetingContext = createContext<PollMeetingRef | null>(null)

export default PollMeetingContext
