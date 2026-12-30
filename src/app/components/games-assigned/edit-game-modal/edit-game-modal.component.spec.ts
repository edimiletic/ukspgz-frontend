import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { EditGameModalComponent } from './edit-game-modal.component';
import { BasketballGameService } from '../../../services/basketballGame.service';
import { UserService } from '../../../services/user.service';
import { AbsenceService } from '../../../services/absence.service';
import { AuthService } from '../../../services/login.service';
import { CatalogService } from '../../../services/catalog.service';
import { User } from '../../../model/user.model';

describe('EditGameModalComponent schedule availability', () => {
  let fixture: ComponentFixture<EditGameModalComponent>;
  let component: EditGameModalComponent;
  let gameService: jasmine.SpyObj<BasketballGameService>;
  let schedule$: Subject<any[]>;

  const admin: User = {
    _id: 'admin1',
    username: 'admin',
    name: 'Admin',
    surname: 'User',
    email: 'admin@example.com',
    birthdate: '1980-01-01',
    personalCode: 'ADMIN',
    address: 'Zagreb',
    role: 'Admin',
    roles: [{ name: 'Admin', competitions: [] }]
  };

  const referee = (id: string, name: string, role: User['role']): User => ({
    _id: id,
    username: id,
    name,
    surname: 'Test',
    email: `${id}@example.com`,
    birthdate: '1990-01-01',
    personalCode: id,
    address: 'Zagreb',
    role,
    roles: [{ name: role, competitions: [] }],
    najvisaLiga: 'SuperSport Premijer liga'
  });

  const referees: User[] = [
    referee('r1', 'Ana', 'Sudac'),
    referee('r2', 'Boris', 'Sudac'),
    referee('r3', 'Cvita', 'Sudac'),
    referee('d1', 'Dina', 'Delegat'),
    referee('p1', 'Petar', 'Pomoćni Sudac'),
    referee('p2', 'Pavel', 'Pomoćni Sudac')
  ];

  beforeEach(async () => {
    schedule$ = new Subject<any[]>();
    gameService = jasmine.createSpyObj('BasketballGameService', [
      'getGamesOnDate',
      'createGame',
      'assignReferee'
    ]);
    gameService.getGamesOnDate.and.returnValue(schedule$.asObservable());
    gameService.createGame.and.returnValue(of({ _id: 'g-new' } as any));
    gameService.assignReferee.and.returnValue(of({} as any));

    const userService = jasmine.createSpyObj('UserService', ['getReferees']);
    userService.getReferees.and.returnValue(of(referees));

    const absenceService = jasmine.createSpyObj('AbsenceService', ['getAllAbsences']);
    absenceService.getAllAbsences.and.returnValue(of([]));

    const catalogService = jasmine.createSpyObj('CatalogService', ['getTeams', 'getVenues']);
    catalogService.getTeams.and.returnValue(of([]));
    catalogService.getVenues.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [EditGameModalComponent],
      providers: [
        { provide: BasketballGameService, useValue: gameService },
        { provide: UserService, useValue: userService },
        { provide: AbsenceService, useValue: absenceService },
        { provide: CatalogService, useValue: catalogService },
        { provide: AuthService, useValue: { currentUserValue: admin } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EditGameModalComponent);
    component = fixture.componentInstance;
    component.isOpen = true;
    component.ngOnChanges({
      isOpen: {
        currentValue: true,
        previousValue: false,
        firstChange: true,
        isFirstChange: () => true
      }
    });
    component.gameForm = {
      homeTeam: 'Domaci',
      awayTeam: 'Gosti',
      date: '2026-12-30',
      time: '18:00',
      venue: 'Dvorana',
      competition: 'SuperSport Premijer liga',
      notes: '',
      status: 'Scheduled'
    };
  });

  it('keeps the nomination picker closed until the same-day schedule arrives', async () => {
    const nextStep = component.nextStep();

    expect(component.currentStep).toBe(2);
    expect(component.isCheckingAvailability).toBeTrue();
    expect(component.getAvailableSudci(0).some(ref => ref._id === 'r1')).toBeTrue();

    schedule$.next([]);
    schedule$.complete();
    await nextStep;

    expect(component.isCheckingAvailability).toBeFalse();
    expect(component.getAvailableSudci(0).some(ref => ref._id === 'r1')).toBeTrue();
  });

  it('does not treat a booked official as free while the schedule request is still in flight', async () => {
    const nextStep = component.nextStep();
    component.selectedReferees.sudci = [
      { userId: 'r1', position: 1 },
      { userId: 'r2', position: 2 }
    ];
    component.selectedReferees.pomocniSudci = [
      { userId: 'p1', position: 1 },
      { userId: 'p2', position: 2 }
    ];

    await component.saveGame();
    expect(gameService.createGame).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('Provjera dostupnosti');

    schedule$.next([{
      _id: 'other-game',
      time: '18:00',
      competition: 'SuperSport Premijer liga',
      refereeAssignments: [{ userId: 'r1', assignmentStatus: 'Accepted' }]
    }]);
    schedule$.complete();
    await nextStep;

    expect(component.getAvailableSudci(0).some(ref => ref._id === 'r1')).toBeFalse();
    expect(component.selectedReferees.sudci[0].userId).toBe('');
  });

  it('refuses to save a nomination for an official already booked on an overlapping game', async () => {
    const nextStep = component.nextStep();
    schedule$.next([{
      _id: 'other-game',
      time: '18:30',
      competition: 'SuperSport Premijer liga',
      refereeAssignments: [{ userId: { _id: 'r1' }, assignmentStatus: 'Accepted' }]
    }]);
    schedule$.complete();
    await nextStep;

    component.selectedReferees.sudci = [
      { userId: 'r1', position: 1 },
      { userId: 'r2', position: 2 }
    ];
    component.selectedReferees.pomocniSudci = [
      { userId: 'p1', position: 1 },
      { userId: 'p2', position: 2 }
    ];

    await component.saveGame();

    expect(gameService.createGame).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('Ana Test');
  });
});
