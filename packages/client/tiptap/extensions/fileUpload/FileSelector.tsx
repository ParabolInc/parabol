import type {Editor} from '@tiptap/core'
import {type KeyboardEvent, useState} from 'react'
import {flushSync} from 'react-dom'
import Tab from '../../../components/Tab/Tab'
import Tabs from '../../../components/Tabs/Tabs'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import {FileSelectorEmbedTab} from './FileSelectorEmbedTab'
import {FileSelectorUploadTab} from './FileSelectorUploadTab'
import ImageSelectorSearchTabRoot from './ImageSelectorSearchTabRoot'

interface Props {
  editor: Editor
  targetType: FileUploadTargetType
}

const tabs = [
  {
    id: 'upload',
    label: 'Upload',
    Component: FileSelectorUploadTab,
    isVisible: true,
    targetType: undefined
  },
  {
    id: 'embedLink',
    label: 'Embed link',
    Component: FileSelectorEmbedTab,
    isVisible: true,
    targetType: undefined
  },
  {
    id: 'addGif',
    label: 'Add Gif',
    Component: ImageSelectorSearchTabRoot,
    isVisible: !!window.__ACTION__?.GIF_PROVIDER,
    targetType: 'image'
  }
] as const

const TAB_STEPS: Record<string, number> = {ArrowLeft: -1, ArrowRight: 1}

export const FileSelector = (props: Props) => {
  const {editor, targetType} = props
  const [activeIdx, setActiveIdx] = useState(0)
  const {Component} = tabs[activeIdx]!
  const visibleTabs = tabs.filter(
    (tab) => tab.isVisible && (tab.targetType === undefined || tab.targetType === targetType)
  )
  const onTabListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = TAB_STEPS[e.key]
    if (!step) return
    e.preventDefault()
    const nextIdx = (activeIdx + step + visibleTabs.length) % visibleTabs.length
    flushSync(() => setActiveIdx(nextIdx))
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIdx]?.focus()
  }
  return (
    <div className='flex h-full min-w-44 flex-col overflow-hidden rounded-md border border-hairline bg-surface-card p-2'>
      <div role='tablist' onKeyDown={onTabListKeyDown}>
        <Tabs activeIdx={activeIdx} className='max-w-sm'>
          {visibleTabs.map((tab, idx) => (
            <Tab
              key={tab.label}
              role='tab'
              onClick={() => {
                setActiveIdx(idx)
              }}
              className='whitespace-nowrap px-2 py-0'
              label={
                <div className='flex items-center justify-center font-normal text-sm'>
                  {tab.label}
                </div>
              }
            />
          ))}
        </Tabs>
      </div>
      <Component editor={editor} targetType={targetType} />
    </div>
  )
}
