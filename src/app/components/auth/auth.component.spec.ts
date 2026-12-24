import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthComponent } from './auth.component';
import { AuthService } from '../../services/login.service';

describe('AuthComponent', () => {
  let fixture: ComponentFixture<AuthComponent>;
  let component: AuthComponent;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(async () => {
    auth = jasmine.createSpyObj('AuthService', ['isAuthenticated', 'login', 'getCurrentUser', 'clearSession']);
    auth.isAuthenticated.and.returnValue(false);

    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture.detectChanges();
  });

  it('prikazuje naslov prijave', () => {
    expect(fixture.nativeElement.textContent).toContain('Prijava u sustav');
  });

  it('zahtijeva korisničko ime i lozinku', () => {
    component.onSubmit();
    expect(component.errorMessage).toContain('korisničko ime');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('nakon uspješne prijave ide na /home', () => {
    component.username = 'iva';
    component.password = 'x';
    auth.login.and.returnValue(of({ token: 't' }));
    component.onSubmit();
    expect(auth.login).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('prikazuje poruku kad prijava padne', () => {
    component.username = 'iva';
    component.password = 'x';
    auth.login.and.returnValue(throwError(() => ({ error: { error: 'Neispravni podaci' } })));
    component.onSubmit();
    expect(component.errorMessage).toBe('Neispravni podaci');
    expect(component.isLoading).toBeFalse();
  });

  it('s valjanom sesijom ide na /home tek nakon /me', () => {
    auth.isAuthenticated.and.returnValue(true);
    auth.getCurrentUser.and.returnValue(of({ _id: 'u1' } as any));
    component.ngOnInit();
    expect(auth.getCurrentUser).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('ne vrti login i home kad /me odbije token', () => {
    auth.isAuthenticated.and.returnValue(true);
    auth.getCurrentUser.and.returnValue(throwError(() => ({ status: 404 })));
    component.ngOnInit();
    expect(auth.clearSession).toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalledWith(['/home']);
    expect(component.errorMessage).toContain('Sesija nije valjana');
  });

  it('ostaje na prijavi kad provjera sesije padne zbog mreže', () => {
    auth.isAuthenticated.and.returnValue(true);
    auth.getCurrentUser.and.returnValue(throwError(() => ({ status: 0 })));
    component.ngOnInit();
    expect(auth.clearSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalledWith(['/home']);
    expect(component.errorMessage).toContain('Nije moguće provjeriti prijavu');
  });
});
