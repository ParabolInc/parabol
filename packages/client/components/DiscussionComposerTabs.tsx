import type {KeyboardEvent} from 'react'
import Check from '../ui/icons/Check'
import PollOutlined from '../ui/icons/PollOutlined'
import underlineTabClassName from './underlineTabClassName'

export type DiscussionComposerTab = 'comment' | 'task' | 'poll'

interface Props {
  activeTab: DiscussionComposerTab
  isTaskDisabled: boolean
  isPollDisabled: boolean
  isPollShown: boolean
  onChange: (tab: DiscussionComposerTab) => void
}

const DiscussionComposerTabs = (props: Props) => {
  const {activeTab, isTaskDisabled, isPollDisabled, isPollShown, onChange} = props
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const enabledTabs: DiscussionComposerTab[] = ['comment']
    if (!isTaskDisabled) enabledTabs.push('task')
    if (isPollShown && !isPollDisabled) enabledTabs.push('poll')
    const focusedTab = (e.target as HTMLElement).dataset.tab
    const focusedIndex = enabledTabs.findIndex((tab) => tab === focusedTab)
    const step = e.key === 'ArrowRight' ? 1 : -1
    const nextTab = enabledTabs[(focusedIndex + step + enabledTabs.length) % enabledTabs.length]
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${nextTab}"]`)?.focus()
  }
  return (
    <div
      role='tablist'
      aria-label='Add to this discussion'
      onKeyDown={onKeyDown}
      className='flex border-hairline border-b'
    >
      <button
        type='button'
        role='tab'
        data-tab='comment'
        aria-selected={activeTab === 'comment'}
        tabIndex={activeTab === 'comment' ? 0 : -1}
        onClick={() => onChange('comment')}
        className={underlineTabClassName}
      >
        Comment
      </button>
      <button
        type='button'
        role='tab'
        data-tab='task'
        aria-selected={activeTab === 'task'}
        tabIndex={activeTab === 'task' ? 0 : -1}
        disabled={isTaskDisabled}
        onClick={() => onChange('task')}
        className={underlineTabClassName}
      >
        <Check className='h-4 w-4' />
        Task
      </button>
      {isPollShown && (
        <button
          type='button'
          role='tab'
          data-tab='poll'
          aria-selected={activeTab === 'poll'}
          tabIndex={activeTab === 'poll' ? 0 : -1}
          disabled={isPollDisabled}
          onClick={() => onChange('poll')}
          className={underlineTabClassName}
        >
          <PollOutlined className='h-4 w-4' />
          Poll
        </button>
      )}
    </div>
  )
}

export default DiscussionComposerTabs
