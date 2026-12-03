import graphql from 'babel-plugin-relay/macro'
import {type KeyboardEvent, useCallback, useRef} from 'react'
import {readInlineData} from 'relay-runtime'
import type {useGotoNext_meeting$key} from '~/__generated__/useGotoNext_meeting.graphql'
import findStageAfterId from '../utils/meetings/findStageAfterId'
import findStageById from '../utils/meetings/findStageById'
import type useGotoStageId from './useGotoStageId'

// A meeting can step on the arrow keys its own way, like a Team Health check or a retro showing one.
// Returns false to leave the key to the meeting's stages
export type TakeArrowStep = (
  direction: 'next' | 'prev',
  gotoStageId: ReturnType<typeof useGotoStageId>
) => boolean

export const useGotoNext = (
  meetingRef: useGotoNext_meeting$key,
  gotoStageId: ReturnType<typeof useGotoStageId>,
  takeArrowStep?: TakeArrowStep
) => {
  const ref = useRef<HTMLButtonElement>(null)
  const meeting = readInlineData(
    graphql`
      fragment useGotoNext_meeting on NewMeeting @inline {
        localStage {
          id
        }
        phases {
          id
          stages {
            id
            isComplete
          }
        }
      }
    `,
    meetingRef
  )
  const gotoNext = useCallback(
    (options: {isHotkey?: boolean} = {}) => {
      if (options.isHotkey && takeArrowStep?.('next', gotoStageId)) return
      const {localStage, phases} = meeting
      const {id: localStageId} = localStage
      const currentStageRes = findStageById(phases, localStageId)
      const nextStageRes = findStageAfterId(phases, localStageId)
      if (!nextStageRes || !currentStageRes) return
      const {stage} = nextStageRes
      const {id: nextStageId} = stage
      if (!options.isHotkey || currentStageRes.stage.isComplete) {
        gotoStageId(nextStageId).catch(() => {
          /*ignore*/
        })
      } else if (options.isHotkey) {
        ref.current && ref.current.focus()
      }
    },
    [gotoStageId, meeting, takeArrowStep]
  )
  // The hotkeys only work while nothing has focus, so the button steps on its own arrow keys. A step
  // lets go of the focus, so the hotkeys take the next key, and past the last step one press focuses
  // the button instead of moving the whole team on. Stopping the event keeps the hotkeys, which then
  // see nothing focused, from stepping again
  const stepOnArrowKey = (e: KeyboardEvent) => {
    const direction = e.key === 'ArrowRight' ? 'next' : e.key === 'ArrowLeft' ? 'prev' : null
    if (!direction || !takeArrowStep?.(direction, gotoStageId)) return false
    e.stopPropagation()
    ref.current?.blur()
    return true
  }
  return {gotoNext, stepOnArrowKey, ref}
}

export default useGotoNext
