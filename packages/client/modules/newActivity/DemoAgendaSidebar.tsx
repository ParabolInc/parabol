import {Add} from '../../ui/icons'
import DemoAgendaListItem from './DemoAgendaListItem'
import {DEMO_AGENDA_LIST, DEMO_AGENDA_TOPIC} from './demoAgendaSampleData'

const DemoAgendaSidebar = () => (
  <div className='flex h-full @min-[900px]:w-64 w-48 shrink-0 flex-col border-hairline border-r bg-surface-meeting-sidebar px-2 pt-2 shadow-[0px_2px_4px_-1px_rgba(0,0,0,.2),0px_4px_5px_0px_rgba(0,0,0,.14),0px_1px_10px_0px_rgba(0,0,0,.12)]'>
    {DEMO_AGENDA_LIST.map(({content, owner}) => (
      <DemoAgendaListItem
        key={content}
        content={content}
        owner={owner}
        isActive={content === DEMO_AGENDA_TOPIC.content}
      />
    ))}
    <div className='relative py-[17px] pr-2 @min-[900px]:pl-14 pl-9 text-accent text-sm leading-6'>
      <Add className='absolute top-[17px] @min-[900px]:left-4 left-1' />
      <span className='block truncate'>Add Agenda Topic…</span>
    </div>
  </div>
)

export default DemoAgendaSidebar
