import {KeyboardArrowDown} from '../../ui/icons'

interface Props {
  myVotes: number
  teamVotes: number
}

// the votes left, under the Vote phase's top bar, with the facilitator's settings
const DemoVoteMeta = ({myVotes, teamVotes}: Props) => (
  <div className='flex shrink-0 items-center justify-center gap-8 border-hairline-strong border-b py-2 font-semibold text-fg-secondary text-xs'>
    <span className='flex items-center gap-3'>
      My Votes
      <span className='w-[2ch] font-mono text-accent text-base'>{myVotes}</span>
    </span>
    <span className='flex items-center gap-3'>
      Team Votes
      <span className='w-[2ch] font-mono text-accent text-base'>{teamVotes}</span>
    </span>
    <span className='flex items-center text-fg-primary'>
      Vote Settings
      <KeyboardArrowDown className='text-lg' />
    </span>
  </div>
)

export default DemoVoteMeta
