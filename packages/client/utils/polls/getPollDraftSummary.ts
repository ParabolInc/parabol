import type {PollDraftValues} from './getPollDraftError'

const getPollDraftSummary = (draft: PollDraftValues) => {
  const {allowMultiple, isAnonymous, hideResults} = draft
  const summaryParts = [allowMultiple ? 'Pick any' : 'Pick one']
  summaryParts.push(isAnonymous ? 'Anonymous' : 'Names shown')
  if (isAnonymous || hideResults) summaryParts.push('Results at close')
  return summaryParts.join(' · ')
}

export default getPollDraftSummary
