import {useNavigate} from '@tanstack/react-router'
import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from 'react'
import {fetchQuery} from 'relay-runtime'
import idleMeetingsRouteQuery from '~/__generated__/IdleMeetingsRouteQuery.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import type {EndMeetingOutcome} from './endMeetingsInSequence'
import finishIdleEndRun from './finishIdleEndRun'
import type {IdleMeeting} from './IdleMeetings'
import {
  getIdleEndRun,
  type IdleEndResult,
  type IdleRunMeeting,
  startIdleEndRun,
  subscribeToIdleEndRun
} from './idleEndRun'
import useEndMeetings from './useEndMeetings'

export type IdleEndStep = 'reviewing' | 'asking' | 'ending'

export const GO_TO_ACTIVITIES_TIMEOUT_MS = 5_000

type PickedIdleMeeting = Pick<IdleMeeting, 'id' | 'name' | 'meetingType' | 'team'>

const useEndIdleMeetings = (pickedMeetings: readonly PickedIdleMeeting[]) => {
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const endMeeting = useEndMeetings()
  const endingRun = useSyncExternalStore(subscribeToIdleEndRun, getIdleEndRun)
  const [askingStep, setAskingStep] = useState<'reviewing' | 'asking'>('reviewing')
  const [isRereading, setIsRereading] = useState(false)
  const rereadCountRef = useRef(0)
  const hasPicks = pickedMeetings.length > 0

  useEffect(() => {
    if (askingStep === 'asking' && !hasPicks) setAskingStep('reviewing')
  }, [askingStep, hasPicks])

  const ask = useCallback(() => {
    if (!hasPicks) return
    setAskingStep('asking')
    setIsRereading(true)
    const rereadId = ++rereadCountRef.current
    fetchQuery(atmosphere, idleMeetingsRouteQuery, {}, {fetchPolicy: 'network-only'})
      .toPromise()
      .catch(() => {})
      .finally(() => {
        if (rereadId === rereadCountRef.current) setIsRereading(false)
      })
  }, [atmosphere, hasPicks])

  const cancel = useCallback(() => {
    setAskingStep((currentStep) => (currentStep === 'asking' ? 'reviewing' : currentStep))
  }, [])

  const confirm = () => {
    if (isRereading || !hasPicks) return
    const meetingsToEnd = pickedMeetings.map(({id, name, meetingType, team}) => ({
      id,
      name,
      meetingType,
      teamId: team.id,
      teamName: team.name
    }))
    const viewerIdAtYes = atmosphere.viewerId
    const isViewerAtYes = () => atmosphere.viewerId === viewerIdAtYes
    const endMeetingAsViewer = (meeting: IdleRunMeeting) =>
      isViewerAtYes() ? endMeeting(meeting) : Promise.resolve<EndMeetingOutcome>('failed')
    const goToActivities = (result: IdleEndResult) => {
      let landingTimer: ReturnType<typeof setTimeout> | undefined
      const landingTimeout = new Promise<void>((resolve) => {
        landingTimer = setTimeout(resolve, GO_TO_ACTIVITIES_TIMEOUT_MS)
      })
      const activitiesLanding = navigate({to: '/meetings', state: {idleEndResult: result}})
      return Promise.race([activitiesLanding, landingTimeout]).finally(() =>
        clearTimeout(landingTimer)
      )
    }
    const finishRun = async (idleEndResult: IdleEndResult) => {
      if (!isViewerAtYes()) return
      await finishIdleEndRun(idleEndResult, {
        pathname: window.location.pathname,
        goToActivities,
        showSnackbar: (message) =>
          atmosphere.eventEmitter.emit('addSnackbar', {
            key: 'idleMeetingsEnded',
            message,
            autoDismiss: 5
          })
      })
    }
    startIdleEndRun(meetingsToEnd, endMeetingAsViewer, finishRun)
    setAskingStep('reviewing')
  }

  const isAsking = askingStep === 'asking' && hasPicks
  const step: IdleEndStep = endingRun ? 'ending' : isAsking ? 'asking' : 'reviewing'
  return {step, endingRun, isRereading, ask, cancel, confirm}
}

export default useEndIdleMeetings
