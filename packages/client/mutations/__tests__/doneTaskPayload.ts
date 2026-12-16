const doneTaskPayload = {
  updateTask: {
    task: {
      id: 'task1',
      content: '{"type":"doc","content":[]}',
      plaintextContent: 'Ship the pane',
      title: 'Ship the pane',
      createdAt: '2026-12-04T09:00:00.000Z',
      createdBy: 'user1',
      createdByUser: {id: 'user1', preferredName: 'Jo'},
      dueDate: null,
      integration: null,
      meetingId: null,
      sortOrder: 1,
      status: 'done',
      tags: [],
      discussionId: null,
      threadSortOrder: null,
      threadParentId: null,
      updatedAt: '2026-12-05T10:00:00.000Z',
      userId: 'user1',
      teamId: 'team1',
      team: {id: 'team1', name: 'Gamma'},
      user: {id: 'user1', preferredName: 'Jo', picture: 'https://parabol.test/jo.png'},
      editors: []
    },
    addedNotification: null,
    privatizedTaskId: null
  }
}

export default doneTaskPayload
