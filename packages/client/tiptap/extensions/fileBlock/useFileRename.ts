import type {NodeViewProps} from '@tiptap/react'
import {useState} from 'react'

export const useFileRename = (
  name: string,
  updateAttributes: NodeViewProps['updateAttributes']
) => {
  const [isEditing, setIsEditing] = useState(false)
  const [fileName, setFileName] = useState(name)

  const startRename = () => {
    setFileName(name)
    setIsEditing(true)
  }

  const finishRename = () => {
    if (fileName.trim()) {
      updateAttributes({name: fileName})
    } else {
      setFileName(name)
    }
    setIsEditing(false)
  }

  const cancelRename = () => {
    setFileName(name)
    setIsEditing(false)
  }

  return {isEditing, fileName, setFileName, startRename, finishRename, cancelRename}
}

export type FileRename = ReturnType<typeof useFileRename>
