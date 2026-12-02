import {useLocation, useNavigate} from '@tanstack/react-router'
import {useCallback, useEffect, useState} from 'react'
import type {IdleEndResult} from './idleEndRun'

export interface IdleEndResultState {
  idleEndResult: IdleEndResult | null
  hasLandedWithResult: boolean
  dismissIdleEndResult: () => void
}

const hasMeetings = ({endedMeetings, failedMeetings}: IdleEndResult) =>
  endedMeetings.length + failedMeetings.length > 0

const useIdleEndResult = (): IdleEndResultState => {
  const navigate = useNavigate()
  const location = useLocation()
  const {idleEndResult: landedResult} = location.state
  const [heldResult] = useState(() =>
    landedResult && hasMeetings(landedResult) ? landedResult : null
  )
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    if (!landedResult) return
    navigate({href: location.href, replace: true})
  }, [landedResult])

  const dismissIdleEndResult = useCallback(() => setIsDismissed(true), [])

  return {
    idleEndResult: isDismissed ? null : heldResult,
    hasLandedWithResult: !!heldResult,
    dismissIdleEndResult
  }
}

export default useIdleEndResult
