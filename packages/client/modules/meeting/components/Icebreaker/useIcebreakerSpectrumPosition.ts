import {useEffect, useRef, useState} from 'react'
import useUpdateIcebreakerResponseMutation from '../../../../mutations/useUpdateIcebreakerResponseMutation'

const SAVE_DELAY_MS = 250

interface SpectrumPick {
  position: number
  roundId: string
}

// a spot saves right after the person settles on it, so arrow-key steps don't each send one
const useIcebreakerSpectrumPosition = (
  meetingId: string,
  roundId: string,
  savedPosition: number | null
) => {
  const [updateResponse] = useUpdateIcebreakerResponseMutation()
  const [position, setPosition] = useState(savedPosition)
  // a pick carries the round it was made in, so one still waiting to save when the question changes
  // is refused by the server, quietly, instead of landing on the next question
  const pendingPickRef = useRef<SpectrumPick | null>(null)
  const savesInFlightRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const save = (pick: SpectrumPick) => {
    pendingPickRef.current = null
    savesInFlightRef.current += 1
    const settle = () => {
      savesInFlightRef.current -= 1
    }
    updateResponse({
      variables: {meetingId, roundId: pick.roundId, response: {spectrumPosition: pick.position}},
      onCompleted: settle,
      onError: settle
    })
  }
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(
    () => () => {
      clearTimeout(timerRef.current)
      if (pendingPickRef.current) saveRef.current(pendingPickRef.current)
    },
    []
  )
  // the stage and the drawer both place the viewer's pin, so a spot saved by either moves it in both,
  // though not while this one's own saves are out, whose late answers would pull the pin back a step
  useEffect(() => {
    if (pendingPickRef.current || savesInFlightRef.current > 0) return
    setPosition(savedPosition)
  }, [savedPosition])
  const pickPosition = (nextPosition: number) => {
    setPosition(nextPosition)
    const pick = {position: nextPosition, roundId}
    pendingPickRef.current = pick
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(pick), SAVE_DELAY_MS)
  }
  return [position, pickPosition] as const
}

export default useIcebreakerSpectrumPosition
