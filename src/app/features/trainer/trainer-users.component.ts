import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FieApiError } from '../../core/interceptors/api-error.interceptor';
import { SUPPORTED_ROLES, UserRole } from '../../core/models/auth.models';
import {
  BulkCreateUsersResponse,
  BulkUserRowRequest,
  BulkValidationRow,
  TrainerUserView,
  UserPageResponse,
} from '../../core/models/user-management.models';
import { CurrentUserService } from '../../core/services/current-user.service';
import { NotificationService } from '../../core/services/notification.service';
import { TrainerUserApiService } from '../../core/services/trainer-user-api.service';
import { formatDateTime } from '../../core/utils/format.util';
import { isValidEmail, normalizeEmail, previewUsernameFromEmail } from '../../core/utils/username.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface BulkRowDraft {
  id: number;
  email: string;
  role: UserRole;
  displayName: string;
}

@Component({
  selector: 'app-trainer-users',
  imports: [FormsModule, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">User Management</h1>
          <p class="page-subtitle">
            Manage Trainer, Developer, and Learner accounts. New accounts automatically generate a
            username from the email address and require a password change on first login.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" (click)="openBulkModal()">
            Add Multiple Users
          </button>
          <button type="button" class="btn btn-primary" (click)="openSingleModal()">
            Add User
          </button>
        </div>
      </div>

      <section class="card">
        <div class="card-body">
          <form class="flex wrap gap-2 items-center" (ngSubmit)="loadUsers(0)">
            <input
              type="search"
              class="input"
              style="flex: 1; min-width: 220px"
              name="search"
              placeholder="Search username, email, or name..."
              aria-label="Search users"
              [(ngModel)]="search"
            />
            <select
              class="select"
              style="width: 155px"
              name="roleFilter"
              aria-label="Filter by role"
              [(ngModel)]="roleFilter"
              (ngModelChange)="loadUsers(0)"
            >
              <option value="ALL">All Roles</option>
              @for (r of roles; track r) {
                <option [value]="r">{{ r }}</option>
              }
            </select>
            <select
              class="select"
              style="width: 150px"
              name="statusFilter"
              aria-label="Filter by account status"
              [(ngModel)]="statusFilter"
              (ngModelChange)="loadUsers(0)"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
            </select>
            <select
              class="select"
              style="width: 170px"
              name="sortBy"
              aria-label="Sort users"
              [(ngModel)]="sortBy"
              (ngModelChange)="loadUsers(0)"
            >
              <option value="createdAt">Newest First</option>
              <option value="username">Username (A-Z)</option>
              <option value="email">Email (A-Z)</option>
              <option value="role">Role</option>
            </select>
            <button type="submit" class="btn btn-secondary">Search</button>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Accounts</h2>
            @if (pageData()) {
              <p class="card-subtitle">{{ pageData()!.totalElements }} total account(s)</p>
            }
          </div>
        </div>

        <div class="card-body card-body-flush">
          @if (loading()) {
            <div style="padding: 24px">
              <app-loading-state message="Loading users..."></app-loading-state>
            </div>
          } @else if (errorMessage()) {
            <div style="padding: 20px">
              <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
            </div>
          } @else if (!pageData() || pageData()!.content.length === 0) {
            <div style="padding: 24px">
              <app-empty-state
                title="No users found"
                message="Try adjusting your search or filters, or add a new user account."
              ></app-empty-state>
            </div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Created At</th>
                    <th style="text-align: right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (user of pageData()!.content; track user.id) {
                    <tr>
                      <td>
                        <div class="font-semibold">{{ user.username }}</div>
                        @if (user.displayName) {
                          <div class="text-small text-muted">{{ user.displayName }}</div>
                        }
                        @if (user.mustChangePassword) {
                          <div class="mt-2">
                            <app-status-badge
                              label="Password change pending"
                              tone="warning"
                            ></app-status-badge>
                          </div>
                        }
                      </td>
                      <td>{{ user.email }}</td>
                      <td>
                        <app-status-badge
                          [label]="user.role"
                          [tone]="roleTone(user.role)"
                        ></app-status-badge>
                      </td>
                      <td>
                        <app-status-badge
                          [label]="user.enabled ? 'Active' : 'Disabled'"
                          [tone]="user.enabled ? 'success' : 'danger'"
                          [dot]="true"
                        ></app-status-badge>
                      </td>
                      <td class="text-small text-secondary">{{ formatDateTime(user.createdAt) }}</td>
                      <td>
                        <div class="table-actions">
                          <select
                            class="select"
                            style="width: 132px; padding: 5px 8px; font-size: 12px"
                            [attr.aria-label]="'Change role for ' + user.username"
                            [ngModel]="user.role"
                            [disabled]="isSelf(user) || busyUserId() === user.id"
                            (ngModelChange)="changeRole(user, $event)"
                          >
                            @for (r of roles; track r) {
                              <option [value]="r">{{ r }}</option>
                            }
                          </select>
                          <button
                            type="button"
                            class="btn btn-sm"
                            [class.btn-danger-outline]="user.enabled"
                            [class.btn-success-outline]="!user.enabled"
                            [disabled]="isSelf(user) || busyUserId() === user.id"
                            (click)="toggleStatus(user)"
                          >
                            {{ user.enabled ? 'Disable' : 'Enable' }}
                          </button>
                        </div>
                        @if (isSelf(user)) {
                          <div class="text-small text-muted" style="text-align: right; margin-top: 4px">
                            Current account
                          </div>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (pageData()!.totalPages > 1) {
              <div class="card-header" style="border-top: 1px solid var(--fie-border); border-bottom: none">
                <span class="text-small text-muted">
                  Page {{ pageData()!.page + 1 }} of {{ pageData()!.totalPages }}
                </span>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    [disabled]="pageData()!.page <= 0"
                    (click)="loadUsers(pageData()!.page - 1)"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    [disabled]="pageData()!.page + 1 >= pageData()!.totalPages"
                    (click)="loadUsers(pageData()!.page + 1)"
                  >
                    Next
                  </button>
                </div>
              </div>
            }
          }
        </div>
      </section>
    </div>

    <!-- Single User Modal -->
    @if (singleModalOpen()) {
      <div class="modal-backdrop" (click)="closeSingleModal()">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="addUserTitle" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 id="addUserTitle" class="card-title">Add User</h2>
              <p class="card-subtitle">
                Username is generated automatically from the email address. The default password
                <code>superuser</code> is assigned and must be changed at first login.
              </p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" (click)="closeSingleModal()" aria-label="Close">✕</button>
          </div>
          <form (ngSubmit)="submitSingleUser()">
            <div class="modal-body flex-col gap-4">
              @if (singleError()) {
                <div class="alert alert-danger" role="alert">{{ singleError() }}</div>
              }
              <div class="form-field">
                <label class="form-label" for="singleEmail">
                  Email address <span class="required">*</span>
                </label>
                <input
                  id="singleEmail"
                  type="email"
                  class="input"
                  name="singleEmail"
                  placeholder="nirrav.sawla@example.com"
                  [ngModel]="singleEmail()"
                  (ngModelChange)="singleEmail.set($event)"
                  required
                />
                @if (singleEmail().trim() && !isSingleEmailValid()) {
                  <span class="form-error">Please enter a valid email address.</span>
                }
              </div>

              <div class="form-field">
                <label class="form-label" for="singleRole">
                  Role <span class="required">*</span>
                </label>
                <select
                  id="singleRole"
                  class="select"
                  name="singleRole"
                  [ngModel]="singleRole()"
                  (ngModelChange)="singleRole.set($event)"
                >
                  @for (r of roles; track r) {
                    <option [value]="r">{{ r }}</option>
                  }
                </select>
              </div>

              <div class="form-field">
                <span class="form-label">Generated username preview</span>
                <div class="code-chip" style="padding: 7px 10px; font-size: 13px">
                  {{ singleUsernamePreview() || 'Enter a valid email address' }}
                </div>
                <span class="form-hint">
                  If this username already exists, the backend appends a deterministic suffix automatically.
                </span>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeSingleModal()" [disabled]="singleSubmitting()">
                Cancel
              </button>
              <button type="submit" class="btn btn-primary" [disabled]="singleSubmitting() || !isSingleEmailValid()">
                {{ singleSubmitting() ? 'Creating...' : 'Create User' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Bulk User Modal -->
    @if (bulkModalOpen()) {
      <div class="modal-backdrop" (click)="closeBulkModal()">
        <div class="modal-panel modal-panel-lg" role="dialog" aria-modal="true" aria-labelledby="addBulkUsersTitle" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 id="addBulkUsersTitle" class="card-title">Add Multiple Users</h2>
              <p class="card-subtitle">
                Enter email addresses and roles. Usernames are generated automatically and every
                new user receives the default password <code>superuser</code> with mandatory password
                change on first login.
              </p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" (click)="closeBulkModal()" aria-label="Close">✕</button>
          </div>

          <div class="modal-body flex-col gap-4">
            @if (bulkError()) {
              <div class="alert alert-danger" role="alert">{{ bulkError() }}</div>
            }

            @if (bulkResult()) {
              <div class="alert alert-success" role="status">
                Batch completed: {{ bulkResult()!.created }} created,
                {{ bulkResult()!.skipped }} skipped, {{ bulkResult()!.failed }} failed
                ({{ bulkResult()!.totalRequested }} total).
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Username</th>
                      <th>Role</th>
                      <th>Result</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of bulkResult()!.results; track $index) {
                      <tr>
                        <td>{{ item.email }}</td>
                        <td class="mono text-small">{{ item.username || '—' }}</td>
                        <td>{{ item.role || '—' }}</td>
                        <td>
                          <app-status-badge
                            [label]="item.status"
                            [tone]="bulkStatusTone(item.status)"
                          ></app-status-badge>
                        </td>
                        <td class="text-small text-secondary">{{ item.message || '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th style="min-width: 240px">Email</th>
                      <th style="width: 155px">Role</th>
                      <th style="min-width: 150px">Generated Username</th>
                      <th style="min-width: 190px">Validation</th>
                      <th style="width: 72px"></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of bulkRows(); track row.id; let i = $index) {
                      <tr>
                        <td>
                          <input
                            type="email"
                            class="input"
                            [attr.aria-label]="'Email for row ' + (i + 1)"
                            placeholder="user.name@example.com"
                            [ngModel]="row.email"
                            (ngModelChange)="updateBulkRowEmail(row.id, $event)"
                          />
                        </td>
                        <td>
                          <select
                            class="select"
                            [attr.aria-label]="'Role for row ' + (i + 1)"
                            [ngModel]="row.role"
                            (ngModelChange)="updateBulkRowRole(row.id, $event)"
                          >
                            @for (r of roles; track r) {
                              <option [value]="r">{{ r }}</option>
                            }
                          </select>
                        </td>
                        <td class="mono text-small">
                          {{ rowPreviewUsername(row.id, row.email) || '—' }}
                        </td>
                        <td>
                          @let status = rowValidation(i, row.email);
                          <app-status-badge
                            [label]="status.label"
                            [tone]="status.tone"
                          ></app-status-badge>
                          @if (status.detail) {
                            <div class="text-small text-muted mt-2">{{ status.detail }}</div>
                          }
                        </td>
                        <td style="text-align: right">
                          <button
                            type="button"
                            class="btn btn-ghost btn-sm"
                            [disabled]="bulkRows().length <= 1"
                            (click)="removeBulkRow(row.id)"
                            [attr.aria-label]="'Remove row ' + (i + 1)"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="flex items-center justify-between wrap gap-2">
                <button type="button" class="btn btn-secondary btn-sm" (click)="addBulkRow()">
                  + Add Row
                </button>
                <span class="text-small text-muted">
                  {{ bulkValidCount() }} valid row(s) of {{ bulkRows().length }}
                </span>
              </div>
            }
          </div>

          <div class="modal-footer">
            @if (bulkResult()) {
              <button type="button" class="btn btn-secondary" (click)="resetBulkDraft()">
                Add More Users
              </button>
              <button type="button" class="btn btn-primary" (click)="closeBulkModal()">
                Done
              </button>
            } @else {
              <button type="button" class="btn btn-secondary" (click)="closeBulkModal()" [disabled]="bulkSubmitting() || bulkValidating()">
                Cancel
              </button>
              <button type="button" class="btn btn-secondary" (click)="validateBulk()" [disabled]="bulkValidating() || bulkSubmitting() || bulkRows().length === 0">
                {{ bulkValidating() ? 'Checking...' : 'Validate Batch' }}
              </button>
              <button type="button" class="btn btn-primary" (click)="submitBulkUsers()" [disabled]="bulkSubmitting() || bulkValidating() || bulkValidCount() === 0">
                {{ bulkSubmitting() ? 'Creating...' : 'Create Users' }}
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class TrainerUsersComponent implements OnInit {
  private readonly userApi = inject(TrainerUserApiService);
  private readonly currentUser = inject(CurrentUserService);
  private readonly notifications = inject(NotificationService);

  protected readonly roles = SUPPORTED_ROLES;
  protected readonly formatDateTime = formatDateTime;

  protected search = '';
  protected roleFilter = 'ALL';
  protected statusFilter = 'ALL';
  protected sortBy = 'createdAt';

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pageData = signal<UserPageResponse | null>(null);
  protected readonly busyUserId = signal<string | null>(null);

  // Single user modal state
  protected readonly singleModalOpen = signal(false);
  protected readonly singleEmail = signal('');
  protected readonly singleRole = signal<UserRole>('LEARNER');
  protected readonly singleSubmitting = signal(false);
  protected readonly singleError = signal<string | null>(null);

  // Bulk modal state
  protected readonly bulkModalOpen = signal(false);
  private nextRowId = 1;
  protected readonly bulkRows = signal<BulkRowDraft[]>([]);
  protected readonly bulkServerValidation = signal<BulkValidationRow[] | null>(null);
  protected readonly bulkValidating = signal(false);
  protected readonly bulkSubmitting = signal(false);
  protected readonly bulkError = signal<string | null>(null);
  protected readonly bulkResult = signal<BulkCreateUsersResponse | null>(null);

  protected readonly bulkValidCount = computed(() => {
    const rows = this.bulkRows();
    const seen = new Set<string>();
    let count = 0;
    const serverRows = this.bulkServerValidation();
    for (let i = 0; i < rows.length; i++) {
      const email = normalizeEmail(rows[i].email);
      if (!isValidEmail(email) || seen.has(email)) continue;
      seen.add(email);
      if (serverRows && serverRows[i] && !serverRows[i].valid) continue;
      count++;
    }
    return count;
  });

  ngOnInit(): void {
    this.loadUsers(0);
  }

  protected loadUsers(page: number): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    const sortDir = this.sortBy === 'createdAt' ? 'desc' : 'asc';
    this.userApi
      .listUsers({
        search: this.search,
        role: this.roleFilter,
        status: this.statusFilter,
        sortBy: this.sortBy,
        sortDir,
        page,
        size: 20,
      })
      .subscribe({
        next: (data) => {
          this.pageData.set(data);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.errorMessage.set(this.extractMessage(err, 'Failed to load user accounts.'));
        },
      });
  }

  protected isSelf(user: TrainerUserView): boolean {
    return this.currentUser.user()?.id === user.id;
  }

  protected roleTone(role: UserRole): 'primary' | 'info' | 'success' {
    switch (role) {
      case 'TRAINER':
        return 'primary';
      case 'DEVELOPER':
        return 'info';
      case 'LEARNER':
        return 'success';
    }
  }

  protected bulkStatusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
    switch (status) {
      case 'CREATED':
        return 'success';
      case 'ALREADY_EXISTS':
        return 'warning';
      case 'INVALID':
      case 'FAILED':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  protected changeRole(user: TrainerUserView, newRole: UserRole): void {
    if (user.role === newRole || this.busyUserId()) return;
    this.busyUserId.set(user.id);
    this.userApi.updateRole(user.id, newRole).subscribe({
      next: (updated) => {
        this.busyUserId.set(null);
        this.notifications.success(`Updated ${updated.username} to ${updated.role}.`);
        this.loadUsers(this.pageData()?.page ?? 0);
      },
      error: (err: unknown) => {
        this.busyUserId.set(null);
        this.notifications.error(this.extractMessage(err, 'Could not update role.'));
        this.loadUsers(this.pageData()?.page ?? 0);
      },
    });
  }

  protected toggleStatus(user: TrainerUserView): void {
    if (this.busyUserId()) return;
    this.busyUserId.set(user.id);
    const nextEnabled = !user.enabled;
    this.userApi.updateStatus(user.id, nextEnabled).subscribe({
      next: (updated) => {
        this.busyUserId.set(null);
        this.notifications.success(
          `${updated.username} is now ${updated.enabled ? 'active' : 'disabled'}.`,
        );
        this.loadUsers(this.pageData()?.page ?? 0);
      },
      error: (err: unknown) => {
        this.busyUserId.set(null);
        this.notifications.error(this.extractMessage(err, 'Could not update account status.'));
      },
    });
  }

  // ---- Single User Modal ----

  protected openSingleModal(): void {
    this.singleEmail.set('');
    this.singleRole.set('LEARNER');
    this.singleError.set(null);
    this.singleModalOpen.set(true);
  }

  protected closeSingleModal(): void {
    this.singleModalOpen.set(false);
  }

  protected isSingleEmailValid(): boolean {
    return isValidEmail(this.singleEmail());
  }

  protected singleUsernamePreview(): string {
    return previewUsernameFromEmail(this.singleEmail());
  }

  protected submitSingleUser(): void {
    if (!this.isSingleEmailValid() || this.singleSubmitting()) return;
    this.singleSubmitting.set(true);
    this.singleError.set(null);

    this.userApi
      .createUser({
        email: normalizeEmail(this.singleEmail()),
        role: this.singleRole(),
      })
      .subscribe({
        next: (created) => {
          this.singleSubmitting.set(false);
          this.singleModalOpen.set(false);
          this.notifications.success(
            `Created user '${created.username}' (${created.role}). Password change required on first login.`,
          );
          this.loadUsers(0);
        },
        error: (err: unknown) => {
          this.singleSubmitting.set(false);
          this.singleError.set(this.extractMessage(err, 'Failed to create user.'));
        },
      });
  }

  // ---- Bulk User Modal ----

  protected openBulkModal(): void {
    this.resetBulkDraft();
    this.bulkModalOpen.set(true);
  }

  protected closeBulkModal(): void {
    this.bulkModalOpen.set(false);
  }

  protected resetBulkDraft(): void {
    this.bulkResult.set(null);
    this.bulkServerValidation.set(null);
    this.bulkError.set(null);
    this.nextRowId = 1;
    this.bulkRows.set([
      { id: this.nextRowId++, email: '', role: 'LEARNER', displayName: '' },
      { id: this.nextRowId++, email: '', role: 'DEVELOPER', displayName: '' },
    ]);
  }

  protected addBulkRow(): void {
    this.bulkServerValidation.set(null);
    this.bulkRows.update((rows) => [
      ...rows,
      { id: this.nextRowId++, email: '', role: 'LEARNER', displayName: '' },
    ]);
  }

  protected removeBulkRow(id: number): void {
    this.bulkServerValidation.set(null);
    this.bulkRows.update((rows) => rows.filter((r) => r.id !== id));
  }

  protected updateBulkRowEmail(id: number, email: string): void {
    this.bulkServerValidation.set(null);
    this.bulkRows.update((rows) => rows.map((r) => (r.id === id ? { ...r, email } : r)));
  }

  protected updateBulkRowRole(id: number, role: UserRole): void {
    this.bulkServerValidation.set(null);
    this.bulkRows.update((rows) => rows.map((r) => (r.id === id ? { ...r, role } : r)));
  }

  protected rowPreviewUsername(id: number, email: string): string {
    const rows = this.bulkRows();
    const index = rows.findIndex((r) => r.id === id);
    const server = this.bulkServerValidation();
    if (server && index >= 0 && server[index]?.generatedUsername) {
      return server[index].generatedUsername;
    }
    return previewUsernameFromEmail(email);
  }

  protected rowValidation(
    index: number,
    email: string,
  ): { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral'; detail: string | null } {
    const normalized = normalizeEmail(email);
    if (!normalized) {
      return { label: 'Pending', tone: 'neutral', detail: null };
    }
    if (!isValidEmail(normalized)) {
      return { label: 'Invalid email', tone: 'danger', detail: 'Enter a valid email address.' };
    }
    const rows = this.bulkRows();
    const duplicateIndex = rows.findIndex((r) => normalizeEmail(r.email) === normalized);
    if (duplicateIndex !== -1 && duplicateIndex < index) {
      return { label: 'Duplicate', tone: 'warning', detail: 'Repeated email in this batch.' };
    }
    const server = this.bulkServerValidation();
    if (server && server[index]) {
      const sv = server[index];
      if (!sv.valid) {
        return {
          label: sv.status === 'ALREADY_EXISTS' ? 'Already exists' : 'Invalid',
          tone: sv.status === 'ALREADY_EXISTS' ? 'warning' : 'danger',
          detail: sv.message,
        };
      }
      if (sv.usernameCollision) {
        return { label: 'Valid (renamed)', tone: 'warning', detail: sv.message };
      }
      return { label: 'Valid', tone: 'success', detail: null };
    }
    return { label: 'Valid', tone: 'success', detail: null };
  }

  protected validateBulk(): void {
    const payload = this.buildBulkPayload();
    if (payload.length === 0 || this.bulkValidating()) return;
    this.bulkValidating.set(true);
    this.bulkError.set(null);

    this.userApi.validateBulk(payload).subscribe({
      next: (resp) => {
        this.bulkValidating.set(false);
        this.bulkServerValidation.set(resp.rows);
      },
      error: (err: unknown) => {
        this.bulkValidating.set(false);
        this.bulkError.set(this.extractMessage(err, 'Batch validation failed.'));
      },
    });
  }

  protected submitBulkUsers(): void {
    const payload = this.buildBulkPayload();
    if (payload.length === 0 || this.bulkSubmitting()) return;
    this.bulkSubmitting.set(true);
    this.bulkError.set(null);

    this.userApi.createUsersBulk(payload).subscribe({
      next: (resp) => {
        this.bulkSubmitting.set(false);
        this.bulkResult.set(resp);
        if (resp.created > 0) {
          this.notifications.success(
            `Created ${resp.created} user account(s).`,
          );
          this.loadUsers(0);
        }
      },
      error: (err: unknown) => {
        this.bulkSubmitting.set(false);
        this.bulkError.set(this.extractMessage(err, 'Batch user creation failed.'));
      },
    });
  }

  private buildBulkPayload(): BulkUserRowRequest[] {
    return this.bulkRows().map((r) => ({
      email: normalizeEmail(r.email),
      role: r.role,
    }));
  }

  private extractMessage(err: unknown, fallback: string): string {
    if (err instanceof FieApiError) return err.message;
    if (err instanceof Error) return err.message;
    return fallback;
  }
}
