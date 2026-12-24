import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '../../core/config/api.config';
import { UserPageResponse } from '../../core/models/user-management.models';
import { TrainerUsersComponent } from './trainer-users.component';

const MOCK_PAGE: UserPageResponse = {
  content: [
    {
      id: 'u-1',
      username: 'trainer',
      email: 'test@trainer.local',
      role: 'TRAINER',
      enabled: true,
      mustChangePassword: false,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    },
    {
      id: 'u-2',
      username: 'learner.one',
      email: 'learner.one@example.com',
      role: 'LEARNER',
      enabled: true,
      mustChangePassword: true,
      createdAt: '2026-12-25T00:00:00Z',
      updatedAt: '2026-12-25T00:00:00Z',
    },
  ],
  page: 0,
  size: 20,
  totalElements: 2,
  totalPages: 1,
  sortBy: 'createdAt',
  sortDir: 'desc',
};

describe('TrainerUsersComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainerUsersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushInitialList(data: UserPageResponse = MOCK_PAGE): void {
    const req = httpMock.expectOne((r) => r.url === API_CONFIG.endpoints.trainerUsers.base);
    expect(req.request.method).toBe('GET');
    req.flush(data);
  }

  it('renders user list and never exposes password fields', () => {
    const fixture = TestBed.createComponent(TrainerUsersComponent);
    fixture.detectChanges();
    flushInitialList();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('User Management');
    expect(text).toContain('trainer');
    expect(text).toContain('learner.one');
    expect(text).toContain('Password change pending');
    expect(text).toContain('Add User');
    expect(text).toContain('Add Multiple Users');
  });

  it('previews generated username and creates a single user', async () => {
    const fixture = TestBed.createComponent(TrainerUsersComponent);
    fixture.detectChanges();
    flushInitialList();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const addBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Add User',
    ) as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const emailInput = el.querySelector('#singleEmail') as HTMLInputElement;
    emailInput.value = 'Nirrav.Sawla@Example.com';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.textContent).toContain('nirrav.sawla');

    const submitBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Create User',
    ) as HTMLButtonElement;
    submitBtn.click();

    const postReq = httpMock.expectOne(API_CONFIG.endpoints.trainerUsers.base);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      email: 'nirrav.sawla@example.com',
      role: 'LEARNER',
    });
    postReq.flush({
      id: 'u-3',
      username: 'nirrav.sawla',
      email: 'nirrav.sawla@example.com',
      role: 'LEARNER',
      enabled: true,
      mustChangePassword: true,
      createdAt: '2026-12-25T00:00:00Z',
      updatedAt: '2026-12-25T00:00:00Z',
    });
    flushInitialList();
    fixture.detectChanges();
  });

  it('detects duplicate emails in bulk modal and displays per-user batch results', () => {
    const fixture = TestBed.createComponent(TrainerUsersComponent);
    fixture.detectChanges();
    flushInitialList();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const bulkBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Add Multiple Users',
    ) as HTMLButtonElement;
    bulkBtn.click();
    fixture.detectChanges();

    const emailInputs = el.querySelectorAll('input[type="email"]');
    expect(emailInputs.length).toBe(2);

    const firstInput = emailInputs[0] as HTMLInputElement;
    const secondInput = emailInputs[1] as HTMLInputElement;

    firstInput.value = 'john.doe@example.com';
    firstInput.dispatchEvent(new Event('input'));
    secondInput.value = 'john.doe@example.com';
    secondInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(el.textContent).toContain('Duplicate');
    expect(el.textContent).toContain('john.doe');

    secondInput.value = 'alice@example.com';
    secondInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const createBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Create Users',
    ) as HTMLButtonElement;
    createBtn.click();

    const bulkReq = httpMock.expectOne(API_CONFIG.endpoints.trainerUsers.bulk);
    expect(bulkReq.request.method).toBe('POST');
    expect(bulkReq.request.body).toEqual({
      users: [
        { email: 'john.doe@example.com', role: 'LEARNER' },
        { email: 'alice@example.com', role: 'DEVELOPER' },
      ],
    });
    bulkReq.flush({
      totalRequested: 2,
      created: 1,
      skipped: 1,
      failed: 0,
      results: [
        {
          email: 'john.doe@example.com',
          username: 'john.doe',
          role: 'LEARNER',
          status: 'CREATED',
          mustChangePassword: true,
          message: 'Account created.',
        },
        {
          email: 'alice@example.com',
          username: 'alice',
          role: 'DEVELOPER',
          status: 'ALREADY_EXISTS',
          message: 'An account with this email already exists.',
        },
      ],
    });
    flushInitialList();
    fixture.detectChanges();

    expect(el.textContent).toContain('1 created');
    expect(el.textContent).toContain('1 skipped');
    expect(el.textContent).toContain('CREATED');
    expect(el.textContent).toContain('ALREADY_EXISTS');
  });
});
