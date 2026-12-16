import {useEffect, useRef, useState} from 'react'
import useUpdateCheckInResponseMutation from '../../../../mutations/useUpdateCheckInResponseMutation'

const SAVE_DELAY_MS = 250

// a spot saves right after the person settles on it, so arrow-key steps don't each send one
const useCheckInSpectrumPosition = (meetingId: string, savedPosition: number | null) => {
  const [updateResponse] = useUpdateCheckInResponseMutation()
  const [position, setPosition] = useState(savedPosition)
  const pendingPositionRef = useRef<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const save = (spectrumPosition: number) => {
    pendingPositionRef.current = null
    updateResponse({variables: {meetingId, response: {spectrumPosition}}})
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
  // the stage and the drawer both place the viewer's pin, so a spot saved by either moves it in both
  useEffect(() => {
    if (pendingPositionRef.current === null) setPosition(savedPosition)
  }, [savedPosition])
  const pickPosition = (nextPosition: number) => {
    setPosition(nextPosition)
    pendingPositionRef.current = nextPosition
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(nextPosition), SAVE_DELAY_MS)
  }
  return [position, pickPosition] as const
}

export default useCheckInSpectrumPosition
