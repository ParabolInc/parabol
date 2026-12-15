import {useState} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import useCreateTemplate from './useCreateTemplate'

interface EditableTemplate {
  readonly id: string
  readonly viewerLowestScope: string
}

// A template the viewer's team owns opens in the editor; any other is copied to a team first.
// Without a team to own the result, neither action is offered. As in the activity library, a
// Starter team gets no custom Team Health templates
const useTemplateActions = (
  type: MeetingTypeEnum,
  pickedTemplate: EditableTemplate | undefined,
  runningTeam: {readonly id: string; readonly tier: string} | undefined,
  onPickTemplate: (templateId: string) => void,
  onEditTemplate: (templateId: string, isCopy: boolean) => void
) => {
  const [isCopyOpen, setIsCopyOpen] = useState(false)
  const [createTemplate] = useCreateTemplate()
  const openInEditor = (templateId: string, isCopy: boolean) => {
    onPickTemplate(templateId)
    onEditTemplate(templateId, isCopy)
  }
  const runningTeamId = runningTeam?.id
  const canAct = !!runningTeamId && type !== 'action'
  const canCreate = canAct && !(type === 'teamHealth' && runningTeam?.tier === 'starter')
  const editPickedTemplate =
    canAct && pickedTemplate
      ? () => {
          if (pickedTemplate.viewerLowestScope === 'TEAM') onEditTemplate(pickedTemplate.id, false)
          else setIsCopyOpen(true)
        }
      : undefined
  const newTemplate =
    canCreate && runningTeamId
      ? () => createTemplate(type, runningTeamId, (templateId) => openInEditor(templateId, false))
      : undefined
  return {
    editPickedTemplate,
    newTemplate,
    isCopyOpen,
    closeCopy: () => setIsCopyOpen(false),
    openCopyInEditor: (templateId: string) => openInEditor(templateId, true)
  }
}

export default useTemplateActions
