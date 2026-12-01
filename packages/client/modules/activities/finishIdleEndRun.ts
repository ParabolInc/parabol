import {getIdleEndedMessage} from './getIdleConfirmCopy'
import type {IdleEndResult} from './idleEndRun'

export interface FinishIdleEndRunOptions {
  pathname: string
  goToActivities: (idleEndResult: IdleEndResult) => Promise<void>
  showSnackbar: (message: string) => void
}

const finishIdleEndRun = async (idleEndResult: IdleEndResult, options: FinishIdleEndRunOptions) => {
  const {pathname, goToActivities, showSnackbar} = options
  if (pathname === '/meetings/idle') return goToActivities(idleEndResult)
  const {endedMeetings, failedMeetings} = idleEndResult
  showSnackbar(
    getIdleEndedMessage(endedMeetings.length, endedMeetings.length + failedMeetings.length)
  )
}

export default finishIdleEndRun
