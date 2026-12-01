import { pendingOwnNominations } from './own-nominations';

describe('pendingOwnNominations', () => {
  const game = (status: string, assignments: Array<{ userId: any; assignmentStatus: string }>) => ({
    status,
    refereeAssignments: assignments
  });

  it('keeps a pending nomination for the signed-in official', () => {
    const pending = game('Scheduled', [{ userId: { _id: 'me' }, assignmentStatus: 'Pending' }]);
    const accepted = game('Scheduled', [{ userId: { _id: 'me' }, assignmentStatus: 'Accepted' }]);
    const someoneElse = game('Scheduled', [{ userId: { _id: 'other' }, assignmentStatus: 'Pending' }]);

    expect(pendingOwnNominations([pending, accepted, someoneElse], 'me')).toEqual([pending]);
  });

  it('matches a user id stored as a string', () => {
    const pending = game('Scheduled', [{ userId: 'me', assignmentStatus: 'Pending' }]);
    expect(pendingOwnNominations([pending], 'me')).toEqual([pending]);
  });

  it('drops a cancelled game so it cannot be accepted', () => {
    const cancelled = game('Cancelled', [{ userId: { _id: 'me' }, assignmentStatus: 'Pending' }]);
    expect(pendingOwnNominations([cancelled], 'me')).toEqual([]);
  });

  it('returns nothing when the user id is missing', () => {
    const pending = game('Scheduled', [{ userId: { _id: 'me' }, assignmentStatus: 'Pending' }]);
    expect(pendingOwnNominations([pending], '')).toEqual([]);
  });
});
