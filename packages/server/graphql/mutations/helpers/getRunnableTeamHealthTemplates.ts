import type {MeetingTemplate} from '../../../postgres/types'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'

// the Team Health templates among these that a team can still run, in the order given. With no team,
// those shared with every team in the org, so no team's own template is offered to another
const getRunnableTeamHealthTemplates = async (
  templateIds: (string | null)[],
  runner: {orgId: string; teamId?: string},
  dataLoader: DataLoaderWorker
) => {
  const uniqueTemplateIds = [...new Set(templateIds)].filter((templateId) => templateId !== null)
  const templates = (await dataLoader.get('meetingTemplates').loadMany(uniqueTemplateIds)).filter(
    isValid
  )
  const canRun = async ({isActive, type, scope, teamId}: MeetingTemplate) => {
    if (!isActive || type !== 'teamHealth') return false
    if (scope === 'PUBLIC') return true
    if (scope === 'TEAM') return teamId === runner.teamId
    const templateTeam = await dataLoader.get('teams').load(teamId)
    return templateTeam?.orgId === runner.orgId
  }
  const isRunnable = await Promise.all(templates.map(canRun))
  return templates.filter((_, idx) => isRunnable[idx])
}

export default getRunnableTeamHealthTemplates
