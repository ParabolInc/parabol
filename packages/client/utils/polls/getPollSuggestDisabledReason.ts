const getPollSuggestDisabledReason = (useAI: boolean) =>
  !window.__ACTION__.hasOpenAI
    ? "AI isn't set up on this Parabol server."
    : !useAI
      ? 'AI features are turned off for your organization.'
      : null

export default getPollSuggestDisabledReason
