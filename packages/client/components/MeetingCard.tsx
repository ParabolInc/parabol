import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {motion} from 'motion/react'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import {Lock, TaskAlt} from '~/ui/icons'
import type {MeetingCard_meeting$key} from '../__generated__/MeetingCard_meeting.graphql'
import useBreakpoint from '../hooks/useBreakpoint'
import useMeetingMemberAvatars from '../hooks/useMeetingMemberAvatars'
import {useMeetingSeriesDate} from '../hooks/useMeetingSeriesDate'
import useMeetingTurnStatus from '../hooks/useMeetingTurnStatus'
import useStartSeriesNow from '../hooks/useStartSeriesNow'
import getIdleCauseLabel from '../modules/activities/getIdleCauseLabel'
import isMeetingEndingSoon from '../modules/activities/isMeetingEndingSoon'
import MeetingEndingSoonPill from '../modules/activities/MeetingEndingSoonPill'
import {Breakpoint, ElementWidth} from '../types/constEnums'
import {cn} from '../ui/cn'
import {Menu} from '../ui/Menu/Menu'
import {MenuContent} from '../ui/Menu/MenuContent'
import {Tooltip} from '../ui/Tooltip/Tooltip'
import {TooltipContent} from '../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../ui/Tooltip/TooltipTrigger'
import getMeetingPhase from '../utils/getMeetingPhase'
import {
  MeetingTypeToReadable,
  meetingTypeToBgClass,
  meetingTypeToIllustration,
  meetingTypeToLabelClass,
  phaseLabelLookup
} from '../utils/meetings/lookups'
import reportClientError from '../utils/reportClientError'
import AvatarList from './AvatarList'
import CardButton from './CardButton'
import EditRecurrenceDialog from './EditRecurrenceDialog'
import IconLabel from './IconLabel'
import MeetingCardIdleRow from './MeetingCardIdleRow'
import MeetingCardOptionsMenuRoot from './MeetingCardOptionsMenuRoot'
import MeetingCardPresence from './MeetingCardPresence'
import MeetingSeriesManager from './MeetingSeriesManager'
import {EndRecurringMeetingModal} from './Recurrence/EndRecurringMeetingModal'
import StartMeetingSeriesNowDialog from './StartMeetingSeriesNowDialog'

const STACK_DEGREES = {0: 1, 1: -2} as const
const STACK_OFFSET_LEFT = {0: 4, 1: 2} as const
const STACK_OFFSET_TOP = {0: 3, 1: 2} as const

interface Props {
  meeting: MeetingCard_meeting$key
  showViewerTurn?: boolean
}

const MeetingCard = (props: Props) => {
  const {meeting: meetingRef, showViewerTurn = false} = props
  const meeting = useFragment(
    graphql`
      fragment MeetingCard_meeting on NewMeeting {
        ...useMeetingMemberAvatars_meeting
        ...useMeetingTurnStatus_meeting
        ...EndRecurringMeetingModal_meeting
        ...useMeetingSeriesDate_meeting
        id
        name
        meetingType
        locked
        endedAt
        autoEndsAt
        lastActivityAt
        phases {
          phaseType
          stages {
            id
            isComplete
          }
        }
        facilitatorStageId
        team {
          id
          name
          orgId
        }
        meetingMembers {
          user {
            ...AvatarListUser_user
          }
        }
        meetingSeries {
          id
          title
          cancelledAt
          nextMeetingDate
          groupId
          groupSeries {
            id
          }
          owner {
            ...MeetingSeriesManager_user
          }
          ...EditRecurrenceDialog_series
        }
        ... on TeamHealthMeeting {
          isViewerComplete
        }
      }
    `,
    meetingRef
  )
  const {
    name,
    team,
    id: meetingId,
    meetingType,
    phases,
    facilitatorStageId,
    meetingSeries,
    endedAt,
    autoEndsAt,
    lastActivityAt,
    locked,
    isViewerComplete
  } = meeting
  const [cardElement, setCardElement] = useState<HTMLDivElement | null>(null)
  const connectedUsers = useMeetingMemberAvatars(meeting, cardElement)
  const {isViewerTurn, responseProgress} = useMeetingTurnStatus(meeting)
  const {label: dateLabel, tooltip: readableNextMeetingDate} = useMeetingSeriesDate(meeting)
  const maybeTabletPlus = useBreakpoint(Breakpoint.FUZZY_TABLET)
  const [isCopied, setIsCopied] = useState(false)
  const popTooltip = () => {
    setIsCopied(true)
    setTimeout(() => {
      setIsCopied(false)
    }, 2000)
  }

  const [isRecurrenceSettingsOpen, setIsRecurrenceSettingsOpen] = useState(false)
  const [isEndRecurringMeetingOpen, setIsEndRecurringMeetingOpen] = useState(false)
  const {
    isStartSeriesNowOpen,
    closeStartSeriesNow,
    startNextMeeting,
    onStartSeriesNow,
    isStartingSeries
  } = useStartSeriesNow({meetingSeriesId: meetingSeries?.id, endedAt})

  if (!team) {
    // 95% sure there's a bug in relay causing this
    reportClientError(new Error('Missing Team on Meeting'))
    return null
  }
  const {id: teamId, name: teamName, orgId} = team

  const isRecurring = !!(meetingSeries && !meetingSeries.cancelledAt)
  const isCompleted = !!endedAt
  const isEndingSoon = isMeetingEndingSoon({autoEndsAt, endedAt})
  const meetingPhase = getMeetingPhase(phases, facilitatorStageId)
  const meetingPhaseLabel = isCompleted
    ? 'Completed'
    : (meetingPhase && phaseLabelLookup[meetingPhase.phaseType]) || 'Complete'
  const statusLabel =
    showViewerTurn && !isCompleted && responseProgress ? responseProgress.label : meetingPhaseLabel

  const imgSection = (
    <div className='relative block rounded-t-card'>
      <div
        className={cn(
          'absolute top-0 bottom-1.5 block w-full rounded-t-card',
          meetingTypeToBgClass[meetingType]
        )}
      />
      <span className='absolute top-2 left-2 font-semibold text-white text-xs'>
        {MeetingTypeToReadable[meetingType]}
      </span>
      {isRecurring && (
        <span
          className={cn(
            'absolute top-2 right-2 rounded-[64px] bg-[#fffc] px-2 py-1 font-medium text-[11px] leading-3',
            meetingTypeToLabelClass[meetingType]
          )}
        >
          Recurring
        </span>
      )}
      <img
        src={meetingTypeToIllustration[meetingType]}
        alt=''
        className='relative mx-auto block h-45 overflow-hidden rounded-t-card pt-6 dark:brightness-[.94]'
      />
    </div>
  )

  return (
    <motion.div
      ref={setCardElement}
      className='relative m-3 max-w-full shrink-0 select-none'
      style={{width: maybeTabletPlus ? ElementWidth.MEETING_CARD : 'calc(100% - 24px)'}}
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0, transition: {duration: 0.15, ease: 'easeOut'}}}
      transition={{duration: 0.25, ease: 'easeIn'}}
    >
      <div className='relative hover:shadow-[var(--shadow-card-hover)]'>
        {isRecurring && (
          <>
            <div
              aria-hidden='true'
              className='absolute block h-full w-full rounded-card bg-surface-card shadow-[var(--shadow-card)]'
              style={{
                left: STACK_OFFSET_LEFT[0],
                top: STACK_OFFSET_TOP[0],
                transform: `rotate(${STACK_DEGREES[0]}deg)`
              }}
            >
              {imgSection}
            </div>
            <div
              aria-hidden='true'
              className='absolute block h-full w-full rounded-card bg-surface-card shadow-[var(--shadow-card)]'
              style={{
                left: STACK_OFFSET_LEFT[1],
                top: STACK_OFFSET_TOP[1],
                transform: `rotate(${STACK_DEGREES[1]}deg)`
              }}
            >
              {imgSection}
            </div>
          </>
        )}
        <div className='relative rounded-card bg-surface-card shadow-[var(--shadow-card)]'>
          <div className='relative block rounded-t-card'>
            <div
              className={cn(
                'absolute top-0 bottom-1.5 block w-full rounded-t-card',
                meetingTypeToBgClass[meetingType]
              )}
            />
            <span className='absolute top-2 left-2 font-semibold text-white text-xs'>
              {MeetingTypeToReadable[meetingType]}
            </span>
            {(isRecurring || isEndingSoon) && (
              <div className='absolute top-2 right-2 flex items-center gap-1'>
                {isEndingSoon && autoEndsAt && <MeetingEndingSoonPill autoEndsAt={autoEndsAt} />}
                {isRecurring && (
                  <span
                    className={cn(
                      'rounded-[64px] bg-[#fffc] px-2 py-1 font-medium text-[11px] leading-3',
                      meetingTypeToLabelClass[meetingType]
                    )}
                  >
                    Recurring
                  </span>
                )}
              </div>
            )}
            <Link to='/meet/$meetingId' params={{meetingId}} tabIndex={-1} aria-hidden='true'>
              <img
                src={meetingTypeToIllustration[meetingType]}
                alt=''
                className='relative mx-auto block h-45 overflow-hidden rounded-t-card pt-6 dark:brightness-[.94]'
              />
            </Link>
            {isRecurring && meetingSeries.owner && (
              <MeetingSeriesManager
                userRef={meetingSeries.owner}
                meetingType={meetingType}
                isGroup={!!meetingSeries.groupId}
              />
            )}
          </div>
          <div className='pt-1 pr-2 pb-3 pl-4'>
            <div className='relative flex items-center'>
              {locked && (
                <Link
                  to='/me/organizations/$orgId/billing'
                  params={{orgId}}
                  aria-label='Unlock this meeting'
                >
                  <Lock className='text-tomato-500' />
                </Link>
              )}
              <Link to='/meet/$meetingId' params={{meetingId}}>
                {isRecurring ? (
                  <>
                    <span className='wrap-break-word block pt-1 pr-8 text-fg-primary text-xl leading-6'>
                      {meetingSeries.title}
                    </span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className='cursor-pointer text-fg-secondary text-sm'>{dateLabel}</div>
                      </TooltipTrigger>
                      <TooltipContent side='bottom'>{readableNextMeetingDate}</TooltipContent>
                    </Tooltip>
                  </>
                ) : (
                  <span className='wrap-break-word block pt-1 pr-8 text-fg-primary text-xl leading-6'>
                    {name}
                  </span>
                )}
              </Link>
              <Tooltip open={isCopied}>
                <Menu
                  trigger={
                    <CardButton
                      className='absolute top-0 right-0 h-8 w-8 text-fg-primary opacity-100 hover:bg-surface-hover'
                      aria-label='Edit the meeting'
                    >
                      <TooltipTrigger asChild>
                        <IconLabel icon='more_vert' />
                      </TooltipTrigger>
                    </CardButton>
                  }
                >
                  <MenuContent align='end' sideOffset={4}>
                    <MeetingCardOptionsMenuRoot
                      meetingId={meetingId}
                      teamId={teamId}
                      popTooltip={popTooltip}
                      openEndRecurringMeetingModal={() => setIsEndRecurringMeetingOpen(true)}
                      openRecurrenceSettingsModal={() => setIsRecurrenceSettingsOpen(true)}
                      onStartSeriesNow={onStartSeriesNow}
                    />
                  </MenuContent>
                </Menu>
                <TooltipContent side='bottom' align='end'>
                  Copied!
                </TooltipContent>
              </Tooltip>
            </div>
            <Link to='/meet/$meetingId' params={{meetingId}}>
              <span className='wrap-break-word block pt-1 pb-2 text-fg-muted text-sm'>
                {teamName} • {statusLabel}
                {isViewerComplete && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* the span anchors the tooltip, which the icon has no ref for. h-5 is the
                          text-sm line box, so the icon centers on the caps; align-middle would
                          center it on the x-height & read low next to a capitalized label */}
                      <span
                        className='ml-1 inline-flex h-5 items-center align-top text-jade-500'
                        role='img'
                        aria-label='You have answered every question'
                      >
                        <TaskAlt className='text-[16px]' />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side='bottom'>You have answered every question</TooltipContent>
                  </Tooltip>
                )}
              </span>
            </Link>
            {isEndingSoon && connectedUsers.length === 0 ? (
              <MeetingCardIdleRow
                idleLabel={getIdleCauseLabel(new Date(lastActivityAt), new Date())}
                canRespond={showViewerTurn && isViewerTurn}
                meetingId={meetingId}
                meetingName={isRecurring ? meetingSeries.title : name}
                meetingType={meetingType}
              />
            ) : showViewerTurn ? (
              <MeetingCardPresence
                users={connectedUsers}
                isViewerTurn={isViewerTurn}
                meetingId={meetingId}
                meetingName={isRecurring ? meetingSeries.title : name}
                meetingType={meetingType}
              />
            ) : (
              <AvatarList
                users={connectedUsers}
                size={28}
                borderColor='var(--color-surface-card)'
              />
            )}
          </div>
          {meeting && (
            <EndRecurringMeetingModal
              meetingRef={meeting}
              hasSeries={isRecurring}
              nextMeetingDate={isRecurring ? meetingSeries.nextMeetingDate : undefined}
              isOpen={isEndRecurringMeetingOpen}
              closeModal={() => setIsEndRecurringMeetingOpen(false)}
            />
          )}
          {isRecurring && (
            <StartMeetingSeriesNowDialog
              isOpen={isStartSeriesNowOpen}
              onClose={closeStartSeriesNow}
              onConfirm={startNextMeeting}
              isSubmitting={isStartingSeries}
              // the siblings are only handed to the owner, who is the one that can start them
              teamCount={meetingSeries.groupSeries.length + 1}
            />
          )}
          {isRecurring && (
            <EditRecurrenceDialog
              seriesRef={meetingSeries}
              isOpen={isRecurrenceSettingsOpen}
              onClose={() => setIsRecurrenceSettingsOpen(false)}
            />
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default MeetingCard
