import DemoMeetingCard from '../../components/DemoMeetingCard'
import MeetingsDashEmpty from '../../components/MeetingsDashEmpty'
import TutorialMeetingCard from '../../components/TutorialMeetingCard'
import {EmptyMeetingViewMessage} from '../../types/constEnums'

interface Props {
  name: string
  isTeamFilterSelected: boolean
}

const ActivitiesEmpty = (props: Props) => {
  const {name, isTeamFilterSelected} = props
  return (
    <div className='flex flex-col px-2 py-4'>
      <div className='px-1'>
        <MeetingsDashEmpty
          name={name}
          message={EmptyMeetingViewMessage.NO_ACTIVE_MEETINGS_ON_THE_TEAM}
          isTeamFilterSelected={isTeamFilterSelected}
        />
      </div>
      {!isTeamFilterSelected ? (
        <div className='relative flex flex-wrap'>
          <DemoMeetingCard type='teamHealth' />
          <DemoMeetingCard type='retrospective' />
          <TutorialMeetingCard type='retro' />
          <TutorialMeetingCard type='standup' />
          <TutorialMeetingCard type='poker' />
        </div>
      ) : null}
    </div>
  )
}

export default ActivitiesEmpty
