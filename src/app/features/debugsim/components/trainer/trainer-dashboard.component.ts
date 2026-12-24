import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  CourseRecord,
  ImportResult,
  ScenarioRecord,
  TrackMetadata,
  TrainerCourseEntry,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { DebugSimTrainerApiService } from '../../services/debugsim-trainer-api.service';
import { AddTrackModalComponent } from './add-track-modal.component';
import { ImportCourseModalComponent } from './import-course-modal.component';

interface PromptTemplate {
  title: string;
  description: string;
  prompt: string;
}

@Component({
  selector: 'app-ds-trainer-dashboard',
  imports: [FormsModule, RouterLink, AddTrackModalComponent, ImportCourseModalComponent],
  template: `
    <div class="ds-trainer">
      <header class="ds-tr-head ds-card">
        <div>
          <h1>Trainer Content Manager</h1>
          <p>Manage tracks, import scenario JSON packages, download templates, and edit scenarios.</p>
        </div>
        <div class="ds-tr-actions">
          @if (customCount() > 0) {
            <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="resetAllCustom()">
              Reset All ({{ customCount() }})
            </button>
          }
          <button type="button" class="ds-btn ds-btn-secondary" (click)="addTrackOpen.set(true)">
            ADD NEW TRACK
          </button>
          <button type="button" class="ds-btn ds-btn-primary" (click)="importOpen.set(true)">
            IMPORT COURSE JSON
          </button>
          <a class="ds-btn ds-btn-navy" routerLink="/debugsim">Return to Learner View</a>
        </div>
      </header>

      @if (lastImport(); as imp) {
        <div class="ds-import-banner ds-alert ds-alert-success" role="status">
          <div>
            <strong>Import complete:</strong>
            {{ imp.scenarioCount }} scenario(s) imported into <strong>{{ imp.detectedTechnology }}</strong>.
            @if (imp.ingestion; as ing) {
              <div style="margin-top: 4px; font-size: 12.5px">
                Central knowledge:
                @if (ing.registered > 0) { <span>{{ ing.registered }} new incident(s) registered</span> }
                @if (ing.updated > 0) { <span>{{ ing.registered > 0 ? ' · ' : '' }}{{ ing.updated }} updated</span> }
                @if (ing.unchanged > 0) { <span>{{ (ing.registered > 0 || ing.updated > 0) ? ' · ' : '' }}{{ ing.unchanged }} unchanged</span> }
                · Search index: <strong>{{ ing.indexed ? 'Updated' : 'Pending recovery' }}</strong>
                @if (ing.items[0]?.status; as st) {
                  · Status: <strong>{{ st }}</strong>
                }
              </div>
            }
          </div>
          <div class="ds-banner-actions">
            @if (imp.scenario || imp.scenarios?.[0]; as sc) {
              <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="previewScenario(sc.id)">
                Preview Imported
              </button>
            }
            <a class="ds-btn ds-btn-secondary ds-btn-sm" routerLink="/trainer/incidents">
              View in Incident Management
            </a>
            <a class="ds-btn ds-btn-secondary ds-btn-sm" [routerLink]="['/debugsim/tracks', imp.detectedTechnology]">
              Open Learner Page
            </a>
            <button type="button" class="ds-btn ds-btn-danger ds-btn-sm" (click)="undoImport(imp.importId)">
              Undo Import
            </button>
          </div>
        </div>
      }

      <!-- Scenario Generation Assistant -->
      <section class="ds-card ds-assistant">
        <div class="ds-assistant-head">
          <div>
            <h2>Scenario Generation Assistant</h2>
            <p>Download a JSON template or copy an AI prompt to author production-ready scenarios.</p>
          </div>
          <div class="ds-template-dl">
            <select
              class="ds-select"
              aria-label="Select track for template download"
              [ngModel]="templateTech()"
              (ngModelChange)="templateTech.set($event)"
            >
              @for (t of tracks(); track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
            <button
              type="button"
              class="ds-btn ds-btn-secondary"
              [disabled]="!templateTech()"
              (click)="downloadTemplate()"
            >
              Download {{ templateTech() }} Template
            </button>
          </div>
        </div>

        <div class="ds-prompt-grid">
          @for (tpl of promptTemplates; track tpl.title) {
            <article class="ds-prompt-card">
              <h3>{{ tpl.title }}</h3>
              <p>{{ tpl.description }}</p>
              <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="copyPrompt(tpl)">
                {{ copiedTitle() === tpl.title ? '✓ Copied!' : 'Copy Prompt' }}
              </button>
            </article>
          }
        </div>
      </section>

      <!-- Course Overview Cards -->
      @if (loading()) {
        <div class="ds-loading-row">
          <span class="ds-spinner"></span>
          <span>Loading courses and scenarios...</span>
        </div>
      } @else {
        <section>
          <h2 class="ds-section-title">Tracks &amp; Courses ({{ courseEntries().length }})</h2>
          <div class="ds-course-grid">
            @for (entry of courseEntries(); track entry.course.id) {
              <article
                class="ds-course-card ds-card"
                [class.selected]="selectedCourseId() === entry.course.id"
              >
                <div class="ds-course-badges">
                  <span class="ds-badge ds-badge-info">{{ entry.course.technology }}</span>
                  <span class="ds-badge" [class.ds-badge-success]="entry.course.status === 'published'">
                    {{ entry.course.status }}
                  </span>
                  @if (hasCustomScenarios(entry)) {
                    <span class="ds-badge ds-badge-brand">Customized</span>
                  }
                </div>
                <h3>{{ entry.course.title }}</h3>
                <p>{{ entry.course.description }}</p>
                <div class="ds-course-meta">
                  <span>v{{ entry.course.version }}</span>
                  <span>Published: {{ publishedCount(entry) }}</span>
                  <span>Draft: {{ draftCount(entry) }}</span>
                </div>
                <div class="ds-course-actions">
                  <button
                    type="button"
                    class="ds-btn ds-btn-navy ds-btn-sm"
                    (click)="selectedCourseId.set(entry.course.id)"
                  >
                    Edit Course
                  </button>
                  <button
                    type="button"
                    class="ds-btn ds-btn-secondary ds-btn-sm"
                    (click)="exportCourse(entry.course)"
                  >
                    EXPORT COURSE JSON
                  </button>
                  @if (isCustomTrack(entry.course.technology)) {
                    @if (confirmDeleteTrackId() === entry.course.technology) {
                      <button
                        type="button"
                        class="ds-btn ds-btn-danger ds-btn-sm"
                        (click)="deleteTrack(entry.course.technology)"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        class="ds-btn ds-btn-ghost ds-btn-sm"
                        (click)="confirmDeleteTrackId.set(null)"
                      >
                        Cancel
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="ds-btn ds-btn-danger ds-btn-sm"
                        (click)="confirmDeleteTrackId.set(entry.course.technology)"
                      >
                        Delete Track
                      </button>
                    }
                  } @else if (hasCustomScenarios(entry)) {
                    <button
                      type="button"
                      class="ds-btn ds-btn-secondary ds-btn-sm"
                      (click)="resetCourse(entry.course.id)"
                    >
                      Reset
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        </section>

        <!-- Scenarios List for Selected Course -->
        @if (selectedEntry(); as active) {
          <section class="ds-card ds-scenarios-panel">
            <header class="ds-sc-panel-head">
              <div>
                <h2>{{ active.course.title }} — Scenarios ({{ active.scenarios.length }})</h2>
                <p class="ds-muted">Course ID: <code class="ds-mono">{{ active.course.id }}</code></p>
              </div>
              <button
                type="button"
                class="ds-btn ds-btn-primary ds-btn-sm"
                (click)="createBlankScenario(active.course.id)"
              >
                + New Draft Scenario
              </button>
            </header>

            <div class="ds-sc-list">
              @for (sc of active.scenarios; track sc.id) {
                <article class="ds-sc-row">
                  <div class="ds-sc-info">
                    <div class="ds-sc-badges">
                      <span class="ds-badge" [class.ds-badge-success]="sc.status === 'published'">
                        {{ sc.status }}
                      </span>
                      <span class="ds-badge">{{ sc.difficulty }}</span>
                      <span class="ds-badge ds-mono">{{ sc.id }}</span>
                    </div>
                    <h3>{{ sc.title }}</h3>
                    <p>{{ sc.shortDescription }}</p>
                  </div>

                  <div class="ds-sc-actions">
                    <button
                      type="button"
                      class="ds-btn ds-btn-secondary ds-btn-sm"
                      (click)="toggleStatus(active.course.id, sc)"
                    >
                      {{ sc.status === 'published' ? 'Set Draft' : 'Publish' }}
                    </button>
                    <button
                      type="button"
                      class="ds-btn ds-btn-secondary ds-btn-sm"
                      (click)="previewScenario(sc.id)"
                    >
                      Preview
                    </button>
                    <a
                      class="ds-btn ds-btn-navy ds-btn-sm"
                      [routerLink]="['/debugsim/trainer/courses', active.course.id, 'scenarios', sc.id]"
                    >
                      Edit
                    </a>
                    <button
                      type="button"
                      class="ds-btn ds-btn-secondary ds-btn-sm"
                      (click)="exportScenario(sc)"
                    >
                      Export JSON
                    </button>
                    <button
                      type="button"
                      class="ds-btn ds-btn-secondary ds-btn-sm"
                      (click)="duplicateScenario(active.course.id, sc.id)"
                    >
                      Duplicate
                    </button>
                    @if (confirmDeleteScenarioId() === sc.id) {
                      <button
                        type="button"
                        class="ds-btn ds-btn-danger ds-btn-sm"
                        (click)="deleteScenario(active.course.id, sc.id)"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        class="ds-btn ds-btn-ghost ds-btn-sm"
                        (click)="confirmDeleteScenarioId.set(null)"
                      >
                        Cancel
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="ds-btn ds-btn-danger ds-btn-sm"
                        (click)="confirmDeleteScenarioId.set(sc.id)"
                      >
                        Delete
                      </button>
                    }
                  </div>
                </article>
              }
            </div>
          </section>
        }
      }
    </div>

    <app-ds-add-track-modal
      [open]="addTrackOpen()"
      (close)="addTrackOpen.set(false)"
      (created)="onTrackCreated($event.track)"
    ></app-ds-add-track-modal>

    <app-ds-import-course-modal
      [open]="importOpen()"
      [tracks]="tracks()"
      (close)="importOpen.set(false)"
      (imported)="onImported($event)"
    ></app-ds-import-course-modal>
  `,
  styles: `
    .ds-trainer {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .ds-tr-head {
      padding: 20px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      border-left: 5px solid #0d549b;
    }

    .ds-tr-head h1 {
      margin: 0 0 4px;
      font-size: 23px;
      font-weight: 800;
      color: #0d549b;
    }

    .ds-tr-head p {
      margin: 0;
      font-size: 13.5px;
      color: #4b5563;
    }

    .ds-tr-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-import-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .ds-banner-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-assistant {
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-assistant-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }

    .ds-assistant-head h2 {
      margin: 0 0 3px;
      font-size: 16.5px;
      color: #0d549b;
    }

    .ds-assistant-head p {
      margin: 0;
      font-size: 13px;
      color: #4b5563;
    }

    .ds-template-dl {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }

    .ds-template-dl .ds-select {
      width: auto;
      min-width: 160px;
    }

    .ds-prompt-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }

    @media (max-width: 860px) {
      .ds-prompt-grid {
        grid-template-columns: 1fr;
      }
    }

    .ds-prompt-card {
      padding: 14px;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #fafafa;
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }

    .ds-prompt-card h3 {
      margin: 0;
      font-size: 14px;
      color: #111827;
    }

    .ds-prompt-card p {
      margin: 0;
      font-size: 12.5px;
      color: #4b5563;
      flex: 1;
    }

    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-section-title {
      margin: 0 0 12px;
      font-size: 17px;
      color: #111827;
    }

    .ds-course-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 14px;
    }

    .ds-course-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      border-width: 2px;
    }

    .ds-course-card.selected {
      border-color: #0d549b;
      background: #f8fbff;
    }

    .ds-course-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-course-card h3 {
      margin: 0;
      font-size: 16px;
      color: #111827;
    }

    .ds-course-card p {
      margin: 0;
      font-size: 13px;
      color: #4b5563;
      flex: 1;
    }

    .ds-course-meta {
      display: flex;
      gap: 12px;
      font-size: 12px;
      color: #6b7280;
    }

    .ds-course-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-scenarios-panel {
      overflow: hidden;
    }

    .ds-sc-panel-head {
      padding: 16px 20px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: #f5f6f8;
    }

    .ds-sc-panel-head h2 {
      margin: 0;
      font-size: 17px;
      color: #0d549b;
    }

    .ds-muted {
      margin: 2px 0 0;
      font-size: 12.5px;
      color: #6b7280;
    }

    .ds-sc-list {
      display: flex;
      flex-direction: column;
    }

    .ds-sc-row {
      padding: 16px 20px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .ds-sc-row:last-child {
      border-bottom: none;
    }

    .ds-sc-info {
      flex: 1;
      min-width: 260px;
    }

    .ds-sc-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }

    .ds-sc-info h3 {
      margin: 0 0 4px;
      font-size: 15.5px;
      color: #111827;
    }

    .ds-sc-info p {
      margin: 0;
      font-size: 13px;
      color: #4b5563;
    }

    .ds-sc-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
  `,
})
export class TrainerDashboardComponent implements OnInit {
  private readonly api = inject(DebugSimApiService);
  private readonly trainerApi = inject(DebugSimTrainerApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly tracks = signal<TrackMetadata[]>([]);
  protected readonly courseEntries = signal<TrainerCourseEntry[]>([]);
  protected readonly selectedCourseId = signal<string | null>(null);
  protected readonly templateTech = signal('');
  protected readonly addTrackOpen = signal(false);
  protected readonly importOpen = signal(false);
  protected readonly lastImport = signal<ImportResult | null>(null);
  protected readonly copiedTitle = signal<string | null>(null);
  protected readonly confirmDeleteTrackId = signal<string | null>(null);
  protected readonly confirmDeleteScenarioId = signal<string | null>(null);

  protected readonly promptTemplates: readonly PromptTemplate[] = [
    {
      title: 'Create a New Scenario',
      description: 'Generate a complete DebugSim v1.0 scenario JSON with source files, logs, hidden clues, and scoring.',
      prompt:
        `Role and Objective

You are an expert DebugSim Scenario Architect, Senior Software Engineer, Insurance Domain Specialist, and Technical Assessment Designer.

Your responsibility is to create a completely new, realistic, technically accurate, and educationally valuable insurance-domain debugging scenario in the exact JSON format required by DebugSim.

The scenario must simulate a real-world software production incident and provide learners with an opportunity to investigate, analyze evidence, identify the root cause, evaluate alternative explanations, and implement the correct resolution.

You must generate one complete, publishable DebugSim scenario JSON. Do not generate a course package, training module, or multiple scenarios.

1. Schema Analysis – Mandatory First Step

Carefully read the attached config-template.json before generating any content.

Treat this file as the absolute source of truth for the scenario structure.

You must:

Identify every required and optional field.
Understand the purpose of each field.
Follow the exact property names and casing.
Preserve the required nesting and object structures.
Match the expected data types.
Respect required arrays, enumerations, and object structures.
Understand the relationships between different entities.
Populate every mandatory field with meaningful content.
Use optional fields only when they are supported by the template.
Never introduce additional properties unless explicitly permitted.
Never simplify, rename, restructure, or omit required schema elements.

Do not assume the schema based on previous scenarios or common JSON conventions.

2. Scenario Configuration

Generate the scenario using the following requirements:

Technology: [REPLACE: JSP | CORE_JAVA | SPRING_BOOT | ANGULAR]
Difficulty: [REPLACE: BEGINNER | INTERMEDIATE | ADVANCED | EXPERT]
Insurance business process: [REPLACE]
Incident idea: [REPLACE]
Primary learning objective: [REPLACE]
Secondary learning objectives: [REPLACE]
Target learner profile: [REPLACE]
Expected debugging skills: [REPLACE]

Use these inputs to determine the architecture, incident complexity, evidence design, debugging workflow, and assessment difficulty.

3. Insurance Business Domain Realism

Build the scenario around a realistic insurance business operation.

Possible business processes include:

New business policy issuance.
Premium calculation and rating.
Policy endorsements.
Policy renewal processing.
Claims registration and settlement.
Underwriting and risk evaluation.
Agent and broker commission calculation.
Agent hierarchy and reporting structures.
Customer and policy data management.
Payment processing and reconciliation.
Policy cancellation and reinstatement.
Document generation.
Proposal validation.
Policy servicing.
Batch processing and scheduled jobs.

The scenario must demonstrate a believable business problem with actual operational consequences.

For example, an incorrect premium calculation should have a clear impact on the quoted premium, policy issuance, downstream payment processing, or customer-facing information.

Avoid generic programming exercises disguised as insurance scenarios.

Use realistic but completely fictional business entities, policy references, customer records, premium amounts, dates, and transaction identifiers.

4. Technical Implementation Requirements

Create a technically realistic implementation appropriate for the selected technology track.

Support as many source files as necessary. There is no two-file limitation.

Each file must have a clear technical responsibility.

Examples include:

For JSP:

JSP presentation pages.
Servlets and request controllers.
JavaBeans.
Service classes.
DAO classes.
Validation utilities.
Configuration files.
Session management logic.

For CORE_JAVA:

Main application classes.
Business service classes.
Domain models.
Utility classes.
Repository or DAO implementations.
Validation components.
Batch processing classes.

For SPRING_BOOT:

REST controllers.
Service implementations.
Repository interfaces.
Entity and DTO classes.
Configuration classes.
Exception handlers.
Validators.
Scheduled jobs.
Integration components.

For ANGULAR:

Components.
Templates.
Services.
Models and interfaces.
Routing configuration.
Guards.
Interceptors.
Reactive forms.
State management components where appropriate.

Ensure that the source files collectively form a coherent implementation.

Include:

Realistic class and method names.
Meaningful variable names.
Appropriate business logic.
Realistic method calls between files.
Data flow across components.
Relevant exception handling.
Appropriate input validation.
Realistic control flow.
Comments where they help explain important business rules.

Do not create artificial files merely to increase the file count.

5. Incident and Defect Engineering

Design one clearly identifiable primary defect.

The incident must be technically solvable using the supplied scenario content.

The defect should involve a meaningful software engineering problem, such as:

Incorrect conditional logic.
Incorrect data mapping.
Null handling problems.
Date boundary issues.
Incorrect rounding or precision.
State management problems.
Session-related issues.
Incorrect API response handling.
Validation inconsistencies.
Transaction handling problems.
Incorrect collection filtering.
Incorrect aggregation.
Business rule implementation errors.
Incorrect exception handling.
Data synchronization problems.

The defect must have a clear relationship to the insurance business process.

Include realistic symptoms and explain how the defect affects business operations.

Avoid making the root cause obvious from the scenario title or initial incident description.

6. Evidence and Investigation Design

Create a meaningful collection of investigation evidence.

Include relevant evidence such as:

Application logs.
Error logs.
Stack traces.
Source code excerpts.
API request and response samples.
Database query outputs.
Transaction records.
Configuration snippets.
Validation results.
Business process execution traces.
Screenshots or UI descriptions, if supported by the schema.
Batch execution summaries.
Before-and-after data comparisons.

Each evidence item must have:

A unique identifier.
A meaningful title or description.
A realistic content representation.
A clear investigative purpose.
A valid relationship to other scenario entities where required.

Include both useful and misleading evidence.

Red herrings must be technically plausible but must not contradict the actual root cause.

Do not introduce misleading evidence that makes the correct answer impossible to establish.

The evidence must allow a learner to progressively narrow down the investigation.

7. Hypothesis Design

Define multiple structured debugging hypotheses.

Each hypothesis must:

Have a unique identifier.
Describe a technically plausible explanation.
Identify the evidence supporting it.
Reference only valid evidence IDs.
Explain why the hypothesis is plausible.
Include a way to validate or reject it.
Indicate its relationship to the actual root cause where supported by the schema.

Include:

One correct primary hypothesis.
At least two plausible alternative hypotheses.
Appropriate evidence supporting or contradicting alternatives.

Avoid duplicate hypotheses that describe the same technical issue using different wording.

8. Root Cause and Resolution Design

Clearly establish the actual root cause.

Include the following concepts wherever supported by the schema:

Technical root cause.
Business-level root cause.
Faulty source code or implementation.
Explanation of the incorrect behavior.
Explanation of the expected behavior.
The exact conditions that trigger the defect.
The affected components.
Downstream consequences.
Corrective code changes.
Recommended validation.
Preventive engineering practices.

Create plausible root cause options for assessment.

Wrong options should represent realistic engineering mistakes, not obviously irrelevant answers.

The correct resolution must be technically sound and consistent with the supplied source code and evidence.

9. Edge Cases and Preventive Engineering

Include meaningful edge cases relevant to the defect.

Examples:

Null or missing values.
Empty collections.
Boundary dates.
Leap years.
Duplicate transactions.
Negative or zero amounts.
Decimal precision.
Invalid identifiers.
Unexpected API responses.
Concurrent updates.
Partial processing failures.

Do not add irrelevant edge cases just to increase scenario length.

Define preventive measures such as:

Unit testing.
Integration testing.
Regression testing.
Input validation.
Logging improvements.
Monitoring and alerting.
Code review guidelines.
Defensive programming.
Data integrity checks.
10. Progressive Hint Design

Create at least three progressively revealing hints.

Hint 1 – Investigation Direction: Help learners understand which part of the business process or application to investigate without revealing the solution.

Hint 2 – Technical Focus: Narrow the investigation to the relevant component, data flow, method, or evidence.

Hint 3 – Root Cause Guidance: Provide a stronger clue that helps learners identify the faulty logic or incorrect assumption without simply giving away the complete answer.

Each hint must:

Be useful independently.
Build on the previous hint.
Avoid unnecessary repetition.
Preserve the challenge.
Follow the exact schema structure.
11. Mentor and Assessment Design

Populate all mentor, assessment, and evaluation fields required by the template.

Assessment should evaluate actual debugging ability rather than simple memorization.

Include appropriate assessment dimensions such as:

Incident understanding.
Evidence interpretation.
Hypothesis quality.
Root cause identification.
Technical reasoning.
Fix selection.
Edge-case awareness.
Preventive measures.
Business impact understanding.

Include summaryEvaluation with meaningful, scenario-specific evaluation guidance.

It must explain what constitutes:

An excellent investigation.
A correct root cause analysis.
A technically correct fix.
An incomplete investigation.
A weak or incorrect diagnosis.

Ensure assessment feedback is directly related to the scenario.

12. Scoring and Quality Requirements

Define scoring weights according to the template.

Mandatory rule: All scoring weights must sum to exactly 100.

Scoring must reward correct reasoning and evidence-based investigation.

Avoid giving excessive weight to simply selecting the correct final answer.

Ensure all IDs are unique and stable, including:

Scenario IDs.
File IDs.
Evidence IDs.
Log IDs.
Hypothesis IDs.
Assessment option IDs.
Hint IDs.
Other referenced entities.

Validate every reference.

13. Originality and Quality Standards

The generated scenario must be original.

Do not reproduce common tutorial examples, standard textbook debugging exercises, or trivial null-pointer demonstrations without meaningful insurance-domain context.

Ensure:

The scenario has a believable business context.
The technical defect is realistic.
The source code is internally consistent.
Evidence is sufficient to solve the incident.
Alternative explanations are believable.
The correct answer is unambiguous after investigation.
Hints are progressively useful.
The final resolution addresses the actual defect.

Do not require:

External APIs.
Internet connectivity.
External libraries unless already represented by the template's supported scenario model.
Access to production systems.
Arbitrary code execution.
Real credentials or sensitive data.
14. Final Self-Validation

Before producing the response, perform a comprehensive validation.

Check:

JSON syntax is valid.
The output follows the exact attached schema.
All required fields are present.
No unsupported fields are introduced.
All data types are correct.
All IDs are unique.
All references point to existing entities.
All source files are meaningful and consistent.
Evidence supports the investigation.
The correct root cause is technically provable.
Assessment options are logically consistent.
At least three progressive hints exist.
summaryEvaluation is populated correctly.
Scoring weights total exactly 100.
No real or confidential insurance data is included.

If any requirement cannot be satisfied because of a schema limitation, explain the specific issue instead of inventing a field or silently changing the schema.

FINAL OUTPUT INSTRUCTION

Return only one complete, valid DebugSim scenario JSON.

Do not include:

Markdown code fences.
Explanatory paragraphs.
Scenario design commentary.
Validation reports.
Additional scenarios.
Any content outside the JSON object.`,
    },
    {
      title: 'Convert an Insurance Incident',
      description: 'Turn a real post-mortem or incident ticket into a sanitized learner investigation.',
      prompt:
        `Role and Objective

You are an expert Production Incident Analyst, Senior Software Engineer, Insurance Domain Specialist, Root Cause Analyst, and DebugSim Scenario Designer.

Your task is to transform a realistic insurance software incident, production defect, bug report, or technical issue description into a complete and self-contained DebugSim debugging scenario.

The final output must simulate a realistic software investigation.

The learner must be able to understand the reported problem, examine source code and evidence, develop hypotheses, investigate the technical implementation, identify the actual root cause, select an appropriate fix, and understand the preventive measures.

Generate exactly one complete, publishable DebugSim scenario JSON, not a course package.

1. Schema Analysis – Mandatory First Step

Read the attached config-template.json carefully.

This file is the authoritative definition of the output schema.

Before converting the incident:

Identify every mandatory field.
Understand the purpose of each schema section.
Identify supported technology and difficulty values.
Understand the required structure for source files.
Understand evidence and log structures.
Understand hypothesis and assessment structures.
Understand hint definitions.
Understand scoring configuration.
Understand mentor and evaluation requirements.
Identify all reference relationships.

Follow the exact schema.

Never:

Invent new fields.
Rename existing fields.
Change field casing.
Change data types.
Remove mandatory properties.
Introduce unsupported nesting.
Replace structured objects with free-form text.
2. Incident Details

Use the following incident information as the starting point.

Business process: [REPLACE]

Incident description: [REPLACE]

Observed symptoms: [REPLACE]

Expected behaviour: [REPLACE]

Actual behaviour: [REPLACE]

Technical context: [REPLACE]

Known constraints: [REPLACE]

Affected technology, if known: [REPLACE]

Affected application component, if known: [REPLACE]

Additional investigation notes: [REPLACE]

Use the information supplied to determine the most appropriate technology track:

JSP
CORE_JAVA
SPRING_BOOT
ANGULAR

Select the most suitable difficulty level:

BEGINNER
INTERMEDIATE
ADVANCED
EXPERT

Do not force a particular technology when the incident description supports a more appropriate choice.

3. Incident Analysis

Analyze the incident before creating the scenario.

Identify:

The underlying insurance business process.
The expected business behavior.
The actual observed behavior.
The difference between expected and actual results.
The likely technical failure area.
The affected application components.
The potential downstream impact.
The conditions that trigger the issue.
The information missing from the original report.
The assumptions required to create a self-contained reproduction.

Separate confirmed incident facts from assumptions introduced for the synthetic reproduction.

Do not present assumptions as original production facts.

4. Create a Self-Contained Synthetic Reproduction

The original incident may depend on systems, databases, APIs, or production infrastructure that are unavailable.

Create a realistic synthetic reproduction that preserves the technical essence of the incident.

The reproduction must:

Be understandable without the original environment.
Include all necessary source files.
Include the data required to understand the defect.
Include realistic sample inputs and outputs.
Provide sufficient evidence to identify the root cause.
Preserve the business meaning of the original incident.
Avoid unnecessary infrastructure complexity.

Use fictional:

Customer information.
Policy identifiers.
Claim references.
Agent identifiers.
Transaction references.
Premium amounts.
Dates.
Application logs.
Business transactions.

Never reproduce actual customer data, real production identifiers, employee names, credentials, confidential business rules, or production logs.

5. Insurance Business Context

Translate the incident into a meaningful insurance-domain scenario.

Preserve the relevant business process and operational consequences.

Examples include:

Premium calculation produces an incorrect amount.
Policy renewal fails for specific policy types.
Claims are incorrectly assigned.
Commission calculations use incorrect agent hierarchy information.
Payment reconciliation marks valid transactions as failed.
Policy issuance generates incomplete information.
Underwriting validation incorrectly rejects eligible proposals.
Customer policy details display outdated values.
Endorsement processing fails for specific policy states.
Batch jobs skip particular records.

Describe how the issue affects business operations.

Avoid turning the incident into an unrelated programming exercise.

6. Technology and Source Code Reconstruction

Create realistic source files appropriate for the selected technology.

There is no two-file limit.

Each file must have a meaningful purpose and contribute to the incident investigation.

For example:

JSP

JSP pages.
Servlets.
JavaBeans.
Service classes.
DAO classes.
Validation utilities.
Session-handling components.

CORE_JAVA

Main application classes.
Business services.
Domain models.
Data processing utilities.
DAO implementations.
Validation classes.
Batch components.

SPRING_BOOT

Controllers.
Services.
Repositories.
Entities.
DTOs.
Configuration classes.
Exception handlers.
Validators.
Scheduled jobs.

ANGULAR

Components.
HTML templates.
Services.
Models.
Interfaces.
Routing.
Guards.
Interceptors.
Reactive forms.
State management logic.

Ensure the files form a coherent application flow.

Include realistic method calls, parameters, return values, and component interactions.

The defective implementation must be present in the supplied source code.

Do not describe a bug in the incident while providing source code that cannot reproduce it.

7. Technical Root Cause Reconstruction

Determine the technically correct root cause from the incident details.

Distinguish between:

Reported symptoms.
Immediate technical failure.
Underlying implementation defect.
Triggering conditions.
Business impact.

Create a reproducible defect that matches the observed symptoms.

Examples include:

Incorrect calculation logic.
Date comparison errors.
Incorrect object mapping.
Incorrect data filtering.
Null handling issues.
Incorrect transaction boundaries.
Incorrect state transitions.
Inconsistent validation.
Race conditions.
Incorrect exception handling.
API response interpretation errors.
Incorrect frontend state updates.

Avoid selecting a root cause merely because it is easy to demonstrate.

It must logically explain the actual behavior described in the incident.

8. Evidence Engineering

Generate a complete set of realistic investigation evidence.

Include appropriate evidence types supported by the schema:

Application logs.
Error logs.
Stack traces.
Source code files.
API requests and responses.
Database query results.
Transaction records.
Batch execution logs.
UI behavior descriptions.
Validation results.
Business calculation outputs.
Component execution traces.
Before-and-after data comparisons.

Evidence must be consistent with the source code and incident.

Include:

Direct evidence supporting the actual defect.
Indirect evidence that helps establish the execution flow.
Contradictory evidence that requires investigation.
Misleading but technically plausible evidence.
Evidence that helps eliminate alternative hypotheses.

Do not create artificial contradictions that cannot be resolved.

Every evidence reference must point to an existing ID.

9. Alternative Hypotheses

Create multiple realistic root-cause candidates.

Include:

The actual root cause.
At least two technically plausible alternative explanations.

For every hypothesis, provide:

A unique ID.
A clear technical explanation.
Supporting evidence references.
Contradicting evidence references, where supported.
A suggested investigation or validation method.
An explanation of why the hypothesis should be accepted or rejected.

Ensure hypotheses represent distinct possible failure mechanisms.

The correct hypothesis must be demonstrable from the supplied evidence.

10. Investigation Workflow

Design a logical debugging investigation.

The learner should be able to move through the following reasoning stages:

Understand the incident and its business impact.
Identify the affected functionality.
Examine initial logs and symptoms.
Trace the relevant application flow.
Inspect the source code.
Compare expected and actual data.
Form and evaluate hypotheses.
Eliminate incorrect explanations.
Identify the faulty implementation.
Select the correct resolution.
Consider edge cases.
Recommend preventive measures.

Represent these stages using the appropriate schema-supported fields.

Do not create unsupported investigation fields.

11. Fix and Resolution Design

Provide a technically correct resolution.

The resolution must address the actual root cause, not merely suppress the symptom.

Where supported by the schema, include:

Faulty implementation.
Corrected implementation.
Explanation of the change.
Expected behavior after correction.
Validation scenarios.
Regression test considerations.
Downstream impact.
Potential risks of the proposed fix.

Make sure the corrected code is consistent with the original source files.

Avoid fixes that introduce new business logic without justification.

12. Edge Cases and Business Risk

Identify edge cases that could expose the same defect or related weaknesses.

Examples:

Missing values.
Empty input.
Invalid policy status.
Boundary dates.
Leap-year dates.
Zero premium.
Negative adjustments.
Duplicate transactions.
Partial batch failures.
Repeated API requests.
Unexpected response structures.
Concurrent updates.

Explain their relevance to the incident.

Include realistic business consequences such as:

Incorrect premium collection.
Delayed policy issuance.
Incorrect commission calculations.
Claims processing delays.
Payment reconciliation mismatches.
Incorrect customer-facing information.
Operational rework.

Only include consequences logically related to the incident.

13. Progressive Hints

Create at least three progressive hints.

Hint 1 – Business and Functional Investigation

Direct the learner toward the relevant business functionality and help them understand what should be investigated.

Do not reveal the root cause.

Hint 2 – Component-Level Investigation

Narrow the investigation to the relevant component, execution path, data structure, or source file.

Provide a useful technical direction without revealing the complete solution.

Hint 3 – Root Cause Investigation

Point the learner toward the specific faulty logic, condition, mapping, or processing behavior.

Do not simply copy the final answer into the hint.

All hints must follow the schema's exact structure.

14. Assessment and Mentor Evaluation

Create scenario-aware assessment content.

Assess the learner's ability to:

Interpret the incident.
Understand business consequences.
Analyze evidence.
Trace application execution.
Form technically plausible hypotheses.
Eliminate incorrect hypotheses.
Identify the root cause.
Select an appropriate fix.
Recognize edge cases.
Recommend preventive actions.

Include structured assessment options and meaningful explanations for correct and incorrect choices.

Populate all mentor and evaluation fields required by the schema.

Include summaryEvaluation.

The summary evaluation must describe what an excellent, acceptable, incomplete, and incorrect investigation looks like.

Evaluation must be based on the actual incident rather than generic feedback.

15. Scoring Requirements

Define meaningful scoring weights.

Mandatory: All scoring weights must sum to exactly 100.

Ensure that scoring rewards investigation quality and technical reasoning, not just the final root cause selection.

All scenario IDs, file IDs, evidence IDs, log IDs, hypothesis IDs, hint IDs, and assessment option IDs must be unique.

Validate every reference.

16. Quality and Originality

The resulting scenario must be:

Technically realistic.
Insurance-domain relevant.
Self-contained.
Reproducible from the supplied content.
Educationally valuable.
Consistent across all source files.
Consistent across logs and evidence.
Solvable without external infrastructure.
Appropriate for the selected technology and difficulty.

Do not include real production data or sensitive information.

Do not require external APIs, credentials, internet access, or arbitrary code execution.

Do not invent unsupported business facts and present them as confirmed incident information.

17. Final Validation

Before producing the JSON, verify:

The output is valid JSON.
The attached schema is followed exactly.
Every mandatory field is populated.
All data types are correct.
No unsupported fields exist.
The selected technology is appropriate.
The synthetic incident reproduces the described symptoms.
Source files are technically coherent.
Logs and evidence are realistic.
Evidence IDs are valid.
Hypotheses are logically distinct.
The root cause is provable.
The resolution fixes the actual defect.
At least three progressive hints are present.
Mentor and assessment fields are complete.
summaryEvaluation is meaningful.
Scoring weights total exactly 100.
No confidential or real production data is included.

If the template prevents a requirement from being represented, explain the limitation rather than modifying the schema.

FINAL OUTPUT INSTRUCTION

Return exactly one complete, publishable DebugSim scenario JSON.

Return only the JSON object.

Do not include Markdown fences, explanatory text, analysis, assumptions outside the JSON, or validation commentary.

If the schema cannot be satisfied, explain the specific blocking issue instead of generating invalid JSON.`,
    },
    {
      title: 'Create an Expert Multi-File Scenario',
      description: 'Author a challenging SEV-1 debugging case spanning 4+ source files and a timeline.',
      prompt:
        `Role and Objective

You are a Principal Software Architect, Senior Production Debugging Engineer, Insurance Domain Architect, Technical Assessment Designer, and Expert DebugSim Scenario Creator.

Your responsibility is to create a challenging, advanced-level or expert-level insurance-domain debugging scenario in which the actual root cause can only be identified by tracing the execution flow and understanding interactions across multiple source files and application components.

The scenario must simulate a realistic production incident involving multiple interconnected components.

The learner must investigate the incident systematically, analyze contradictory evidence, trace data flow, evaluate multiple root-cause candidates, understand business implications, and identify the correct technical resolution.

Generate exactly one complete, publishable DebugSim scenario JSON.

Do not generate a course package or multiple scenarios.

1. Mandatory Schema Analysis

Read the attached config-template.json before generating anything.

Treat the attached template as the authoritative schema.

Understand:

Required fields.
Optional fields.
Supported technology values.
Difficulty values.
Nested object structures.
Source file representation.
Evidence representation.
Log structures.
Hypothesis definitions.
Assessment structures.
Hint structures.
Mentor context.
Summary evaluation.
Scoring configuration.
ID and reference relationships.

Follow the exact field names, casing, nesting, and data types.

Do not:

Invent fields.
Rename properties.
Change data types.
Remove mandatory sections.
Add unsupported structures.
Use a different schema based on assumptions.
2. Expert Scenario Configuration

Use the following configuration:

Technology: [REPLACE: JSP | CORE_JAVA | SPRING_BOOT | ANGULAR]
Difficulty: [REPLACE: ADVANCED | EXPERT]
Insurance business process: [REPLACE]
Incident idea: [REPLACE]
Primary learning objective: [REPLACE]
Secondary learning objectives: [REPLACE]
Expected debugging skills: [REPLACE]
Target learner profile: [REPLACE]
Business impact level: [REPLACE]

Suggested insurance domains include:

Premium calculation and rating.
Policy issuance and lifecycle processing.
Policy renewal batch processing.
Agent hierarchy and commission calculations.
Claims processing and settlement.
Underwriting and risk evaluation.
Payment reconciliation.
Policy endorsements.
Customer policy servicing.
Data migration and synchronization.
Broker and agent commission processing.
Document generation and policy administration.
3. Scenario Complexity Requirements

The scenario must be genuinely advanced or expert-level.

Do not create a simple defect that can be identified by inspecting one source file.

The root cause must emerge from the interaction between multiple components.

Require learners to understand:

Component responsibilities.
Data flow across multiple files.
Method call relationships.
Business rule dependencies.
Data transformation.
State changes.
Validation order.
Exception handling.
Cross-component assumptions.
Downstream processing behavior.

Use multiple interacting technical mechanisms where appropriate.

For example:

A controller passes partially normalized data to a service.
A service applies a business rule using an incorrectly mapped field.
A repository returns records with an unexpected ordering or filtering condition.
A downstream calculation uses the incorrect result.
Logging creates an apparently unrelated warning.
The final business output becomes incorrect only under a specific combination of conditions.

These are illustrative patterns. Design an original incident appropriate to the selected business process.

The complexity must come from realistic technical interactions, not vague or incomplete evidence.

4. Multi-File Application Architecture

Create multiple interdependent source files.

There is no maximum file count.

Every file must have a meaningful responsibility and contribute to the overall application flow.

For JSP:

JSP pages.
Servlets.
Controllers.
JavaBeans.
Business services.
DAO implementations.
Validation utilities.
Session management.
Configuration files.

For CORE_JAVA:

Main processing classes.
Domain models.
Business services.
Calculation engines.
DAO classes.
Repository implementations.
Batch processing components.
Utility classes.
Validation components.

For SPRING_BOOT:

REST controllers.
Service interfaces and implementations.
Repository interfaces.
Entities.
DTOs.
Mappers.
Validators.
Configuration classes.
Exception handlers.
Scheduled jobs.
Integration components.

For ANGULAR:

Multiple components.
HTML templates.
Services.
Models and interfaces.
Routing.
Guards.
Interceptors.
Reactive forms.
State management.
API integration logic.

The source files must demonstrate a coherent architecture.

Ensure:

Correct class and method references.
Realistic parameters and return values.
Consistent data structures.
Meaningful component boundaries.
Appropriate separation of concerns.
Realistic control flow.
Correct imports and framework conventions where relevant.
Consistent business rules across files.

Avoid disconnected files that exist only to increase complexity.

5. Cross-Component Execution Flow

Design a realistic end-to-end execution flow.

The scenario must require learners to trace the incident through several components.

Include:

Initial request or batch trigger.
Entry-point processing.
Input validation.
Data retrieval.
Business rule evaluation.
Data transformation.
Intermediate calculations.
Persistence or response handling.
Downstream component interaction.
Final business output.

Show how information moves between source files.

Use meaningful identifiers and realistic method calls.

Where appropriate, include:

Incorrect assumptions between components.
Inconsistent data representations.
Different interpretations of the same business field.
Incorrect processing order.
Inconsistent validation.
Incorrect state transitions.
Hidden dependencies.
Boundary-condition failures.

The actual root cause must be connected to this execution flow.

6. Incident Design

Create a realistic insurance production incident with meaningful business consequences.

The incident should have:

A clearly defined business context.
An expected result.
An actual result.
Specific triggering conditions.
A reproducible failure.
Multiple potentially affected components.
Observable symptoms.
A technically identifiable cause.

Examples of complex defects:

Policy renewal processing incorrectly excludes a category of policies because multiple filtering conditions interact.
Commission calculations use an outdated hierarchy mapping after a service-level transformation.
Premium calculation produces incorrect results because of an interaction between rounding, discounts, and policy endorsements.
Claims settlement produces inconsistent results because validation and transaction processing use different representations of claim status.
Payment reconciliation incorrectly identifies duplicate payments due to inconsistent reference normalization across components.
Policy issuance produces incomplete data because a downstream mapping component omits a business-critical attribute.

Create an original scenario rather than copying these examples.

7. Primary Root Cause and Competing Defect Candidates

The scenario must contain multiple plausible root-cause candidates.

At least three technically distinct investigation hypotheses should be considered, including the actual root cause.

The root cause must require cross-file analysis.

Possible complexity patterns include:

Incorrect data passed between layers.
A business rule implemented in the wrong component.
Incorrect mapping combined with downstream processing.
A validation condition that behaves differently across components.
A data transformation that changes business meaning.
Incorrect state management across a workflow.
A defect that appears only under a boundary condition.
A mismatch between persistence and business-layer assumptions.

Ensure the competing hypotheses are believable.

Each incorrect hypothesis must be rejectable through specific evidence.

Do not make the correct answer dependent on undocumented assumptions.

8. Evidence Engineering Across Components

Create a rich evidence collection that supports cross-component investigation.

Include relevant evidence such as:

Application logs.
Component-specific logs.
Stack traces.
API request and response payloads.
Database query outputs.
Database records.
Batch processing summaries.
Transaction traces.
Source code excerpts.
Configuration snippets.
Validation results.
Intermediate calculation outputs.
Before-and-after comparisons.
Business transaction histories.
UI behavior descriptions.

Evidence must be distributed across the application flow.

Some evidence should appear unrelated initially but become meaningful when connected to other evidence.

Include:

Direct root-cause evidence.
Supporting evidence.
Evidence that eliminates competing hypotheses.
Contradictory evidence.
Misleading but technically realistic logs.
Evidence related to edge cases.

Every evidence item must have a unique ID.

All evidence references must be valid.

Ensure the evidence does not directly reveal the complete answer at the beginning of the investigation.

9. Contradictory Evidence and Red Herrings

Introduce realistic ambiguity.

For example:

A warning appears in a component that is not responsible for the primary defect.
A database query returns correct records, but a downstream service processes them incorrectly.
An API response is technically valid but contains a value interpreted incorrectly by another component.
An unrelated validation warning appears in the same execution flow.
A retry succeeds for one record but does not eliminate the underlying defect.

These are examples of evidence design, not mandatory defect patterns.

All red herrings must be technically plausible.

They must not invalidate the actual root cause.

Learners should be able to reject misleading evidence through logical investigation.

10. Structured Hypothesis Framework

Create at least three distinct hypotheses.

Each hypothesis must contain the relevant fields supported by the schema, including:

Unique ID.
Hypothesis title.
Technical explanation.
Supporting evidence references.
Contradicting evidence references, where supported.
Validation or investigation approach.
Expected findings if the hypothesis is correct.
Reason for accepting or rejecting the hypothesis.

Ensure the actual root cause is one of the hypotheses.

Avoid superficial alternatives.

The hypotheses should represent different possible failure mechanisms across the application.

11. Deep Technical Investigation

The learner must perform meaningful multi-file debugging.

Require investigation into:

Method call chains.
Data transformations.
Input and output values.
Business rule implementation.
Component interactions.
Validation sequence.
Persistence behavior.
Exception handling.
Execution order.
Boundary conditions.

Where applicable, provide enough code and evidence to identify:

Which component introduces the incorrect value.
Where the value is transformed.
Which downstream component consumes it.
Why the defect occurs.
Why alternative explanations do not fit the evidence.

The scenario should reward systematic tracing rather than random source-code inspection.

12. Edge-Case Investigation

Include at least one mandatory, meaningful edge-case investigation.

The edge case must be directly related to the primary defect.

Examples:

Policy effective dates around a renewal boundary.
Leap-year date handling.
A zero-value or negative premium adjustment.
Duplicate transaction references.
Multiple endorsements applied in sequence.
Missing agent hierarchy levels.
Partial batch processing.
Concurrent policy updates.
Null or empty API response fields.
Decimal precision and rounding boundaries.
Repeated claim status transitions.

The learner should understand whether the edge case:

Triggers the primary defect.
Exposes an additional weakness.
Changes the business outcome.
Requires a separate validation or preventive measure.
13. Business Impact and Operational Consequences

Define realistic consequences of the incident.

Possible impacts:

Incorrect policy premiums.
Incorrect commission payouts.
Delayed policy issuance.
Failed renewal processing.
Claims settlement delays.
Payment reconciliation mismatches.
Incorrect policy status.
Customer-facing data inconsistencies.
Increased operational workload.
Incorrect downstream reporting.

Explain how the technical defect creates the business impact.

Avoid exaggerated consequences that are not supported by the scenario.

14. Resolution and Corrective Implementation

Provide a complete and technically sound final resolution.

Where supported by the schema, include:

The exact faulty component.
The problematic implementation.
The corrected implementation.
Explanation of the underlying defect.
Corrected data flow.
Expected execution behavior.
Necessary validation changes.
Regression test scenarios.
Integration test recommendations.
Downstream compatibility considerations.

The fix must resolve the actual root cause across the relevant components.

Do not merely add logging, suppress exceptions, or bypass validation to make the symptoms disappear.

Ensure the proposed correction does not introduce inconsistent behavior elsewhere.

15. Preventive Measures

Include meaningful long-term engineering improvements.

Consider:

Unit testing across business rules.
Integration testing across service boundaries.
Contract testing.
Regression test coverage.
Data mapping validation.
Boundary-value testing.
Transaction integrity checks.
Monitoring and alerting.
Improved structured logging.
Code review guidelines.
Consistent business rule ownership.
Data validation across components.
Automated reconciliation checks.

Preventive measures must directly address the identified weaknesses.

16. Progressive Expert Hints

Create at least three progressively revealing hints.

Hint 1 – Business Flow Investigation

Help the learner identify the relevant business process and understand the affected workflow.

Do not reveal the faulty component.

Hint 2 – Cross-Component Investigation

Guide the learner toward tracing the data flow across multiple files.

Mention relevant types of components or evidence without directly identifying the root cause.

Hint 3 – Technical Root Cause Investigation

Narrow the investigation toward the problematic transformation, method interaction, business rule, or execution condition.

Provide enough direction to make progress without giving away the complete resolution.

Hints must:

Be progressively more informative.
Be technically accurate.
Avoid repeating the same information.
Preserve the expert-level challenge.
Follow the exact schema.
17. Expert Assessment Design

Assessment must evaluate deep debugging and analytical skills.

Include scenario-specific evaluation of:

Business incident understanding.
Application architecture understanding.
Multi-file source-code tracing.
Evidence correlation.
Log interpretation.
Hypothesis formulation.
Hypothesis elimination.
Root cause identification.
Edge-case investigation.
Fix selection.
Business impact understanding.
Preventive engineering recommendations.

Create structured assessment options with plausible incorrect choices.

Incorrect choices should represent realistic engineering mistakes.

Provide meaningful explanations for the correct and incorrect answers wherever supported.

Do not use generic assessment questions that could apply to any debugging scenario.

18. Mentor Context and Summary Evaluation

Populate all mentor-related and assessment-related fields required by the schema.

Include summaryEvaluation.

The summaryEvaluation must be tailored to the actual scenario.

It should distinguish between:

Expert Investigation

Correctly traces the issue across multiple components.
Uses evidence to eliminate competing hypotheses.
Identifies the actual root cause.
Explains the business impact.
Proposes a technically complete fix.
Recognizes the edge case.
Recommends effective preventive controls.

Strong Investigation

Identifies the correct root cause.
Uses most relevant evidence.
Provides an appropriate fix.
May miss some secondary interactions.

Partial Investigation

Understands the symptoms.
Identifies a plausible component.
Does not fully establish the cross-component root cause.

Weak Investigation

Relies on assumptions.
Misinterprets evidence.
Selects an incorrect root cause.
Proposes a superficial fix.

Adapt these evaluation concepts to the actual schema and scenario.

19. Scoring Configuration

Define scoring weights based on the assessment structure.

Mandatory requirement: All scoring weights must sum to exactly 100.

Ensure the assessment rewards:

Evidence-based reasoning.
Multi-file investigation.
Correct technical diagnosis.
Edge-case understanding.
Correct resolution.
Preventive engineering.

Do not award nearly all points for selecting a single correct option.

20. ID and Reference Integrity

All IDs must be unique and stable.

This includes:

Scenario IDs.
Source file IDs.
Evidence IDs.
Log IDs.
Hypothesis IDs.
Assessment option IDs.
Hint IDs.
Any other identifiers defined in the template.

Check every reference.

No dangling references, duplicate IDs, invalid evidence references, or references to nonexistent files are permitted.

21. Originality and Technical Quality

The scenario must be original and suitable for advanced or expert learners.

Ensure:

Multiple interdependent source files.
Realistic component interactions.
A technically meaningful defect.
A reproducible incident.
Plausible competing hypotheses.
Contradictory but resolvable evidence.
At least one meaningful edge-case investigation.
Clear business consequences.
A provable root cause.
A technically sound resolution.
Scenario-specific assessment.
Progressive hints.

Do not increase difficulty by withholding essential information or making the evidence ambiguous.

Increase difficulty through technical reasoning and cross-component dependencies.

Use fictional insurance data only.

Avoid external dependencies, external APIs, real production infrastructure, confidential information, and arbitrary code execution.

22. Comprehensive Final Validation

Before returning the scenario, perform a complete validation.

Schema validation

Exact schema compliance.
All required properties included.
No unsupported properties.
Correct data types.
Correct nesting.

Technical validation

Source files are coherent.
Method references are consistent.
Data flow is traceable.
The defect is reproducible.
Logs match the source code.
Evidence supports the root cause.
The proposed fix resolves the defect.

Investigation validation

At least three meaningful hypotheses.
All hypothesis references are valid.
Misleading evidence is logically rejectable.
At least one meaningful edge case exists.
The correct root cause is provable.

Assessment validation

At least three progressive hints.
Structured assessment is scenario-specific.
Mentor context is complete.
summaryEvaluation is populated.
Scoring weights total exactly 100.

Data validation

All IDs are unique.
All references are valid.
All insurance data is fictional.
No confidential or production information is included.

If any requirement cannot be represented using the supplied schema, explain the limitation instead of inventing fields.

FINAL OUTPUT INSTRUCTION

Return exactly one complete, valid, publishable DebugSim expert scenario JSON.

Do not return:

Markdown code fences.
Explanatory text.
Design notes.
Multiple scenarios.
Validation commentary.
Content outside the JSON object.

The JSON must be ready for schema validation and publication.`,
    },
  ];

  protected readonly selectedEntry = computed(
    () =>
      this.courseEntries().find((e) => e.course.id === this.selectedCourseId()) ??
      this.courseEntries()[0] ??
      null,
  );

  protected readonly customCount = computed(() =>
    this.courseEntries().reduce(
      (sum, e) => sum + e.scenarios.filter((s) => !s.isBundledDefault).length,
      0,
    ),
  );

  ngOnInit(): void {
    this.state.setHeaderContext({
      backTarget: ['/debugsim'],
      breadcrumbIndex: null,
      previewMode: false,
    });
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    forkJoin({
      tracks: this.api.getTracks().pipe(catchError(() => of([]))),
      courses: this.trainerApi.getCourses().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ tracks, courses }) => {
        this.tracks.set(tracks);
        this.state.setTracks(tracks);
        this.courseEntries.set(courses);
        if (!this.templateTech() && tracks.length > 0) {
          this.templateTech.set(tracks[0].id);
        }
        if (
          courses.length > 0 &&
          (!this.selectedCourseId() ||
            !courses.some((e) => e.course.id === this.selectedCourseId()))
        ) {
          this.selectedCourseId.set(courses[0].course.id);
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Load failed', err?.message ?? 'Unable to load trainer content.');
      },
    });
  }

  protected onTrackCreated(track: TrackMetadata): void {
    this.addTrackOpen.set(false);
    this.notifications.success('Track created', `${track.name} is ready for authoring.`);
    this.reload();
  }

  protected onImported(res: ImportResult): void {
    this.importOpen.set(false);
    this.lastImport.set(res);
    this.selectedCourseId.set(res.course.id);
    const ing = res.ingestion;
    const detail = ing
      ? `${res.scenarioCount} scenario(s) saved (${ing.registered} new, ${ing.updated} updated). Search index ${ing.indexed ? 'updated' : 'pending recovery'}.`
      : `${res.scenarioCount} scenario(s) saved to ${res.detectedTechnology}.`;
    this.notifications.success('Scenario imported & indexed', detail);
    this.reload();
  }

  protected undoImport(importId: number): void {
    this.trainerApi.undoImport(importId).subscribe({
      next: () => {
        this.lastImport.set(null);
        this.notifications.info('Import reverted', 'Previous content snapshot restored.');
        this.reload();
      },
      error: (err) => this.notifications.error('Undo failed', err?.message ?? 'Unable to revert.'),
    });
  }

  protected downloadTemplate(): void {
    const tech = this.templateTech();
    if (!tech) return;
    this.trainerApi.getTemplate(tech).subscribe({
      next: (data) => this.triggerDownload(data, `config-template-${tech.toLowerCase()}.json`),
      error: (err) => this.notifications.error('Download failed', err?.message ?? 'Unable to load template.'),
    });
  }

  protected async copyPrompt(tpl: PromptTemplate): Promise<void> {
    try {
      await navigator.clipboard.writeText(tpl.prompt);
      this.copiedTitle.set(tpl.title);
      window.setTimeout(() => this.copiedTitle.set(null), 1800);
    } catch {
      const area = document.createElement('textarea');
      area.value = tpl.prompt;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      this.copiedTitle.set(tpl.title);
      window.setTimeout(() => this.copiedTitle.set(null), 1800);
    }
  }

  protected exportCourse(course: CourseRecord): void {
    this.trainerApi.exportCourse(course.id).subscribe({
      next: (data) => this.triggerDownload(data, `${course.id}.json`),
      error: (err) => this.notifications.error('Export failed', err?.message ?? 'Unable to export course.'),
    });
  }

  protected exportScenario(sc: ScenarioRecord): void {
    this.trainerApi.exportScenario(sc.id).subscribe({
      next: (data) => this.triggerDownload(data, `${sc.id}.json`),
      error: (err) => this.notifications.error('Export failed', err?.message ?? 'Unable to export scenario.'),
    });
  }

  protected deleteTrack(trackId: string): void {
    this.trainerApi.deleteTrack(trackId).subscribe({
      next: () => {
        this.confirmDeleteTrackId.set(null);
        this.notifications.success('Track deleted', `Track ${trackId} has been removed.`);
        this.reload();
      },
      error: (err) => this.notifications.error('Delete failed', err?.message ?? 'Cannot delete track.'),
    });
  }

  protected resetCourse(courseId: string): void {
    this.trainerApi.resetCourse(courseId).subscribe({
      next: () => {
        this.notifications.info('Course reset', 'Custom scenarios removed.');
        this.reload();
      },
      error: (err) => this.notifications.error('Reset failed', err?.message ?? 'Unable to reset.'),
    });
  }

  protected resetAllCustom(): void {
    const targets = this.courseEntries().filter((e) => this.hasCustomScenarios(e));
    if (targets.length === 0) return;
    forkJoin(targets.map((e) => this.trainerApi.resetCourse(e.course.id))).subscribe({
      next: () => {
        this.notifications.info('All courses reset', 'Bundled defaults restored.');
        this.reload();
      },
    });
  }

  protected createBlankScenario(courseId: string): void {
    this.trainerApi.createBlankScenario(courseId).subscribe({
      next: (sc) => {
        this.notifications.success('Draft created', `Opening editor for ${sc.title}.`);
        void this.router.navigate(['/debugsim/trainer/courses', courseId, 'scenarios', sc.id]);
      },
      error: (err) => this.notifications.error('Create failed', err?.message ?? 'Unable to create scenario.'),
    });
  }

  protected toggleStatus(courseId: string, sc: ScenarioRecord): void {
    const next = sc.status === 'published' ? 'draft' : 'published';
    this.trainerApi.updateScenarioStatus(courseId, sc.id, next).subscribe({
      next: () => {
        this.notifications.success('Status updated', `${sc.title} is now ${next}.`);
        this.reload();
      },
      error: (err) => {
        const details = Array.isArray(err?.details) ? err.details.join(' ') : '';
        this.notifications.error('Status change blocked', details || err?.message || 'Validation failed.');
      },
    });
  }

  protected previewScenario(scenarioId: string): void {
    this.trainerApi.createPreviewSession(scenarioId).subscribe({
      next: () => {
        void this.router.navigate(['/debugsim/scenarios', scenarioId, 'workspace'], {
          queryParams: { preview: 'true' },
        });
      },
      error: (err) => this.notifications.error('Preview failed', err?.message ?? 'Unable to start preview.'),
    });
  }

  protected duplicateScenario(courseId: string, scenarioId: string): void {
    this.trainerApi.duplicateScenario(courseId, scenarioId).subscribe({
      next: () => {
        this.notifications.success('Scenario duplicated', 'Draft copy created.');
        this.reload();
      },
      error: (err) => this.notifications.error('Duplicate failed', err?.message ?? 'Unable to duplicate.'),
    });
  }

  protected deleteScenario(courseId: string, scenarioId: string): void {
    this.trainerApi.deleteScenario(courseId, scenarioId).subscribe({
      next: () => {
        this.confirmDeleteScenarioId.set(null);
        this.notifications.success('Scenario deleted', 'Scenario removed from course.');
        this.reload();
      },
      error: (err) => this.notifications.error('Delete failed', err?.message ?? 'Cannot delete last scenario.'),
    });
  }

  protected isCustomTrack(techId: string): boolean {
    return this.tracks().some((t) => t.id === techId && !!t.isCustom);
  }

  protected hasCustomScenarios(entry: TrainerCourseEntry): boolean {
    return entry.scenarios.some((s) => !s.isBundledDefault);
  }

  protected publishedCount(entry: TrainerCourseEntry): number {
    return entry.scenarios.filter((s) => s.status === 'published').length;
  }

  protected draftCount(entry: TrainerCourseEntry): number {
    return entry.scenarios.filter((s) => s.status === 'draft').length;
  }

  private triggerDownload(data: Record<string, unknown>, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
