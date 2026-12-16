import {Description, FileOpen, Storage} from '../ui/icons'
import type {IconComponent} from '../ui/icons/IconComponent'
import {getPageEmoji} from './getPageEmoji'

interface PageIconFlags {
  isDatabase: boolean
  isCanonical: boolean
}

const getPageIcon = (
  title: string | null | undefined,
  {isDatabase, isCanonical}: PageIconFlags
): {emoji: string | null; Icon: IconComponent | null} => {
  const emoji = getPageEmoji(title ?? '')
  if (emoji) return {emoji, Icon: null}
  if (!isCanonical) return {emoji: null, Icon: FileOpen}
  return {emoji: null, Icon: isDatabase ? Storage : Description}
}

export default getPageIcon
