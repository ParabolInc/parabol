import type {ComponentType, SVGProps} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/SummarySheet_meeting.graphql'
import {ChangeHistory, GroupWork, History, MonitorHeart, Timer} from '../../ui/icons'

const meetingTypeToIconComponent = {
  retrospective: History,
  action: ChangeHistory,
  poker: Timer,
  teamPrompt: GroupWork,
  teamHealth: MonitorHeart
} satisfies Record<MeetingTypeEnum, ComponentType<SVGProps<SVGSVGElement>>>

export default meetingTypeToIconComponent
