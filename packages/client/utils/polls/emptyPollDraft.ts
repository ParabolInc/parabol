import type {PollDraftValues} from './getPollDraftError'

const emptyPollDraft: PollDraftValues = {
  title: '',
  options: ['', ''],
  allowMultiple: false,
  isAnonymous: false,
  hideResults: false
}

export default emptyPollDraft
