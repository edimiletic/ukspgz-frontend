import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { Exam } from '../../model/exam.model';
import { ExamService } from '../../services/exam.service';
import { TakeExamComponent } from './take-exam.component';

describe('TakeExamComponent', () => {
  let fixture: ComponentFixture<TakeExamComponent>;
  let component: TakeExamComponent;
  let submitSpy: jasmine.Spy;
  let pending: Array<{ next: (value: unknown) => void; error: (err: unknown) => void }>;

  const exam: Exam = {
    _id: 'ex1',
    userId: 'u1',
    title: 'Ispit',
    questions: [
      { questionText: 'Prvo pitanje' },
      { questionText: 'Drugo pitanje' }
    ],
    passingScore: 1,
    isCompleted: false,
    expiresAt: new Date(Date.now() + 60_000).toISOString()
  };

  beforeEach(async () => {
    pending = [];
    submitSpy = jasmine.createSpy('submitExam').and.callFake(() => new Observable(observer => {
      pending.push(observer);
    }));

    await TestBed.configureTestingModule({
      imports: [TakeExamComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'ex1' }) } }
        },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        {
          provide: ExamService,
          useValue: {
            getCurrentExam: () => of(exam),
            submitExam: submitSpy
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TakeExamComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('ne šalje drugi pokušaj dok je prvi još u tijeku', fakeAsync(() => {
    fixture.detectChanges();
    component.userAnswers = { 0: true, 1: false };

    component.confirmSubmit();
    component.timeUp();
    component.submitExam(false);

    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy.calls.mostRecent().args[0].examId).toBe('ex1');
    expect(submitSpy.calls.mostRecent().args[0].answers).toEqual([
      { questionIndex: 0, answer: true },
      { questionIndex: 1, answer: false }
    ]);

    tick(5000);
    expect(submitSpy).toHaveBeenCalledTimes(1);
    discardPeriodicTasks();
  }));

  it('dopušta novi pokušaj nakon greške dok vrijeme nije isteklo', fakeAsync(() => {
    fixture.detectChanges();
    component.timeRemaining = 30;

    component.submitExam(false);
    expect(submitSpy).toHaveBeenCalledTimes(1);

    pending[0].error({ status: 500 });
    expect(component.isSubmitting).toBeFalse();
    expect(component.error).toContain('Greška');

    component.submitExam(false);
    expect(submitSpy).toHaveBeenCalledTimes(2);
    discardPeriodicTasks();
  }));
});
