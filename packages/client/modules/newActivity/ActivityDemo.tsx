import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {ActivityDemo_team$key} from '../../__generated__/ActivityDemo_team.graphql'
import type {ActivityDemo_template$key} from '../../__generated__/ActivityDemo_template.graphql'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {Button} from '../../ui/Button/Button'
import {Edit} from '../../ui/icons'
import ActivityFrame from './ActivityFrame'
import DemoPhaseContext from './DemoPhaseContext'
import DemoPhaseStrip from './DemoPhaseStrip'
import DemoStage from './DemoStage'
import {getDemoPhases, TEMPLATE_PHASE_KEYS} from './demoPhases'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import type {DemoPlaybackSnapshot} from './newActivitySnapshot'
import TemplateFavoriteButton from './TemplateFavoriteButton'
import useDemoPlayback from './useDemoPlayback'
import useRemoveDemoPhase from './useRemoveDemoPhase'

interface Props {
  type: MeetingTypeEnum
  templateRef: ActivityDemo_template$key | null
  teamRef: ActivityDemo_team$key | null
  onEditTemplate: (() => void) | undefined
  isFavorite: boolean
  editor: ReactNode
  cover: ReactNode
  resumeFrom: DemoPlaybackSnapshot | null
}

// what a team without settings of its own would run
const DEFAULT_PHASE_TYPES: Partial<Record<MeetingTypeEnum, string[]>> = {
  retrospective: ['reflect', 'group', 'vote', 'discuss'],
  poker: ['SCOPE', 'ESTIMATE'],
  action: ['checkin', 'updates', 'agendaitems']
}

const ActivityDemo = (props: Props) => {
  const {type, templateRef, teamRef, onEditTemplate, isFavorite, editor, cover} = props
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
          id
          phaseTypes
          ... on RetrospectiveMeetingSettings {
            disableAnonymity
          }
        }
        pokerSettings: meetingSettings(meetingType: poker) {
          id
          phaseTypes
        }
        actionSettings: meetingSettings(meetingType: action) {
          id
          phaseTypes
        }
      }
    `,
    teamRef
  )
  const settings =
    type === 'retrospective'
      ? team?.retroSettings
      : type === 'poker'
        ? team?.pokerSettings
        : type === 'action'
          ? team?.actionSettings
          : undefined
  const isAnonymous = !team?.retroSettings.disableAnonymity
  const phases = getDemoPhases(
    type,
    settings?.phaseTypes ?? DEFAULT_PHASE_TYPES[type] ?? [],
    isAnonymous
  )
  const isEditing = !!editor
  const playback = useDemoPlayback(phases, {
    restartKey: type,
    showKey: isEditing ? `${template?.id}:editing` : template?.id,
    showPhaseKey: TEMPLATE_PHASE_KEYS[type],
    isCovered: !!cover || isEditing,
    resumeFrom: props.resumeFrom
  })
  const removePhase = useRemoveDemoPhase(settings?.id)
  return (
    <DemoPhaseContext.Provider value={phases[playback.phaseIndex] ?? null}>
      <ActivityFrame
        type={type}
        templateName={
          type !== 'action' &&
          template && (
            <span className='min-w-0 truncate text-fg-secondary text-xl leading-7'>
              {template.name}
            </span>
          )
        }
        actions={
          <>
            {type !== 'action' && template && (
              <TemplateFavoriteButton
                templateId={template.id}
                templateName={template.name}
                isFavorite={isFavorite}
              />
            )}
            {onEditTemplate && (
              <Button variant='outline' size='md' onClick={onEditTemplate} className='gap-1.5'>
                <Edit className='text-base' />
                Edit template
              </Button>
            )}
          </>
        }
        board={
          <DemoStage
            templateRef={template ?? null}
            phases={phases}
            playback={playback}
            ink={MEETING_TYPE_INFO[type].ink}
          />
        }
        footer={
          <div inert={isEditing}>
            <DemoPhaseStrip
              type={type}
              phases={phases}
              phaseIndex={playback.phaseIndex}
              step={playback.step}
              isPlaying={playback.isPlaying}
              isReducedMotion={playback.isReducedMotion}
              onSelectPhase={playback.selectPhase}
              onRemovePhase={removePhase}
            />
          </div>
        }
        editor={editor}
        cover={cover}
      />
    </DemoPhaseContext.Provider>
  )
}

export default ActivityDemo
