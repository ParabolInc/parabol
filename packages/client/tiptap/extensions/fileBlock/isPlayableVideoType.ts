export const isPlayableVideoType = (fileType: string) =>
  fileType.startsWith('video/') && document.createElement('video').canPlayType(fileType) !== ''
