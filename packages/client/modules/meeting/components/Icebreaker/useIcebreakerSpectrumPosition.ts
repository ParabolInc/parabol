import {useEffect, useRef, useState} from 'react'
import useUpdateIcebreakerResponseMutation from '../../../../mutations/useUpdateIcebreakerResponseMutation'

const SAVE_DELAY_MS = 250

// a spot saves right after the person settles on it, so arrow-key steps don't each send one
const useIcebreakerSpectrumPosition = (meetingId: string, savedPosition: number | null) => {
  const [updateResponse] = useUpdateIcebreakerResponseMutation()
  const [position, setPosition] = useState(savedPosition)
  const pendingPositionRef = useRef<number | null>(null)
  const savesInFlightRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const save = (spectrumPosition: number) => {
    pendingPositionRef.current = null
    savesInFlightRef.current += 1
    const settle = () => {
      savesInFlightRef.current -= 1
    }
    updateResponse({
      variables: {meetingId, response: {spectrumPosition}},
      onCompleted: settle,
      onError: settle
    })
  }
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(
    () => () => {
      clearTimeout(timerRef.current)
      if (pendingPositionRef.current !== null) saveRef.current(pendingPositionRef.current)
    },
    []
  )
  // the stage and the drawer both place the viewer's pin, so a spot saved by either moves it in both,
  // though not while this one's own saves are out, whose late answers would pull the pin back a step
  useEffect(() => {
    if (pendingPositionRef.current !== null || savesInFlightRef.current > 0) return
    setPosition(savedPosition)
  }, [savedPosition])
  const pickPosition = (nextPosition: number) => {
    setPosition(nextPosition)
    pendingPositionRef.current = nextPosition
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(nextPosition), SAVE_DELAY_MS)
  }
  return [position, pickPosition] as const
}

export default useIcebreakerSpectrumPosition
