import convertADFToTipTap, {type AdfNode} from 'parabol-client/shared/tiptap/convertADFToTipTap'
import logError from '../../utils/logError'

// an unquoted type gets a fingerprint of its own, so each new node type files its own issue
const logUnsupportedNodeType = (type: string) => {
  logError(new Error(`[convertADFToTipTap] Unsupported ADF node type: ${type}`), {
    tags: {service: 'jira'}
  })
}

const convertJiraADFToTipTap = (adf: AdfNode, title?: string) =>
  convertADFToTipTap(adf, title, logUnsupportedNodeType)

export default convertJiraADFToTipTap
