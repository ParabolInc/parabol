import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NewMeetingSettingsToggleReviewPastTasks_settings$key} from '~/__generated__/NewMeetingSettingsToggleReviewPastTasks_settings.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import useMutationProps from '../hooks/useMutationProps'
import SetMeetingSettingsMutation from '../mutations/SetMeetingSettingsMutation'
import NewMeetingSettingsSwitchRow from './NewMeetingSettingsSwitchRow'
import NewMeetingSettingsToggleRow from './NewMeetingSettingsToggleRow'

interface Props {
  settingsRef: NewMeetingSettingsToggleReviewPastTasks_settings$key
  className?: string
  variant?: 'card' | 'switch'
}

const NewMeetingSettingsToggleReviewPastTasks = (props: Props) => {
  const {settingsRef, className, variant = 'card'} = props
  const settings = useFragment(
    graphql`
      fragment NewMeetingSettingsToggleReviewPastTasks_settings on TeamMeetingSettings {
        id
        phaseTypes
      }
    `,
    settingsRef
  )
  const {id: settingsId, phaseTypes} = settings
  const hasReviewPastTasks = phaseTypes.includes('updates')
  const atmosphere = useAtmosphere()
  const {onCompleted, onError, submitting, submitMutation} = useMutationProps()
  const toggleReviewPastTasks = () => {
    if (submitting) return
    submitMutation()
    SetMeetingSettingsMutation(
      atmosphere,
      {reviewPastTasksEnabled: !hasReviewPastTasks, settingsId},
      {onError, onCompleted}
    )
  }
  const Row = variant === 'switch' ? NewMeetingSettingsSwitchRow : NewMeetingSettingsToggleRow
  return (
    <Row
      active={hasReviewPastTasks}
      className={className}
      label='Review Tasks'
      tooltip='Go over your team’s open tasks before reflecting'
      onClick={toggleReviewPastTasks}
    />
  )
}

export default NewMeetingSettingsToggleReviewPastTasks
