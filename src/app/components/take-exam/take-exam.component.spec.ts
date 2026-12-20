import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { TakeExamComponent } from './take-exam.component';
import { ExamService } from '../../services/exam.service';
import { Exam } from '../../model/exam.model';

describe('TakeExamComponent timer', () => {
  let fixture: ComponentFixture<TakeExamComponent>;
  let component: TakeExamComponent;
  let examService: jasmine.SpyObj<ExamService>;
  let router: jasmine.SpyObj<Router>;

  const examId = 'exam-1';

  const buildExam = (expiresAt: Date): Exam => ({
    _id: examId,
    userId: 'u1',
    title: 'Sudački ispit',
    passingScore: 20,
    isCompleted: false,
    expiresAt: expiresAt.toISOString(),
    questions: [
      { _id: 'q1', questionText: 'Pitanje 1' },
      { _id: 'q2', questionText: 'Pitanje 2' }
    ]
  });

  beforeEach(async () => {
    examService = jasmine.createSpyObj('ExamService', ['getCurrentExam', 'submitExam']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    examService.submitExam.and.returnValue(of({
      _id: 'attempt-1',
      userId: 'u1',
      examId,
      answers: [],
      score: 0,
      passed: false,
      completedAt: new Date().toISOString(),
      timeSpent: 1,
      message: 'ok'
    }));

    await TestBed.configureTestingModule({
      imports: [TakeExamComponent],
      providers: [
        { provide: ExamService, useValue: examService },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => examId } } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TakeExamComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
    sessionStorage.clear();
  });

  it('recomputes remaining time from expiresAt instead of a stale countdown', () => {
    examService.getCurrentExam.and.returnValue(of(buildExam(new Date(Date.now() + 100_000))));

    fixture.detectChanges();
    expect(component.timeRemaining).toBeGreaterThan(90);
    expect(examService.submitExam).not.toHaveBeenCalled();

    component.timeRemaining = 100;
    component.exam!.expiresAt = new Date(Date.now() + 20_000).toISOString();
    component.onVisibilityChange();

    expect(component.timeRemaining).toBeGreaterThan(10);
    expect(component.timeRemaining).toBeLessThanOrEqual(20);
    expect(examService.submitExam).not.toHaveBeenCalled();
  });

  it('auto-submits when the real expiry has passed even if the countdown was stale', () => {
    examService.getCurrentExam.and.returnValue(of(buildExam(new Date(Date.now() + 100_000))));

    fixture.detectChanges();
    component.timeRemaining = 80;
    component.exam!.expiresAt = new Date(Date.now() - 1_000).toISOString();
    component.onVisibilityChange();

    expect(examService.submitExam).toHaveBeenCalled();
    expect(component.isSubmitting).toBeTrue();
  });

  it('ignores answer changes after the exam has expired', () => {
    examService.getCurrentExam.and.returnValue(of(buildExam(new Date(Date.now() + 100_000))));

    fixture.detectChanges();
    component.timeRemaining = 0;
    component.selectAnswer(0, true);

    expect(component.userAnswers[0]).toBeNull();
    expect(component.answeredQuestions.size).toBe(0);
  });
});
