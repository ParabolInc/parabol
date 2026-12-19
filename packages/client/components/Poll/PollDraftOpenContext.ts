import {createContext} from 'react'
import type {PollDraftValues} from '~/utils/polls/getPollDraftError'

const PollDraftOpenContext = createContext<((draft: PollDraftValues) => void) | null>(null)

export default PollDraftOpenContext
