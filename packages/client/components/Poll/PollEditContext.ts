import {createContext} from 'react'
import type {PollDraftValues} from '~/utils/polls/getPollDraftError'

const PollEditContext = createContext<((pollId: string, values: PollDraftValues) => void) | null>(
  null
)

export default PollEditContext
