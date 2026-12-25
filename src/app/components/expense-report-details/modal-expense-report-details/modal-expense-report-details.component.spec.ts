import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ModalExpenseReportDetailsComponent } from './modal-expense-report-details.component';
import { BasketballGameService } from '../../../services/basketballGame.service';

describe('ModalExpenseReportDetailsComponent', () => {
  let fixture: ComponentFixture<ModalExpenseReportDetailsComponent>;
  let component: ModalExpenseReportDetailsComponent;

  const game = {
    _id: 'g1',
    homeTeam: 'Cibona',
    awayTeam: 'Zadar',
    date: '2026-12-10',
    time: '18:00',
    venue: 'Zagreb',
    competition: 'SuperSport Premijer liga',
    status: 'Scheduled',
    refereeAssignments: []
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalExpenseReportDetailsComponent],
      providers: [
        {
          provide: BasketballGameService,
          useValue: { getMyAssignments: () => of([game]) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ModalExpenseReportDetailsComponent);
    component = fixture.componentInstance;
    component.reportMonth = 'Prosinac';
    component.reportYear = 2026;
    component.isOpen = true;
    component.ngOnChanges({
      isOpen: { currentValue: true, previousValue: false, firstChange: true, isFirstChange: () => true }
    });
    fixture.detectChanges();
  });

  function fillLocationTrip(): void {
    component.selectedGameId = 'g1';
    component.onGameChange();
    component.startLocation = 'Zagreb';
    component.endLocation = 'Zadar';
    component.onLocationChange();
  }

  it('ne šalje drugu stavku dok je spremanje u tijeku', () => {
    fillLocationTrip();
    const emitted: unknown[] = [];
    component.save.subscribe(item => emitted.push(item));

    component.onSave();
    component.onSave();

    expect(emitted.length).toBe(1);
    expect(component.saveBusy).toBeTrue();
    expect(component.selectedGameId).toBe('g1');
    expect(component.expenseData.amount).toBe(290);
  });

  it('nakon neuspjelog spremanja ostavlja obrazac i dopušta ponovni pokušaj', () => {
    fillLocationTrip();
    const emitted: unknown[] = [];
    component.save.subscribe(item => emitted.push(item));

    component.onSave();
    component.isSaving = true;
    component.ngOnChanges({
      isSaving: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false }
    });
    component.isSaving = false;
    component.ngOnChanges({
      isSaving: { currentValue: false, previousValue: true, firstChange: false, isFirstChange: () => false }
    });

    expect(component.saveBusy).toBeFalse();
    expect(component.selectedGameId).toBe('g1');
    component.onSave();
    expect(emitted.length).toBe(2);
  });
});
