import { Injectable, signal } from '@angular/core';

export type WorkspaceMode = 'trainer' | 'investigator';

@Injectable({ providedIn: 'root' })
export class WorkspaceModeService {
  private readonly modeSignal = signal<WorkspaceMode>('trainer');
  readonly mode = this.modeSignal.asReadonly();

  setMode(mode: WorkspaceMode): void {
    this.modeSignal.set(mode);
  }

  syncFromUrl(url: string): void {
    if (url.startsWith('/investigations')) {
      this.modeSignal.set('investigator');
    } else if (
      url.startsWith('/dashboard') ||
      url.startsWith('/knowledge-bases') ||
      url.startsWith('/knowledge-configurator') ||
      url.startsWith('/knowledge-explorer')
    ) {
      this.modeSignal.set('trainer');
    }
  }
}
