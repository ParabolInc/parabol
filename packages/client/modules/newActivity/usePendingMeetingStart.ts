import {useEffect, useRef} from 'react'
import useStartActivity from '../../components/ActivityLibrary/useStartActivity'
import useStartTeamHealth from '../../components/ActivityLibrary/useStartTeamHealth'
import type {PendingMeeting} from './pendingMeeting'

// The start bars' own paths: Team Health goes to the meetings list with its snackbar, and the
// others open the meeting when it starts now. A start that ends without either was a series
// scheduled for later
const usePendingMeetingStart = (pending: PendingMeeting, onScheduled: () => void) => {
  const {type, templateId, teamId, teamTemplateId, healthTeamIds} = pending
  const startActivity = useStartActivity(type, templateId ?? '', teamId, teamTemplateId)
  const [startTeamHealth, isStartingHealth] = useStartTeamHealth(templateId ?? '', [
    ...healthTeamIds
  ])
  const {mutationProps, isStarting, handleStartActivity, upgradeModalState} = startActivity
  const wasStartingRef = useRef(false)
  useEffect(() => {
    if (wasStartingRef.current && !isStarting && !mutationProps.error && !upgradeModalState) {
      onScheduled()
    }
    wasStartingRef.current = isStarting
  }, [isStarting])
  const isTeamHealth = type === 'teamHealth'
  return {
    start: isTeamHealth ? startTeamHealth : handleStartActivity,
    isStarting: isTeamHealth ? isStartingHealth : isStarting,
    startActivity
  }
}

export default usePendingMeetingStart
