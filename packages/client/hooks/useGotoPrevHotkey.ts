import {useCallback, useEffect, useRef} from 'react'
import handleHotkey from '../utils/meetings/handleHotkey'
import type {TakeArrowStep} from './useGotoNext'
import useGotoPrev from './useGotoPrev'
import type useGotoStageId from './useGotoStageId'
import useHotkey from './useHotkey'

const useGotoPrevHotkey = (
  meetingRef: any,
  gotoStageId: ReturnType<typeof useGotoStageId>,
  takeArrowStep?: TakeArrowStep
) => {
  const gotoPrev = useGotoPrev(meetingRef, gotoStageId, takeArrowStep)
  const latestHandler = useRef<typeof gotoPrev>(undefined)
  useEffect(() => {
    latestHandler.current = gotoPrev
  }, [gotoPrev])
  const cb = useCallback(
    handleHotkey(() => {
      latestHandler.current && latestHandler.current()
    }),
    []
  )
  useHotkey('left', cb)
}

export default useGotoPrevHotkey
