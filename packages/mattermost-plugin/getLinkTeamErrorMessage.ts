import PluginRequestError from './PluginRequestError'

const getLinkTeamErrorMessage = (error: unknown) =>
  error instanceof PluginRequestError && error.code === 'no_post_permission'
    ? 'You can’t post in this channel, so you can’t link a team to it.'
    : error instanceof PluginRequestError && error.code === 'not_connected'
      ? 'Connect to Parabol from the Parabol panel, then try again.'
      : 'Failed to link team'

export default getLinkTeamErrorMessage
