import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/login.service';

@Component({
  selector: 'app-auth',
  imports: [CommonModule, FormsModule],
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.scss'
})
export class AuthComponent implements OnInit {
  username: string = '';
  password: string = '';
  isLoading: boolean = false;
  errorMessage: string = '';

  constructor(
    private router: Router,
    private authService: AuthService
  ) {
      }

  ngOnInit() {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    // A stored token is not enough: /me can fail for a deleted user, a rejected
    // token, or an unreachable API. Redirecting home on the token alone loops
    // with AuthGuard, which sends failed /me lookups back to /login.
    this.authService.getCurrentUser().subscribe({
      next: (user) => {
        if (user) {
          this.router.navigate(['/home']);
          return;
        }
        this.authService.clearSession();
      },
      error: (error) => {
        const status = error?.status;
        if (status === 401 || status === 403 || status === 404) {
          this.authService.clearSession();
          this.errorMessage = 'Sesija nije valjana. Prijavite se ponovo.';
          return;
        }
        this.errorMessage = 'Nije moguće provjeriti prijavu. Pokušajte ponovo.';
      }
    });
  }

  onSubmit() {
    if (!this.username || !this.password) {
      this.errorMessage = 'Molimo unesite korisničko ime i lozinku';
      return;
    }
    this.login();
  }

  login() {
    this.isLoading = true;
    this.errorMessage = '';
    const credentials = {
      username: this.username.trim(),
      password: this.password
    };

    this.authService.login(credentials).subscribe({
      next: (response) => {
                // Always redirect to home after login
        this.router.navigate(['/home']);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = error.error?.error || 'Neispravno korisničko ime ili lozinka';
      },
      complete: () => {
        this.isLoading = false;
      }
    });
  }
}