import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {RRule} from 'rrule'
import type {ScheduleMeetingButton_team$key} from '~/__generated__/ScheduleMeetingButton_team.graphql'
import type {CreateGcalEventInput} from '../../__generated__/StartRetrospectiveMutation.graphql'
import type {MenuMutationProps} from '../../hooks/useMutationProps'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import {DialogTrigger} from '../../ui/Dialog/DialogTrigger'
import {ScheduleDialog} from '../ScheduleDialog'

type Props = {
  mutationProps: MenuMutationProps
  handleStartActivity: (name?: string, rrule?: RRule, gcalInput?: CreateGcalEventInput) => void
  teamRef: ScheduleMeetingButton_team$key
  placeholder: string
  withRecurrence?: boolean
  className?: string
  labelClassName?: string
}

const ScheduleMeetingButton = (props: Props) => {
  const {
    mutationProps,
    handleStartActivity,
    teamRef,
    placeholder,
    withRecurrence,
    className,
    labelClassName
  } = props
  const [open, setOpen] = useState(false)
  const {submitting} = mutationProps

  const team = useFragment(
    graphql`
      fragment ScheduleMeetingButton_team on Team {
        id
        viewerTeamMember {
          integrations {
            gcal {
              cloudProvider {
                id
              }
            }
          }
        }
        ...ScheduleDialog_team
      }
    `,
    teamRef
  )
  const {viewerTeamMember} = team

  const viewerGcalIntegration = viewerTeamMember?.integrations.gcal
  const cloudProvider = viewerGcalIntegration?.cloudProvider

  const onStartActivity = (name?: string, rrule?: RRule, gcalInput?: CreateGcalEventInput) => {
    handleStartActivity(name, rrule, gcalInput)
    setOpen(false)
  }

  if (!cloudProvider && !withRecurrence) return null
  return (
    <Dialog isOpen={open} onClose={() => setOpen(false)}>
      <DialogTrigger>
        <Button
          variant='outline'
          size='sm'
          disabled={submitting}
          className={cn('h-14', className)}
          onClick={() => setOpen(true)}
        >
          <div className={cn('text-lg', labelClassName)}>Schedule</div>
        </Button>
      </DialogTrigger>
      <DialogContent noClose className='md:max-w-md'>
        <ScheduleDialog
          teamRef={team}
          placeholder={placeholder}
          onStartActivity={onStartActivity}
          onCancel={() => setOpen(false)}
          mutationProps={mutationProps}
          withRecurrence={withRecurrence}
        />
      </DialogContent>
    </Dialog>
  )
}

export default ScheduleMeetingButton
