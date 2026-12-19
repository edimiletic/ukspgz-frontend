import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TimeAbsentComponent } from './time-absent.component';
import { AbsenceService } from '../../services/absence.service';
import { AuthService } from '../../services/login.service';
import { UserService } from '../../services/user.service';
import { Absence } from '../../model/absence.model';
import { User } from '../../model/user.model';

describe('TimeAbsentComponent', () => {
  let fixture: ComponentFixture<TimeAbsentComponent>;
  let component: TimeAbsentComponent;

  const admin = {
    _id: 'admin-1',
    username: 'admin',
    name: 'Admin',
    surname: 'User',
    email: 'admin@example.com',
    birthdate: '1980-01-01',
    personalCode: '000',
    address: 'Zagreb',
    role: 'Admin',
    roles: [{ name: 'Admin', competitions: [] }]
  } as User;

  const referee = {
    _id: 'u-sudac',
    username: 'sudac',
    name: 'Iva',
    surname: 'Sudac',
    email: 'iva@example.com',
    birthdate: '1990-01-01',
    personalCode: '111',
    address: 'Zagreb',
    role: 'Sudac',
    roles: [{ name: 'Sudac', competitions: [] }]
  } as User;

  const delegate = {
    _id: 'u-delegat',
    username: 'delegat',
    name: 'Marko',
    surname: 'Delegat',
    email: 'marko@example.com',
    birthdate: '1991-01-01',
    personalCode: '222',
    address: 'Split',
    role: 'Delegat',
    roles: [{ name: 'Delegat', competitions: [] }]
  } as User;

  const refereeAbsence = {
    _id: 'a-sudac',
    displayId: 1,
    startDate: '2026-12-20',
    endDate: '2026-12-22',
    userPersonalCode: '111',
    userName: 'Iva Sudac',
    userRole: '[object Object]'
  } as Absence;

  const delegateAbsence = {
    _id: 'a-delegat',
    displayId: 2,
    startDate: '2026-12-21',
    endDate: '2026-12-21',
    userPersonalCode: '222',
    userName: 'Marko Delegat',
    userRole: '[object Object]'
  } as Absence;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TimeAbsentComponent],
      providers: [
        {
          provide: AuthService,
          useValue: { getCurrentUser: () => of(admin) }
        },
        {
          provide: AbsenceService,
          useValue: { getAllAbsences: () => of([refereeAbsence, delegateAbsence]) }
        },
        {
          provide: UserService,
          useValue: { getReferees: () => of([referee, delegate]) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TimeAbsentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('prikazuje suce i kad API ulogu pošalje kao [object Object]', () => {
    expect(component.filterValues.role).toBe('Sudac');
    expect(component.allAbsences.map((absence) => absence._id)).toEqual(['a-sudac', 'a-delegat']);
    expect(component.absences.map((absence) => absence._id)).toEqual(['a-sudac']);
    expect(component.absences[0].userRole).toBe('Sudac');
  });

  it('filter uloge i dalje skriva ostale službene osobe', () => {
    component.filterValues.role = 'Delegat';
    component.applyFilters();

    expect(component.absences.map((absence) => absence._id)).toEqual(['a-delegat']);
    expect(component.absences[0].userRole).toBe('Delegat');
  });
});
