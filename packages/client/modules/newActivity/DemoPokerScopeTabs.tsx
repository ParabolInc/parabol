import GitHubSVG from '../../components/GitHubSVG'
import JiraSVG from '../../components/JiraSVG'
import LinearSVG from '../../components/LinearSVG'
import ParabolLogoSVG from '../../components/ParabolLogoSVG'
import {Providers} from '../../types/constEnums'
import {cn} from '../../ui/cn'

const SCOPE_TABS = [
  {title: 'Parabol', icon: <ParabolLogoSVG />},
  {title: Providers.JIRA_CLOUD_NAME, icon: <JiraSVG />},
  {title: Providers.GITHUB_NAME, icon: <GitHubSVG className='dark:[&_path]:fill-white' />},
  {title: Providers.LINEAR_NAME, icon: <LinearSVG className='dark:[&_path]:fill-white' />}
]
const ACTIVE_TAB_TITLE: string = Providers.JIRA_CLOUD_NAME

const DemoPokerScopeTabs = () => (
  <div className='flex shrink-0 border-hairline border-b'>
    {SCOPE_TABS.map(({title, icon}) => (
      <span
        key={title}
        className='relative flex items-center justify-center px-4 py-3 font-semibold text-fg-secondary text-sm leading-5'
      >
        <span className='flex min-w-20 items-center justify-center whitespace-nowrap'>
          <span className='mx-1 size-6 flex-none'>{icon}</span>
          {title}
        </span>
        <span
          className={cn(
            'absolute inset-x-0 bottom-0 h-0.5 bg-accent-active',
            title !== ACTIVE_TAB_TITLE && 'invisible'
          )}
        />
      </span>
    ))}
  </div>
)

export default DemoPokerScopeTabs
