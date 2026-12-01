import type {EndMeetingOutcome} from '../endMeetingsInSequence'

export const makePendingEnd = () => {
  let settle: (outcome: EndMeetingOutcome) => void = () => {}
  const promise = new Promise<EndMeetingOutcome>((resolve) => {
    settle = resolve
  })
  return {promise, settle}
}

export const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))
