export const downloadFile = async (src: string, name: string) => {
  const res = await fetch(src)
  const blob = await res.blob()
  const blobUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = name
  link.click()
  window.URL.revokeObjectURL(blobUrl)
}
