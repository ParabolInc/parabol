import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {ActivityDemo_team$key} from '../../__generated__/ActivityDemo_team.graphql'
import type {ActivityDemo_template$key} from '../../__generated__/ActivityDemo_template.graphql'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {Button} from '../../ui/Button/Button'
import {Edit} from '../../ui/icons'
import DemoBoard from './DemoBoard'
import DemoPhaseStrip from './DemoPhaseStrip'
import {getDemoPhases} from './demoPhases'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import useDemoPlayback from './useDemoPlayback'

interface Props {
  type: MeetingTypeEnum
  templateRef: ActivityDemo_template$key | null
  teamRef: ActivityDemo_team$key | null
  onEditTemplate: (() => void) | undefined
  // the template browser or editor, laid over the demo while it waits paused
  cover: ReactNode
}

// what a team without settings of its own would run
const DEFAULT_PHASE_TYPES: Partial<Record<MeetingTypeEnum, string[]>> = {
  retrospective: ['reflect', 'group', 'vote', 'discuss'],
  poker: ['SCOPE', 'ESTIMATE'],
  action: ['checkin', 'updates', 'agendaitems']
}

const ActivityDemo = (props: Props) => {
  const {type, templateRef, teamRef, onEditTemplate, cover} = props
  const template = useFragment(
    graphql`
      fragment ActivityDemo_template on MeetingTemplate {
        id
        name
        ...DemoBoard_template
      }
    `,
    templateRef
  )
  const team = useFragment(
    graphql`
      fragment ActivityDemo_team on Team {
        retroSettings: meetingSettings(meetingType: retrospective) {
          phaseTypes
          ... on RetrospectiveMeetingSettings {
            disableAnonymity
          }
        }
        pokerSettings: meetingSettings(meetingType: poker) {
          phaseTypes
        }
        actionSettings: meetingSettings(meetingType: action) {
          phaseTypes
        }
      }
    `,
    teamRef
  )
  const settingsPhaseTypes =
    type === 'retrospective'
      ? team?.retroSettings.phaseTypes
      : type === 'poker'
        ? team?.pokerSettings.phaseTypes
        : type === 'action'
          ? team?.actionSettings.phaseTypes
          : undefined
  const isAnonymous = !team?.retroSettings.disableAnonymity
  const phases = getDemoPhases(
    type,
    settingsPhaseTypes ?? DEFAULT_PHASE_TYPES[type] ?? [],
    isAnonymous
  )
  const playback = useDemoPlayback(phases, `${type}:${template?.id}`, !!cover)
  const {phaseIndex, step} = playback
  return (
    <div className='relative flex min-h-0 flex-1 flex-col gap-4 p-6'>
      <div className='flex min-h-9 shrink-0 items-baseline gap-3'>
        <h2 className='m-0 font-semibold text-xl leading-7'>{MEETING_TYPE_INFO[type].name}</h2>
        {type !== 'action' && template && (
          <span className='min-w-0 truncate text-fg-secondary text-sm'>{template.name}</span>
        )}
        {onEditTemplate && (
          <Button
            variant='outline'
            size='md'
            onClick={onEditTemplate}
            className='ml-auto gap-1.5 self-center'
          >
            <Edit className='text-base' />
            Edit template
          </Button>
        )}
      </div>
      <div className='relative min-h-0 flex-1 overflow-hidden rounded-xl border border-hairline bg-surface-well'>
        <DemoBoard templateRef={template ?? null} phase={phases[phaseIndex]} step={step} />
      </div>
      <DemoPhaseStrip
        type={type}
        phases={phases}
        phaseIndex={phaseIndex}
        step={step}
        isPlaying={playback.isPlaying}
        isReducedMotion={playback.isReducedMotion}
        onSelectPhase={playback.selectPhase}
        onTogglePlaying={playback.togglePlaying}
      />
      {cover && (
        <div className='absolute inset-0 flex min-h-0 flex-col bg-surface-card'>{cover}</div>
      )}
    </div>
  )
}

export default ActivityDemo
