import { SimpleChange } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { EditGameModalComponent } from './edit-game-modal.component';
import { BasketballGameService } from '../../../services/basketballGame.service';
import { UserService } from '../../../services/user.service';
import { AbsenceService } from '../../../services/absence.service';
import { AuthService } from '../../../services/login.service';
import { CatalogService } from '../../../services/catalog.service';
import { BasketballGame } from '../../../model/basketballGame.model';
import { User, UserRole } from '../../../model/user.model';

function official(id: string, role: UserRole): User {
  return {
    _id: id,
    username: id,
    name: id,
    surname: 'Test',
    email: `${id}@test.hr`,
    birthdate: '1990-01-01',
    personalCode: id,
    address: '',
    role,
    roles: [{ name: role, competitions: [] }]
  };
}

function assignment(id: string, userId: string, role: 'Sudac' | 'Delegat' | 'Kontrolor', position: number) {
  return {
    _id: id,
    userId: { _id: userId, name: userId, surname: 'Test', role },
    role,
    position,
    assignmentStatus: 'Accepted' as const,
    assignedAt: '2026-12-01T00:00:00.000Z'
  };
}

describe('EditGameModalComponent', () => {
  let fixture: ComponentFixture<EditGameModalComponent>;
  let component: EditGameModalComponent;
  let referees$: Subject<User[]>;

  const game: BasketballGame = {
    _id: 'g1',
    homeTeam: 'Cibona',
    awayTeam: 'Zadar',
    date: '2026-12-20T00:00:00.000Z',
    time: '18:00',
    venue: 'Dvorana',
    competition: '3X3',
    status: 'Scheduled',
    refereeAssignments: [
      assignment('a1', 's1', 'Sudac', 1),
      assignment('a2', 's2', 'Sudac', 2),
      assignment('a3', 'd1', 'Delegat', 1),
      assignment('a4', 'k1', 'Kontrolor', 1)
    ]
  };

  beforeEach(async () => {
    referees$ = new Subject<User[]>();
    await TestBed.configureTestingModule({
      imports: [EditGameModalComponent],
      providers: [
        {
          provide: BasketballGameService,
          useValue: { getGamesOnDate: () => of([]) }
        },
        { provide: UserService, useValue: { getReferees: () => referees$ } },
        { provide: AbsenceService, useValue: { getAllAbsences: () => of([]) } },
        {
          provide: AuthService,
          useValue: {
            currentUserValue: {
              _id: 'admin',
              username: 'admin',
              name: 'Admin',
              surname: 'Test',
              email: 'admin@test.hr',
              birthdate: '1990-01-01',
              personalCode: 'admin',
              address: '',
              role: 'Admin',
              roles: [{ name: 'Admin', competitions: [] }]
            }
          }
        },
        {
          provide: CatalogService,
          useValue: {
            getTeams: () => of([]),
            getVenues: () => of([])
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EditGameModalComponent);
    component = fixture.componentInstance;
    component.isOpen = true;
    component.game = game;
    component.ngOnChanges({
      isOpen: new SimpleChange(false, true, true),
      game: new SimpleChange(null, game, true)
    });
    component.teams = [
      { _id: 't1', name: 'Cibona', competitions: ['3X3'] },
      { _id: 't2', name: 'Zadar', competitions: ['3X3'] }
    ];
  });

  it('ne briše postavu dok popis sudaca nije stigao', fakeAsync(() => {
    component.onCompetitionChange();

    expect(component.selectedReferees.sudci.map(sudac => sudac.userId)).toEqual(['s1', 's2']);
    expect(component.selectedReferees.delegat).toBe('d1');
    expect(component.selectedReferees.kontrolor).toBe('k1');

    referees$.next([
      official('s1', 'Sudac'),
      official('s2', 'Sudac'),
      official('k1', 'Kontrolor')
    ]);
    tick();

    expect(component.selectedReferees.sudci.map(sudac => sudac.userId)).toEqual(['s1', 's2']);
    expect(component.selectedReferees.kontrolor).toBe('k1');
    expect(component.selectedReferees.delegat).toBe('');
  }));

  it('nakon učitanog popisa miče suca koji više nije dostupan', fakeAsync(() => {
    referees$.next([
      official('s1', 'Sudac'),
      official('s2', 'Sudac'),
      official('d1', 'Delegat'),
      official('k1', 'Kontrolor')
    ]);
    tick();

    component.selectedReferees.delegat = 'nema-ga';
    component.onCompetitionChange();

    expect(component.selectedReferees.delegat).toBe('');
    expect(component.selectedReferees.sudci.map(sudac => sudac.userId)).toEqual(['s1', 's2']);
    expect(component.selectedReferees.kontrolor).toBe('k1');
  }));
});
