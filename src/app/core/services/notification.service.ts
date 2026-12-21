import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly messagesSignal = signal<ToastMessage[]>([]);
  readonly messages = this.messagesSignal.asReadonly();

  success(title: string, message?: string): void {
    this.push('success', title, message, 4500);
  }

  error(title: string, message?: string): void {
    this.push('error', title, message, 7000);
  }

  warning(title: string, message?: string): void {
    this.push('warning', title, message, 6000);
  }

  info(title: string, message?: string): void {
    this.push('info', title, message, 4500);
  }

  dismiss(id: number): void {
    this.messagesSignal.update((list) => list.filter((item) => item.id !== id));
  }

  private push(kind: ToastKind, title: string, message: string | undefined, durationMs: number): void {
    const id = this.nextId++;
    this.messagesSignal.update((list) => [...list, { id, kind, title, message }]);
    if (durationMs > 0) {
      window.setTimeout(() => this.dismiss(id), durationMs);
    }
  }
}
