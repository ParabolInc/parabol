import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import useAddPokerTemplateMutation from '../../mutations/useAddPokerTemplateMutation'
import useAddPromptTemplateMutation from '../../mutations/useAddPromptTemplateMutation'
import useAddTeamHealthTemplateMutation from '../../mutations/useAddTeamHealthTemplateMutation'

// A blank template for a team. Without a placeholder, the start page lists it once the server
// answers; a failure, such as running out of free custom templates, shows the server's snackbar
const useCreateTemplate = () => {
  const [addPromptTemplate, promptSubmitting] = useAddPromptTemplateMutation()
  const [addPokerTemplate, pokerSubmitting] = useAddPokerTemplateMutation()
  const [addTeamHealthTemplate, teamHealthSubmitting] = useAddTeamHealthTemplateMutation()
  const submitting = promptSubmitting || pokerSubmitting || teamHealthSubmitting
  const createTemplate = (
    type: MeetingTypeEnum,
    teamId: string,
    onCreated: (templateId: string) => void
  ) => {
    if (submitting) return
    if (type === 'retrospective' || type === 'teamPrompt') {
      addPromptTemplate({
        variables: {teamId, type},
        optimisticUpdater: undefined,
        onCompleted: (res, errors) => {
          if (!errors?.length) onCreated(res.addPromptTemplate.template.id)
        }
      })
    } else if (type === 'poker') {
      addPokerTemplate({
        variables: {teamId},
        optimisticUpdater: undefined,
        onCompleted: (res) => {
          const templateId =
            res.addPokerTemplate?.useAddPokerTemplateMutation_team?.pokerTemplate?.id
          if (templateId) onCreated(templateId)
        }
      })
    } else if (type === 'teamHealth') {
      addTeamHealthTemplate({
        variables: {teamId},
        onCompleted: (res) => {
          const templateId = res.addTeamHealthTemplate?.teamHealthTemplate?.id
          if (templateId) onCreated(templateId)
        }
      })
    }
  }
  return [createTemplate, submitting] as const
}

export default useCreateTemplate
