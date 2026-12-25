import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { ExpenseReportDetailsComponent } from './expense-report-details.component';
import { TravelExpenseService } from '../../services/travel-expense.service';
import { AuthService } from '../../services/login.service';
import { BasketballGameService } from '../../services/basketballGame.service';
import { TravelExpense } from '../../model/travel-expense.model';

describe('ExpenseReportDetailsComponent', () => {
  let fixture: ComponentFixture<ExpenseReportDetailsComponent>;
  let component: ExpenseReportDetailsComponent;
  let addExpenseItem: jasmine.Spy;
  const pendingSave = new Subject<TravelExpense>();

  const report: TravelExpense = {
    id: 'r1',
    type: 'Troškovno izvješće suca',
    season: '2026./2027.',
    year: 2026,
    month: 'Prosinac',
    state: 'Skica',
    userId: 'u1',
    expenses: []
  };

  beforeEach(async () => {
    addExpenseItem = jasmine.createSpy('addExpenseItem').and.returnValue(pendingSave.asObservable());

    await TestBed.configureTestingModule({
      imports: [ExpenseReportDetailsComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { params: of({ id: 'r1' }), snapshot: { paramMap: convertToParamMap({ id: 'r1' }) } }
        },
        {
          provide: AuthService,
          useValue: {
            getCurrentUser: () => of({ _id: 'u1', id: 'u1', role: 'Sudac', roles: [{ name: 'Sudac', competitions: [] }] }),
            getCurrentUserId: () => 'u1'
          }
        },
        {
          provide: TravelExpenseService,
          useValue: {
            getTravelExpenseById: () => of(report),
            addExpenseItem
          }
        },
        {
          provide: BasketballGameService,
          useValue: { getMyAssignments: () => of([]) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ExpenseReportDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('ne šalje drugi PATCH dok se prva stavka još sprema', () => {
    const item = {
      _id: '',
      type: 'Prijevoz automobilom',
      date: '2026-12-10',
      description: 'Zagreb - Zadar (povratno)',
      unit: 'km',
      quantity: 0,
      unitPrice: 0,
      competition: 'SuperSport Premijer liga',
      amount: 290,
      gameId: 'g1'
    };

    component.onExpenseSaved(item);
    component.onExpenseSaved(item);

    expect(addExpenseItem).toHaveBeenCalledTimes(1);
    expect(component.isAddingExpenseItem).toBeTrue();
    expect(component.isAddExpenseModalOpen).toBeFalse();
  });
});
