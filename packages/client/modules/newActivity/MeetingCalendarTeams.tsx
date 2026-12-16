import {Checkbox} from '../../ui/Checkbox/Checkbox'

interface Props {
  teams: readonly {
    readonly id: string
    readonly name: string
    readonly organization: {readonly id: string; readonly name: string}
  }[]
  hiddenTeamIds: ReadonlySet<string>
  onToggleTeam: (teamId: string) => void
}

const MeetingCalendarTeams = ({teams, hiddenTeamIds, onToggleTeam}: Props) => {
  const orgs = [...new Map(teams.map(({organization}) => [organization.id, organization])).values()]
  return (
    <section className='flex flex-col gap-3'>
      <h2 className='m-0 font-semibold text-sm'>Teams</h2>
      {orgs.map((org) => (
        <div key={org.id} className='flex flex-col gap-1.5'>
          <span className='text-fg-secondary text-xs'>{org.name}</span>
          {teams
            .filter(({organization}) => organization.id === org.id)
            .map(({id, name}) => (
              <label key={id} className='flex cursor-pointer items-center gap-2 text-sm'>
                <Checkbox
                  checked={!hiddenTeamIds.has(id)}
                  onCheckedChange={() => onToggleTeam(id)}
                />
                {name}
              </label>
            ))}
        </div>
      ))}
    </section>
  )
}

export default MeetingCalendarTeams
