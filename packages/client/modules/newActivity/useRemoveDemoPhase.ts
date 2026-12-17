import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import SetMeetingSettingsMutation from '../../mutations/SetMeetingSettingsMutation'
import {type DemoPhaseKey, OPTIONAL_PHASE_OFF} from './demoPhases'

const useRemoveDemoPhase = (settingsId: string | undefined) => {
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitting, submitMutation} = useMutationProps()
  if (!settingsId) return undefined
  return (phaseKey: DemoPhaseKey) => {
    const phaseOff = OPTIONAL_PHASE_OFF[phaseKey]
    if (!phaseOff || submitting) return
    submitMutation()
    SetMeetingSettingsMutation(atmosphere, {settingsId, ...phaseOff}, {onError, onCompleted})
  }
}

export default useRemoveDemoPhase
