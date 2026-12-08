import getPastMeetingPaneState from '../getPastMeetingPaneState'

const openMeeting = {isTeamArchived: false, locked: false, canUpgrade: true}

test.each([
  {
    state: 'open',
    input: openMeeting,
    shown: {
      note: null,
      showsActions: true,
      showsLockedCard: false,
      showsRecap: true,
      showsSummary: true
    }
  },
  {
    state: 'locked, can upgrade',
    input: {isTeamArchived: false, locked: true, canUpgrade: true},
    shown: {
      note: null,
      showsActions: false,
      showsLockedCard: true,
      showsRecap: false,
      showsSummary: false
    }
  },
  {
    state: 'locked, can’t upgrade',
    input: {isTeamArchived: false, locked: true, canUpgrade: false},
    shown: {
      note: null,
      showsActions: false,
      showsLockedCard: false,
      showsRecap: true,
      showsSummary: false
    }
  },
  {
    state: 'team archived',
    input: {isTeamArchived: true, locked: false, canUpgrade: true},
    shown: {
      note: 'teamArchived',
      showsActions: false,
      showsLockedCard: false,
      showsRecap: true,
      showsSummary: false
    }
  },
  {
    state: 'team archived and locked with upgrade',
    input: {isTeamArchived: true, locked: true, canUpgrade: true},
    shown: {
      note: 'teamArchived',
      showsActions: false,
      showsLockedCard: false,
      showsRecap: true,
      showsSummary: false
    }
  }
])('$state shows its parts', ({input, shown}) => {
  expect(getPastMeetingPaneState({...input, isActive: true})).toEqual({
    ...shown,
    showsResolvedLine: false
  })
})

test.each([
  {
    state: 'open',
    input: openMeeting,
    shown: {note: null, showsLockedCard: false, showsRecap: true, showsSummary: true}
  },
  {
    state: 'locked, can upgrade',
    input: {isTeamArchived: false, locked: true, canUpgrade: true},
    shown: {note: null, showsLockedCard: true, showsRecap: false, showsSummary: false}
  },
  {
    state: 'locked, can’t upgrade',
    input: {isTeamArchived: false, locked: true, canUpgrade: false},
    shown: {note: null, showsLockedCard: false, showsRecap: true, showsSummary: false}
  },
  {
    state: 'team archived',
    input: {isTeamArchived: true, locked: false, canUpgrade: true},
    shown: {note: 'teamArchived', showsLockedCard: false, showsRecap: true, showsSummary: false}
  },
  {
    state: 'team archived and locked with upgrade',
    input: {isTeamArchived: true, locked: true, canUpgrade: true},
    shown: {note: 'teamArchived', showsLockedCard: false, showsRecap: true, showsSummary: false}
  }
])('$state once archived adds the resolved line and drops the actions', ({input, shown}) => {
  expect(getPastMeetingPaneState({...input, isActive: false})).toEqual({
    ...shown,
    showsActions: false,
    showsResolvedLine: true
  })
})
