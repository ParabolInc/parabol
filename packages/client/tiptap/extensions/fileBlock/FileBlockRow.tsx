import {type ReactNode, useEffect, useRef} from 'react'
import {cn} from '../../../ui/cn'
import {FileBlockMenu} from './FileBlockMenu'
import {formatFileSize} from './formatFileSize'
import {getFileIcon} from './getFileIcon'
import type {FileRename} from './useFileRename'

interface Props {
  name: string
  size: number
  fileType: string
  isCompact: boolean
  isEditable: boolean
  rename: FileRename
  className?: string
  actions?: ReactNode
  onShowAsFile?: () => void
  onShowAsVideo?: () => void
}

export const FileBlockRow = (props: Props) => {
  const {
    name,
    size,
    fileType,
    isCompact,
    isEditable,
    rename,
    className,
    actions,
    onShowAsFile,
    onShowAsVideo
  } = props
  const {isEditing, fileName, setFileName, startRename, finishRename, cancelRename} = rename
  const Icon = getFileIcon(fileType)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const input = inputRef.current
    if (!isEditing || !input) return
    input.focus()
    if (input.value === name) input.select()
  }, [isEditing])

  return (
    <div
      className={cn('flex items-center text-sm', className)}
      onClick={isEditing ? (e) => e.stopPropagation() : undefined}
    >
      <Icon className='mr-2 size-5' />
      <div className={cn('flex flex-1 items-center', isCompact && 'min-w-0')}>
        {isEditing ? (
          <input
            ref={inputRef}
            type='text'
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            onBlur={finishRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                finishRename()
                e.stopPropagation()
              }
              if (e.key === 'Escape') {
                cancelRename()
                e.stopPropagation()
              }
            }}
            className='mr-2 flex-1 rounded-sm border border-hairline-field bg-surface-input px-1 py-0.5 text-sm outline-hidden focus:border-accent'
          />
        ) : (
          <>
            <span
              className={cn('mr-2', isCompact && 'truncate')}
              title={isCompact ? name : undefined}
            >
              {name}
            </span>
            <span className={cn('text-fg-secondary italic', isCompact && 'shrink-0')}>
              {formatFileSize(size, 2)}
            </span>
          </>
        )}
      </div>
      {!isEditing && (actions || isEditable) && (
        <div className='flex items-center' onClick={(e) => e.stopPropagation()}>
          {actions}
          {isEditable && (
            <FileBlockMenu
              onRename={startRename}
              onShowAsFile={onShowAsFile}
              onShowAsVideo={onShowAsVideo}
            />
          )}
        </div>
      )}
    </div>
  )
}
