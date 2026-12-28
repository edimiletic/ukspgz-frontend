import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EditGameModalComponent } from './edit-game-modal.component';
import { BasketballGameService } from '../../../services/basketballGame.service';
import { UserService } from '../../../services/user.service';
import { AbsenceService } from '../../../services/absence.service';
import { AuthService } from '../../../services/login.service';
import { CatalogService } from '../../../services/catalog.service';
import { BasketballGame, RefereeAssignment } from '../../../model/basketballGame.model';

describe('EditGameModalComponent crew positions', () => {
  let component: EditGameModalComponent;

  const assignment = (
    id: string,
    userId: string,
    role: RefereeAssignment['role'],
    position: number
  ): RefereeAssignment => ({
    _id: id,
    userId: { _id: userId, name: 'Ime', surname: 'Prezime', role },
    role,
    position,
    assignmentStatus: 'Accepted',
    assignedAt: '2026-01-01T00:00:00.000Z'
  });

  const gameWith = (refereeAssignments: RefereeAssignment[]): BasketballGame => ({
    _id: 'g1',
    homeTeam: 'Domaci',
    awayTeam: 'Gosti',
    date: '2026-12-30',
    time: '18:00',
    venue: 'Zagreb',
    competition: '3X3',
    status: 'Scheduled',
    refereeAssignments
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EditGameModalComponent],
      providers: [
        { provide: BasketballGameService, useValue: {} },
        { provide: UserService, useValue: { getReferees: () => of([]) } },
        { provide: AbsenceService, useValue: { getAllAbsences: () => of([]) } },
        {
          provide: AuthService,
          useValue: {
            currentUserValue: { _id: 'admin', role: 'Admin', roles: [{ name: 'Admin', competitions: [] }] }
          }
        },
        {
          provide: CatalogService,
          useValue: { getTeams: () => of([]), getVenues: () => of([]) }
        }
      ]
    });

    component = TestBed.createComponent(EditGameModalComponent).componentInstance;
  });

  it('fills the open referee place after Sudac 1 is removed', () => {
    component.game = gameWith([
      assignment('a2', 'u2', 'Sudac', 2),
      assignment('p1', 'u3', 'Pomoćni Sudac', 1),
      assignment('p2', 'u4', 'Pomoćni Sudac', 2)
    ]);

    component.populateForm();

    expect(component.selectedReferees.sudci.map((slot) => slot.position).sort()).toEqual([1, 2]);
    expect(component.selectedReferees.sudci.find((slot) => slot.userId === 'u2')?.position).toBe(2);
    expect(component.selectedReferees.sudci.find((slot) => !slot.userId)?.position).toBe(1);
  });

  it('adds the missing middle place when a three-referee crew lost Sudac 2', () => {
    component.game = gameWith([
      assignment('a1', 'u1', 'Sudac', 1),
      assignment('a3', 'u3', 'Sudac', 3),
      assignment('p1', 'u4', 'Pomoćni Sudac', 1),
      assignment('p2', 'u5', 'Pomoćni Sudac', 2)
    ]);

    component.populateForm();
    component.addSudac();

    expect(component.selectedReferees.sudci.map((slot) => slot.position).sort()).toEqual([1, 2, 3]);
  });

  it('fills the open assistant place after Pomoćni Sudac 1 is removed', () => {
    component.game = gameWith([
      assignment('a1', 'u1', 'Sudac', 1),
      assignment('a2', 'u2', 'Sudac', 2),
      assignment('p2', 'u4', 'Pomoćni Sudac', 2)
    ]);

    component.populateForm();

    expect(component.selectedReferees.pomocniSudci.map((slot) => slot.position).sort()).toEqual([1, 2]);
    expect(component.selectedReferees.pomocniSudci.find((slot) => slot.userId === 'u4')?.position).toBe(2);
    expect(component.selectedReferees.pomocniSudci.find((slot) => !slot.userId)?.position).toBe(1);
  });
});
