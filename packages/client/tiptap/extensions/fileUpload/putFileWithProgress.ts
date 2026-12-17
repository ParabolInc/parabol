import {UploadCanceledError} from './UploadCanceledError'

interface FilePut {
  url: string
  headers: Record<string, string>
  file: File
  signal?: AbortSignal
  onProgress?: (loaded: number, total: number) => void
}

export const putFileWithProgress = ({url, headers, file, signal, onProgress}: FilePut) =>
  new Promise<{ok: boolean; status: number}>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new UploadCanceledError())
      return
    }
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    const settle = () => signal?.removeEventListener('abort', abort)
    xhr.open('PUT', url)
    Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value))
    xhr.upload.onprogress = (event) => {
      onProgress?.(event.loaded, event.lengthComputable ? event.total : file.size)
    }
    xhr.onload = () => {
      settle()
      resolve({ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status})
    }
    xhr.onerror = () => {
      settle()
      reject(new TypeError('Failed to send the file'))
    }
    xhr.onabort = () => {
      settle()
      reject(new UploadCanceledError())
    }
    signal?.addEventListener('abort', abort, {once: true})
    xhr.send(file)
  })
