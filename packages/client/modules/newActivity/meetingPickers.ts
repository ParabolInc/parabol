import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {CalendarInlineOption} from './CalendarInlineSelect'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'

// what a meeting being placed can change from its popover; the page placing it owns the choices
export interface MeetingPickers {
  typeOptions: readonly MeetingTypeEnum[]
  templateOptions: readonly CalendarInlineOption[]
  teamOptions: readonly CalendarInlineOption[]
  onTypeChange: (type: MeetingTypeEnum) => void
  onTemplateChange: (templateId: string) => void
  onTeamChange: (teamId: string) => void
  onBrowseTemplates: () => void
}

interface NamedItem {
  readonly id: string
  readonly name: string
}

type PickerHandlers = Omit<MeetingPickers, 'typeOptions' | 'templateOptions' | 'teamOptions'>

// The popover offers a few templates by name, in the order given, and the full list a click away
export const getMeetingPickers = (
  typeTemplates: readonly NamedItem[],
  offeredTemplateIds: readonly (string | null | undefined)[],
  teams: readonly NamedItem[],
  handlers: PickerHandlers
): MeetingPickers => ({
  typeOptions: MEETING_TYPE_ORDER,
  templateOptions: [...new Set(offeredTemplateIds)].flatMap((templateId) => {
    const template = typeTemplates.find(({id}) => id === templateId)
    return template ? [{value: template.id, label: template.name}] : []
  }),
  teamOptions: teams.map(({id, name}) => ({value: id, label: name})),
  ...handlers
})
