export class UploadCanceledError extends Error {
  constructor() {
    super('The upload was canceled')
    this.name = 'UploadCanceledError'
  }
}
