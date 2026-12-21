import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { LoginComponent } from './features/auth/login.component';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, LoginComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the app shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the simplified login screen without any account-type selector', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';

    expect(text).toContain('Framework Intelligence Engine');
    expect(text).toContain('Sign in to your workspace');
    expect(text).toContain('Email or username');
    expect(text).toContain('Password');
    expect(text).toContain('Sign in');

    expect(text).not.toContain('Account type');
    expect(el.querySelector('[role="radiogroup"]')).toBeNull();
    expect(el.querySelector('select')).toBeNull();
    expect(el.querySelector('input[type="radio"]')).toBeNull();
  });
});
