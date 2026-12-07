import loadSharp from './loadSharp'
import transformUploadedImage from './transformUploadedImage'

// The longest edge a stored image keeps. The lightbox shows an image at full size, so this stays above a 4K
// screen's width. Encoding memory and time grow with pixels, so a bigger photo is shrunk to fit first
export const MAX_IMAGE_EDGE = 4096
const fitInside = {
  width: MAX_IMAGE_EDGE,
  height: MAX_IMAGE_EDGE,
  fit: 'inside',
  withoutEnlargement: true
} as const

export const compressImage = async (buffer: Buffer, ext: string) => {
  const extension = ext.replace(/^\./, '')
  if (extension === 'avif') return {buffer, extension}
  const sharp = await loadSharp()
  return transformUploadedImage(async () => {
    const animationFormats = ['gif', 'webp']
    if (animationFormats.includes(extension)) {
      const image = sharp(buffer, {animated: true})
      const {pages} = await image.metadata()
      if (pages && pages > 1) {
        if (extension === 'webp') return {buffer, extension}
        // animated AVIF isn't supported by sharp yet, so fallback to using webp
        const webpBuffer = await image.resize(fitInside).webp({quality: 80}).toBuffer()
        return {buffer: webpBuffer, extension: 'webp'}
      }
    }
    // AVIF is the goal format,
    const avifBuffer = await sharp(buffer).resize(fitInside).avif({quality: 70}).toBuffer()
    return {buffer: avifBuffer, extension: 'avif'}
  })
}
