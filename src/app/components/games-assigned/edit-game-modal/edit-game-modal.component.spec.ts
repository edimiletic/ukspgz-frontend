import { of, throwError } from 'rxjs';
import { EditGameModalComponent } from './edit-game-modal.component';
import { BasketballGame } from '../../../model/basketballGame.model';
import { User } from '../../../model/user.model';

describe('EditGameModalComponent save order', () => {
  const admin: User = {
    _id: 'admin-1',
    username: 'admin',
    name: 'Admin',
    surname: 'User',
    email: 'admin@example.com',
    birthdate: '1980-01-01',
    personalCode: 'A1',
    address: 'Zagreb',
    role: 'Admin',
    roles: [{ name: 'Admin', competitions: [] }]
  };

  const referee = (id: string, name: string): User => ({
    _id: id,
    username: id,
    name,
    surname: 'Test',
    email: `${id}@example.com`,
    birthdate: '1990-01-01',
    personalCode: id,
    address: 'Zagreb',
    role: 'Sudac',
    roles: [{ name: 'Sudac', competitions: [] }]
  });

  const assistant = (id: string, name: string): User => ({
    ...referee(id, name),
    role: 'Pomoćni Sudac',
    roles: [{ name: 'Pomoćni Sudac', competitions: [] }]
  });

  function assignment(id: string, user: User, role: 'Sudac' | 'Pomoćni Sudac', position: number) {
    return {
      _id: id,
      userId: { _id: user._id, name: user.name, surname: user.surname, role: user.role },
      role,
      position,
      assignmentStatus: 'Accepted' as const,
      assignedAt: '2026-12-01T00:00:00.000Z'
    };
  }

  it('sprema novi termin prije nominacija kad se mijenjaju i datum i sastav', async () => {
    const currentSudacA = referee('s1', 'Ana');
    const currentSudacB = referee('s2', 'Boris');
    const replacement = referee('s3', 'Cvita');
    const assistantA = assistant('p1', 'Dora');
    const assistantB = assistant('p2', 'Emil');

    const game: BasketballGame = {
      _id: 'game-1',
      homeTeam: 'Domaci',
      awayTeam: 'Gosti',
      date: '2026-12-20',
      time: '18:00',
      venue: 'Dvorana',
      competition: 'PRVA MUŠKA LIGA',
      status: 'Scheduled',
      refereeAssignments: [
        assignment('a1', currentSudacA, 'Sudac', 1),
        assignment('a2', currentSudacB, 'Sudac', 2),
        assignment('a3', assistantA, 'Pomoćni Sudac', 1),
        assignment('a4', assistantB, 'Pomoćni Sudac', 2)
      ]
    };

    const callOrder: string[] = [];
    const basketballGameService = {
      updateGame: jasmine.createSpy('updateGame').and.callFake(() => {
        callOrder.push('updateGame');
        return of({ ...game, date: '2026-12-21' });
      }),
      removeRefereeAssignment: jasmine.createSpy('removeRefereeAssignment').and.callFake(() => {
        callOrder.push('removeRefereeAssignment');
        return of(game);
      }),
      assignReferee: jasmine.createSpy('assignReferee').and.callFake(() => {
        callOrder.push('assignReferee');
        return of(game);
      }),
      updateRefereeAssignment: jasmine.createSpy('updateRefereeAssignment').and.returnValue(of(game)),
      notifyColleagueReplacement: jasmine.createSpy('notifyColleagueReplacement').and.returnValue(of({ notified: 1 })),
      getGamesOnDate: jasmine.createSpy('getGamesOnDate').and.returnValue(of([])),
      createGame: jasmine.createSpy('createGame')
    };

    const component = new EditGameModalComponent(
      basketballGameService as any,
      { getReferees: () => of([]) } as any,
      { getAllAbsences: () => of([]) } as any,
      { currentUserValue: admin } as any,
      { getTeams: () => of([]), getVenues: () => of([]) } as any
    );

    component.game = game;
    component.gameForm = {
      homeTeam: game.homeTeam,
      awayTeam: game.awayTeam,
      date: '2026-12-21',
      time: '19:00',
      venue: game.venue,
      competition: game.competition,
      notes: '',
      status: 'Scheduled'
    };
    component.availableReferees = {
      sudci: [currentSudacA, currentSudacB, replacement],
      delegati: [],
      pomocniSudci: [assistantA, assistantB],
      kontrolori: []
    };
    component.selectedReferees = {
      sudci: [
        { _id: 'a1', userId: currentSudacA._id, position: 1 },
        { _id: 'a2', userId: replacement._id, position: 2 }
      ],
      delegat: '',
      kontrolor: '',
      pomocniSudci: [
        { _id: 'a3', userId: assistantA._id, position: 1 },
        { _id: 'a4', userId: assistantB._id, position: 2 }
      ]
    };

    spyOn(component.gameUpdated, 'emit');
    spyOn(component.close, 'emit');

    await component.updateGame();

    expect(basketballGameService.updateGame).toHaveBeenCalled();
    expect(basketballGameService.assignReferee).toHaveBeenCalled();
    expect(callOrder[0]).toBe('updateGame');
    expect(callOrder.indexOf('updateGame')).toBeLessThan(callOrder.indexOf('removeRefereeAssignment'));
    expect(callOrder.indexOf('updateGame')).toBeLessThan(callOrder.indexOf('assignReferee'));
    expect(component.gameUpdated.emit).toHaveBeenCalled();
  });

  it('ne dira nominacije ako spremanje termina padne', async () => {
    const currentSudacA = referee('s1', 'Ana');
    const currentSudacB = referee('s2', 'Boris');
    const assistantA = assistant('p1', 'Dora');
    const assistantB = assistant('p2', 'Emil');

    const game: BasketballGame = {
      _id: 'game-1',
      homeTeam: 'Domaci',
      awayTeam: 'Gosti',
      date: '2026-12-20',
      time: '18:00',
      venue: 'Dvorana',
      competition: 'PRVA MUŠKA LIGA',
      status: 'Scheduled',
      refereeAssignments: [
        assignment('a1', currentSudacA, 'Sudac', 1),
        assignment('a2', currentSudacB, 'Sudac', 2),
        assignment('a3', assistantA, 'Pomoćni Sudac', 1),
        assignment('a4', assistantB, 'Pomoćni Sudac', 2)
      ]
    };

    const basketballGameService = {
      updateGame: jasmine.createSpy('updateGame').and.returnValue(throwError(() => new Error('save failed'))),
      removeRefereeAssignment: jasmine.createSpy('removeRefereeAssignment').and.returnValue(of(game)),
      assignReferee: jasmine.createSpy('assignReferee').and.returnValue(of(game)),
      updateRefereeAssignment: jasmine.createSpy('updateRefereeAssignment').and.returnValue(of(game)),
      notifyColleagueReplacement: jasmine.createSpy('notifyColleagueReplacement').and.returnValue(of({ notified: 0 })),
      getGamesOnDate: jasmine.createSpy('getGamesOnDate').and.returnValue(of([])),
      createGame: jasmine.createSpy('createGame')
    };

    const component = new EditGameModalComponent(
      basketballGameService as any,
      { getReferees: () => of([]) } as any,
      { getAllAbsences: () => of([]) } as any,
      { currentUserValue: admin } as any,
      { getTeams: () => of([]), getVenues: () => of([]) } as any
    );

    component.game = game;
    component.gameForm = {
      homeTeam: game.homeTeam,
      awayTeam: game.awayTeam,
      date: '2026-12-21',
      time: game.time,
      venue: game.venue,
      competition: game.competition,
      notes: '',
      status: 'Scheduled'
    };
    component.selectedReferees = {
      sudci: [
        { _id: 'a1', userId: currentSudacA._id, position: 1 },
        { _id: 'a2', userId: currentSudacB._id, position: 2 }
      ],
      delegat: '',
      kontrolor: '',
      pomocniSudci: [
        { _id: 'a3', userId: assistantA._id, position: 1 },
        { _id: 'a4', userId: assistantB._id, position: 2 }
      ]
    };

    await component.updateGame();

    expect(basketballGameService.updateGame).toHaveBeenCalled();
    expect(basketballGameService.removeRefereeAssignment).not.toHaveBeenCalled();
    expect(basketballGameService.assignReferee).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('Greška');
  });
});
