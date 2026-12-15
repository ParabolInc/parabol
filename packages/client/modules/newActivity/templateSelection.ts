import sortByTier from '../../utils/sortByTier'

interface SelectableTemplate {
  readonly id: string
  readonly scope: string
  readonly teamId: string
  readonly orgId: string
}

interface ListedTemplate extends SelectableTemplate {
  readonly lastUsedAt: string | null | undefined
  readonly updatedAt: string
}

interface SelectableTeam {
  readonly id: string
  readonly orgId: string
  readonly tier: string
  readonly name: string
}

const RECENT_CUSTOM_TEMPLATE_LIMIT = 5

const findInOrder = <T extends SelectableTemplate>(
  templates: readonly T[],
  ids: readonly string[]
) => ids.flatMap((templateId) => templates.filter(({id}) => id === templateId))

// A team's own pick for the meeting type wins, then the first of Parabol's short list
export const getDefaultTemplate = <T extends SelectableTemplate>(
  templates: readonly T[],
  teamTemplateId: string | null | undefined,
  featuredIds: readonly string[]
) =>
  templates.find(({id}) => id === teamTemplateId) ??
  findInOrder(templates, featuredIds)[0] ??
  templates.find(({scope}) => scope === 'PUBLIC') ??
  templates[0]

// Only the teams a template is shared with can run it
export const getTemplateTeams = <T extends SelectableTeam>(
  teams: readonly T[],
  template: SelectableTemplate | undefined
) => {
  if (!template || template.scope === 'PUBLIC') return teams
  if (template.scope === 'ORGANIZATION') return teams.filter(({orgId}) => orgId === template.orgId)
  return teams.filter(({id}) => id === template.teamId)
}

// Keeps the team the viewer chose when the template allows it, else the template's own team
export const getRunningTeam = <T extends SelectableTeam>(
  templateTeams: readonly T[],
  chosenTeamId: string | null | undefined,
  template: SelectableTemplate | undefined
) =>
  templateTeams.find(({id}) => id === chosenTeamId) ??
  templateTeams.find(({id}) => id === template?.teamId) ??
  sortByTier(templateTeams)[0]

const lastActivityOf = ({lastUsedAt, updatedAt}: ListedTemplate) =>
  Date.parse(lastUsedAt ?? updatedAt)

// Yours lists the most recently used of the viewer's teams' and organizations' templates, Parabol's
// its short list. A template picked from the full list joins its group, so the pick stays in view
export const getTemplateGroups = <T extends ListedTemplate>(
  templates: readonly T[],
  featuredIds: readonly string[],
  pickedTemplateId: string | undefined
) => {
  const withPicked = (listedTemplates: T[], pool: T[]) => {
    const pickedTemplate = pool.find(({id}) => id === pickedTemplateId)
    return pickedTemplate && !listedTemplates.includes(pickedTemplate)
      ? [...listedTemplates, pickedTemplate]
      : listedTemplates
  }
  const customTemplates = templates.filter(({scope}) => scope !== 'PUBLIC')
  const publicTemplates = templates.filter(({scope}) => scope === 'PUBLIC')
  const recentCustomTemplates = customTemplates
    .toSorted((a, b) => lastActivityOf(b) - lastActivityOf(a))
    .slice(0, RECENT_CUSTOM_TEMPLATE_LIMIT)
  const featuredTemplates = findInOrder(publicTemplates, featuredIds)
  const yours = withPicked(recentCustomTemplates, customTemplates)
  const parabol = withPicked(
    featuredTemplates.length > 0 ? featuredTemplates : publicTemplates,
    publicTemplates
  )
  return {yours, parabol, unlistedCount: templates.length - yours.length - parabol.length}
}
