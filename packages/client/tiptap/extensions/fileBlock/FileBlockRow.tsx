import type {NodeViewProps} from '@tiptap/react'
import {type ReactNode, useEffect, useRef, useState} from 'react'
import {cn} from '../../../ui/cn'
import {FileBlockMenu} from './FileBlockMenu'
import {formatFileSize} from './formatFileSize'
import {getFileIcon} from './getFileIcon'

interface Props {
  name: string
  size: number
  fileType: string
  isCompact: boolean
  isEditable: boolean
  updateAttributes: NodeViewProps['updateAttributes']
  className?: string
  actions?: ReactNode
}

export const FileBlockRow = (props: Props) => {
  const {name, size, fileType, isCompact, isEditable, updateAttributes, className, actions} = props
  const Icon = getFileIcon(fileType)
  const [isEditing, setIsEditing] = useState(false)
  const [fileName, setFileName] = useState(name)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleRename = () => {
    if (fileName.trim()) {
      updateAttributes({name: fileName})
    } else {
      setFileName(name)
    }
    setIsEditing(false)
  }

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
            onBlur={handleRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleRename()
                e.stopPropagation()
              }
              if (e.key === 'Escape') {
                setFileName(name)
                setIsEditing(false)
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
              onRename={() => {
                setIsEditing(true)
                setFileName(name)
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}
