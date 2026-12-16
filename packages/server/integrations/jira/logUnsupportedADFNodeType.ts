import logError from '../../utils/logError'

// an unquoted type gets a fingerprint of its own, so each new node type files its own issue
const logUnsupportedADFNodeType = (type: string) => {
  logError(new Error(`[convertADFToTipTap] Unsupported ADF node type: ${type}`), {
    tags: {service: 'jira'}
  })
}

export default logUnsupportedADFNodeType
