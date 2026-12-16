import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SeriesPeopleRow_team$key} from '../../__generated__/SeriesPeopleRow_team.graphql'
import {Avatar} from '../../ui/Avatar/Avatar'
import {AvatarFallback} from '../../ui/Avatar/AvatarFallback'
import {AvatarImage} from '../../ui/Avatar/AvatarImage'

interface Props {
  teamRef: SeriesPeopleRow_team$key
  onInvite: () => void
}

const SHOWN_AVATARS = 5

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

// everyone on the team joins every meeting, so the people are the team, and Invite adds to it
const SeriesPeopleRow = ({teamRef, onInvite}: Props) => {
  const team = useFragment(
    graphql`
      fragment SeriesPeopleRow_team on Team {
        name
        teamMembers {
          id
          user {
            preferredName
            picture
          }
        }
      }
    `,
    teamRef
  )
  const {name, teamMembers} = team
  return (
    <span className='flex flex-wrap items-center gap-x-2.5 gap-y-1'>
      <span className='flex pl-1' aria-hidden='true'>
        {teamMembers.slice(0, SHOWN_AVATARS).map(({id, user}) => (
          <Avatar key={id} className='-ml-1 size-6 border-2 border-surface-raised'>
            <AvatarImage src={user.picture} alt='' />
            <AvatarFallback className='bg-slate-600 text-[10px] text-white'>
              {initialsOf(user.preferredName)}
            </AvatarFallback>
          </Avatar>
        ))}
      </span>
      <span className='whitespace-nowrap text-fg-secondary'>
        {teamMembers.length} on {name}
      </span>
      <button
        type='button'
        onClick={onInvite}
        className='cursor-pointer border-0 bg-transparent p-0 font-semibold text-accent [font:inherit] hover:underline'
      >
        Invite
      </button>
    </span>
  )
}

export default SeriesPeopleRow
