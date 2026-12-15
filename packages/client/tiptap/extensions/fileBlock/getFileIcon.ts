import {
  AudioFile as AudioFileIcon,
  Code as CodeIcon,
  Description as DescriptionIcon,
  FilePresent as FilePresentIcon,
  Image as ImageIcon,
  Inventory as InventoryIcon,
  PictureAsPdf as PictureAsPdfIcon,
  Slideshow as SlideshowIcon,
  TableChart as TableChartIcon,
  TextSnippet as TextSnippetIcon,
  VideoFile as VideoFileIcon
} from '~/ui/icons'

export const getFileIcon = (fileType: string) => {
  if (fileType.includes('image')) return ImageIcon
  if (fileType.includes('video')) return VideoFileIcon
  if (fileType.includes('audio')) return AudioFileIcon
  if (fileType.includes('pdf')) return PictureAsPdfIcon
  if (fileType.includes('spreadsheet') || fileType.includes('csv') || fileType.includes('excel'))
    return TableChartIcon
  if (fileType.includes('presentation') || fileType.includes('powerpoint')) return SlideshowIcon
  if (fileType.includes('word') || fileType.includes('officedocument.wordprocessingml'))
    return DescriptionIcon
  if (fileType.includes('zip') || fileType.includes('archive') || fileType.includes('compressed'))
    return InventoryIcon
  if (fileType.includes('text/plain')) return TextSnippetIcon
  if (
    fileType.includes('javascript') ||
    fileType.includes('typescript') ||
    fileType.includes('json') ||
    fileType.includes('html') ||
    fileType.includes('css')
  )
    return CodeIcon
  return FilePresentIcon
}
