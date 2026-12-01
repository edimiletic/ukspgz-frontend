interface AssignmentUser {
  _id?: string;
  id?: string;
}

export interface OwnNominationGame {
  status?: string | null;
  refereeAssignments?: Array<{
    userId?: AssignmentUser | string | null;
    assignmentStatus?: string | null;
  }> | null;
}

export function pendingOwnNominations<T extends OwnNominationGame>(games: T[] | null | undefined, userId: string): T[] {
  if (!userId) {
    return [];
  }

  return (games || []).filter((game) => {
    if (game.status === 'Cancelled') {
      return false;
    }
    return (game.refereeAssignments || []).some((assignment) =>
      assignment.assignmentStatus === 'Pending' && assignmentUserId(assignment.userId) === userId
    );
  });
}

function assignmentUserId(userId: AssignmentUser | string | null | undefined): string {
  if (!userId) {
    return '';
  }
  if (typeof userId === 'string') {
    return userId;
  }
  return String(userId._id || userId.id || '');
}
