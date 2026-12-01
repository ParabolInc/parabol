import {AnimatePresence} from 'motion/react'
import {RRule} from 'rrule'
import MeetingCard from '../../components/MeetingCard'
import MeetingSeriesGroupCard from '../../components/MeetingSeriesGroupCard'
import ScheduledSeriesCard from '../../components/ScheduledSeriesCard'
import {toHumanReadable} from '../../utils/humanReadableRecurrenceRule'
import type {NowCard} from './getNowCards'

interface Props {
  nowCards: readonly NowCard[]
}

const NowCardList = (props: Props) => {
  const {nowCards} = props
  return (
    <div className='relative flex flex-wrap px-2'>
      <AnimatePresence initial={false}>
        {nowCards.map((card) => {
          switch (card.kind) {
            case 'meeting':
              return <MeetingCard key={card.key} meeting={card.meeting} showViewerTurn />
            case 'scheduledSeries':
              return <ScheduledSeriesCard key={card.key} series={card.series} />
            case 'seriesGroup':
              return (
                <MeetingSeriesGroupCard
                  key={card.key}
                  seriesRefs={card.group.series}
                  recurrenceLabel={toHumanReadable(RRule.fromString(card.group.recurrenceRule), {
                    isPartOfSentence: true
                  })}
                />
              )
          }
        })}
      </AnimatePresence>
    </div>
  )
}

export default NowCardList
