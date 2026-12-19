import {AnimatePresence, motion} from 'motion/react'
import MiniPokerCard from '../../components/MiniPokerCard'
import PokerVotingRowBase from '../../components/PokerVotingRowBase'
import TipBanner from '../../components/TipBanner'
import {cn} from '../../ui/cn'
import {Check} from '../../ui/icons'
import DemoPokerAvatarRow from './DemoPokerAvatarRow'
import DemoPokerRevealButton from './DemoPokerRevealButton'
import DemoPressPointer, {type DemoPressInteraction} from './DemoPressPointer'
import type {DemoPerson} from './demoSampleData'

interface Props {
  voters: readonly DemoPerson[]
  memberCount: number
  revealInteraction: DemoPressInteraction
}

const DemoPokerVoting = ({voters, memberCount, revealInteraction}: Props) => {
  const hasVotes = voters.length > 0
  return (
    <>
      <PokerVotingRowBase>
        <div className='mr-4'>
          <MiniPokerCard>
            <Check className='text-jade-400' />
          </MiniPokerCard>
        </div>
        <DemoPokerAvatarRow people={voters} />
      </PokerVotingRowBase>
      <div className='relative min-h-[72px] px-4 py-2'>
        <AnimatePresence initial={false}>
          {hasVotes && (
            <motion.div initial={{opacity: 0}} animate={{opacity: 1}} className='w-max'>
              <DemoPokerRevealButton
                votePercent={voters.length / memberCount}
                interaction={revealInteraction}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {/* the facilitator's own pointer comes up from their card in the deck onto Reveal Votes */}
        <DemoPressPointer
          interaction={revealInteraction}
          from={{x: 290, y: 170}}
          className='top-[34px] left-[118px]'
        />
      </div>
      <div
        className={cn(
          'mx-auto px-4 py-2 transition-opacity duration-200 ease-[cubic-bezier(0,0,.2,1)]',
          hasVotes ? 'opacity-0' : 'opacity-100'
        )}
      >
        <TipBanner className='m-auto'>
          Votes are automatically revealed once everyone has voted.
        </TipBanner>
      </div>
    </>
  )
}

export default DemoPokerVoting
