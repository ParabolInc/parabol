import {getIdleEndedMessage} from './getIdleConfirmCopy'
import type {IdleEndedResult} from './idleEndRun'

export interface FinishIdleEndRunOptions {
  pathname: string
  goToActivities: (idleEnded: IdleEndedResult) => Promise<void>
  showSnackbar: (message: string) => void
}

const finishIdleEndRun = async (idleEnded: IdleEndedResult, options: FinishIdleEndRunOptions) => {
  const {pathname, goToActivities, showSnackbar} = options
  if (pathname === '/meetings/idle') return goToActivities(idleEnded)
  const {endedMeetings, failedMeetings} = idleEnded
  showSnackbar(
    getIdleEndedMessage(endedMeetings.length, endedMeetings.length + failedMeetings.length)
  )
}

export default finishIdleEndRun
