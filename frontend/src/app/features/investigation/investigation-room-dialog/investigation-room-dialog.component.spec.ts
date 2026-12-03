import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { FlagRequest } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { InvestigationRoomDialogComponent } from './investigation-room-dialog.component';

const suspect = (id: number, name: string, statements: Suspect['statements']): Suspect => ({
  id,
  caseId: 1,
  name,
  role: 'Assistant',
  age: null,
  connection: null,
  description: null,
  statement: null,
  statements,
});

const suspects: Suspect[] = [
  suspect(11, 'Claire Dubois', [
    { id: 102, position: 2, text: 'I never touched the flash unit.' },
    { id: 101, position: 1, text: 'I was home.' },
  ]),
  suspect(12, 'Marc Lefort', []),
];

const evidence: Evidence[] = [
  {
    id: 21,
    caseId: 1,
    code: 'E02',
    name: 'Door log',
    description: null,
    forensicFindings: null,
    type: 'TABLE',
    content: {},
  },
  {
    id: 22,
    caseId: 1,
    code: 'E04',
    name: 'Phone records',
    description: null,
    forensicFindings: null,
    type: 'TABLE',
    content: {},
  },
];

describe('InvestigationRoomDialogComponent', () => {
  let fixture: ComponentFixture<InvestigationRoomDialogComponent>;
  let sent: FlagRequest[];
  let closed: number;
  let retried: number;

  const el = () => fixture.nativeElement as HTMLElement;
  const find = (selector: string) => el().querySelector(selector) as HTMLElement;
  const statement = (id: number) => find(`[data-statement-id="${id}"]`) as HTMLButtonElement;
  const presentButton = (id: number) => find(`[data-evidence-id="${id}"]`) as HTMLButtonElement;
  const presentButtons = () => Array.from(el().querySelectorAll('[data-evidence-id]'));
  const message = () => find('[role="status"]').textContent?.trim();
  const alert = () => el().querySelector('[role="alert"]')?.textContent?.trim() ?? null;
  const lostDots = () => el().querySelectorAll('.dot.lost').length;

  function set(inputs: Record<string, unknown>) {
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
  }

  function show(inputs: Record<string, unknown> = {}) {
    sent = [];
    closed = 0;
    retried = 0;
    fixture = TestBed.createComponent(InvestigationRoomDialogComponent);
    fixture.componentInstance.present.subscribe((request) => sent.push(request));
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentInstance.retry.subscribe(() => retried++);
    set({
      caseCode: '001',
      caseTitle: 'The Last Photograph',
      suspects,
      evidence,
      credibilityLeft: 5,
      ...inputs,
    });
  }

  function select(id: number) {
    statement(id).click();
    fixture.detectChanges();
  }

  // ---------- what it shows ----------

  it('is a modal dialog named by the case title, with the case reference', () => {
    show();

    const dialog = find('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(find('#' + dialog.getAttribute('aria-labelledby')).textContent).toContain(
      'The Last Photograph',
    );
    expect(dialog.textContent).toContain('CASE/001');
  });

  it('lists the sentences in the order they were said, under the speaker', () => {
    show();

    const texts = Array.from(el().querySelectorAll('.statement .text')).map((n) =>
      n.textContent?.trim(),
    );
    expect(texts).toEqual(['I was home.', 'I never touched the flash unit.']);
    expect(Array.from(el().querySelectorAll('.who')).map((n) => n.textContent?.trim())).toEqual([
      'Claire Dubois',
    ]);
  });

  it('gives each Present button a name that says which exhibit it presents', () => {
    show();

    expect(presentButtons().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Present E02 Door log',
      'Present E04 Phone records',
    ]);
  });

  it('shows the credibility as five dots, only when it is known', () => {
    show({ credibilityLeft: null });
    expect(el().querySelector('.dot')).toBeNull();

    set({ credibilityLeft: 3 });
    expect(el().querySelectorAll('.dot').length).toBe(5);
    expect(lostDots()).toBe(2);
    expect(find('.dots').getAttribute('aria-label')).toBe('3 of 5 credibility left');
  });

  // ---------- pick, then present ----------

  it('keeps Present off until a statement is picked, and sends nothing before that', () => {
    show();
    expect(presentButton(21).getAttribute('aria-disabled')).toBe('true');
    expect(message()).toBe('Pick a statement you do not believe.');

    presentButton(21).click();
    expect(sent).toEqual([]);

    select(101);
    expect(statement(101).getAttribute('aria-pressed')).toBe('true');
    expect(statement(102).getAttribute('aria-pressed')).toBe('false');
    expect(presentButton(21).getAttribute('aria-disabled')).toBe('false');
    expect(message()).toBe('Now present the evidence that breaks it.');
  });

  it('emits the selected statement id and the presented evidence id, and keeps the selection', () => {
    show();
    select(102);

    presentButton(22).click();
    fixture.detectChanges();

    expect(sent).toEqual([{ statementId: 102, evidenceId: 22 }]);
    expect(statement(102).getAttribute('aria-pressed')).toBe('true');
  });

  it('cannot send while the request runs, and says it is checking', () => {
    show();
    select(101);
    set({ submitting: true });

    presentButton(21).click();

    expect(sent).toEqual([]);
    expect(presentButton(21).getAttribute('aria-disabled')).toBe('true');
    expect(presentButton(21).disabled).toBe(false); // it keeps the focus
    expect(message()).toBe('Checking…');
  });

  // ---------- the results ----------

  it('stamps LIAR on a broken statement only, with a text for screen readers', () => {
    show({ brokenIds: new Set([102]) });

    const stamp = statement(102).querySelector('.stamp');
    expect(stamp?.textContent?.trim()).toBe('LIAR');
    expect(stamp?.getAttribute('aria-hidden')).toBe('true');
    expect(statement(102).classList).toContain('broken');
    expect(statement(102).textContent).toContain('Contradiction found');
    expect(statement(101).querySelector('.stamp')).toBeNull();
    expect(statement(101).classList).not.toContain('broken');
    expect(el().textContent?.toLowerCase()).not.toContain('guilty');
  });

  it('keeps a broken statement selectable: another exhibit can contradict it too', () => {
    show({ brokenIds: new Set([101]) });
    select(101);

    presentButton(22).click();

    expect(sent).toEqual([{ statementId: 101, evidenceId: 22 }]);
  });

  it('a fresh break animates its own stamp and shakes the dialog; older stamps stay still', () => {
    show({ brokenIds: new Set([101, 102]) });
    expect(el().querySelector('.fresh')).toBeNull();
    select(101);

    set({ outcome: { kind: 'broken', statementId: 101, text: 'That story just broke.' } });

    expect(statement(101).classList).toContain('fresh');
    expect(statement(102).classList).not.toContain('fresh');
    expect(find('[role="dialog"]').classList).toContain('hit');
    expect(message()).toBe('That story just broke.');
  });

  it('a wrong pair shows a quiet message: no stamp, no shake, no alert', () => {
    show();
    select(101);

    set({
      credibilityLeft: 4,
      outcome: { kind: 'wrong', statementId: 101, text: 'That proves nothing.' },
    });

    expect(message()).toBe('That proves nothing.');
    expect(lostDots()).toBe(1);
    expect(el().querySelector('.stamp')).toBeNull();
    expect(find('[role="dialog"]').classList).not.toContain('hit');
    expect(alert()).toBeNull();
  });

  it('drops the old message when another statement is picked', () => {
    show();
    select(101);
    set({ outcome: { kind: 'repeat', statementId: 101, text: 'Already tried.' } });
    expect(message()).toBe('Already tried.');

    select(102);

    expect(message()).toBe('Now present the evidence that breaks it.');
  });

  it('shows a failed request as an alert in the error style, and keeps the selection', () => {
    show();
    select(101);

    set({ outcome: { kind: 'error', statementId: 101, text: 'No flags left on this case' } });

    expect(alert()).toBe('No flags left on this case');
    expect(find('[role="alert"]').classList).toContain('error');
    expect(message()).toBe('');
    expect(statement(101).getAttribute('aria-pressed')).toBe('true');
  });

  // ---------- empty, closed and failed states ----------

  it('at zero credibility nothing can be presented', () => {
    show({ credibilityLeft: 0 });
    select(101);

    presentButton(21).click();

    expect(sent).toEqual([]);
    expect(lostDots()).toBe(5);
    expect(presentButton(21).getAttribute('aria-disabled')).toBe('true');
    expect(message()).toBe('Your credibility is gone. The suspects stop talking.');
  });

  it('is read only once the case is solved: stamps stay, no Present, no selection', () => {
    show({ readOnly: true, brokenIds: new Set([101]) });

    expect(presentButtons().length).toBe(0);
    expect(statement(101).disabled).toBe(true);
    expect(statement(101).querySelector('.stamp')).not.toBeNull();
    expect(el().textContent).toContain('Phone records');
    expect(message()).toBe('Case solved. Read only.');
  });

  it('says so when the case has no statement, and offers no Present', () => {
    show({ suspects: [suspect(12, 'Marc Lefort', [])] });

    expect(el().textContent).toContain('No statement on record.');
    expect(presentButtons().length).toBe(0);
  });

  it('says so when the case has no evidence', () => {
    show({ evidence: [] });

    expect(el().textContent).toContain('No evidence logged yet.');
    expect(presentButtons().length).toBe(0);
  });

  it('waits while the findings load', () => {
    show({ flagsStatus: 'loading', credibilityLeft: null });
    select(101);

    presentButton(21).click();

    expect(sent).toEqual([]);
    expect(message()).toBe('Checking your findings…');
  });

  it('when the findings failed to load: the message, Try again, and nothing to present', () => {
    show({ flagsStatus: 'error', loadError: 'Boom', credibilityLeft: null });
    select(101);

    presentButton(21).click();
    find('.retry').click();

    expect(sent).toEqual([]);
    expect(alert()).toBe('Boom');
    expect(retried).toBe(1);
  });

  // ---------- closing ----------

  it('Close emits closed and sends nothing', () => {
    show();
    select(101);

    find('.close').click();

    expect(closed).toBe(1);
    expect(sent).toEqual([]);
  });

  // ---------- style rules ----------

  const css = () =>
    Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');

  it('red text is --stamp-text; --stamp is a text colour only on the paper fill of the stamp', () => {
    show();

    expect(css()).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    const withStampText = (css().match(/[^{}]*\{[^{}]*\}/g) ?? []).filter((rule) =>
      /(?<![-\w])color\s*:\s*var\(--stamp\)/.test(rule),
    );
    expect(withStampText.length).toBe(1);
    expect(withStampText[0]).toContain('.stamp');
    expect(withStampText[0]).toMatch(/background\s*:\s*var\(--paper\)/);
  });

  it('animates only when the player did not ask for reduced motion', () => {
    show();
    const sheet = css();
    const start = sheet.search(/@media\s*\(prefers-reduced-motion:\s*no-preference\)/);
    expect(start).toBeGreaterThanOrEqual(0);

    // the animations all come after that line, inside the block that closes before the keyframes
    const block = sheet.slice(start, sheet.indexOf('@keyframes', start));
    const count = (text: string) => (text.match(/animation\s*:/g) ?? []).length;
    expect(count(block)).toBe(2);
    expect(count(sheet)).toBe(2);
  });

  // ---------- focus and keys ----------

  describe('focus', () => {
    @Component({
      imports: [InvestigationRoomDialogComponent],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `
        <button type="button" id="opener">Investigation room</button>
        @if (open()) {
          <app-investigation-room-dialog
            caseCode="001"
            caseTitle="The Last Photograph"
            [suspects]="suspects"
            [evidence]="evidence"
            [credibilityLeft]="5"
            (closed)="open.set(false)"
          />
        }
      `,
    })
    class HostComponent {
      readonly open = signal(false);
      readonly suspects = suspects;
      readonly evidence = evidence;
    }

    let host: ComponentFixture<HostComponent>;
    const root = () => host.nativeElement as HTMLElement;
    const one = (selector: string) => root().querySelector(selector) as HTMLElement;

    beforeEach(async () => {
      host = TestBed.createComponent(HostComponent);
      document.body.appendChild(root()); // focus only works on an element that is in the document
      one('#opener').focus();
      host.componentInstance.open.set(true);
      await host.whenStable();
    });

    afterEach(() => root().remove());

    function press(key: string, shiftKey = false): KeyboardEvent {
      const event = new KeyboardEvent('keydown', {
        key,
        shiftKey,
        bubbles: true,
        cancelable: true,
      });
      (document.activeElement ?? document.body).dispatchEvent(event);
      return event;
    }

    it('takes the focus on Close when it opens', () => {
      expect(document.activeElement).toBe(one('.close'));
    });

    it('closes on Escape and gives the focus back to what opened it', async () => {
      press('Escape');
      await host.whenStable();

      expect(one('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(one('#opener'));
    });

    it('Tab goes round the dialog: last to first and first to last', () => {
      const last = one('[data-evidence-id="22"]');

      press('Tab', true);
      expect(document.activeElement).toBe(last);

      press('Tab');
      expect(document.activeElement).toBe(one('.close'));
    });

    it('leaves Tab to the browser on a control in the middle', () => {
      one('[data-statement-id="102"]').focus();

      expect(press('Tab').defaultPrevented).toBe(false);
      expect(press('Tab', true).defaultPrevented).toBe(false);
    });
  });
});
