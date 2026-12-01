import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Difficulty } from '../../../core/models/case-file.model';
import { MyStatus } from '../../../core/models/investigation.model';
import { LOADING, LoadState, failed, ready } from '../../../core/utils/load-state';
import { ProgressPanelComponent } from './progress-panel.component';

const status = (overrides: Partial<MyStatus> = {}): MyStatus => ({
  attemptsUsed: 1,
  attemptsLeft: 2,
  solved: false,
  locked: false,
  pointsEarned: null,
  ...overrides,
});

describe('ProgressPanelComponent', () => {
  function render(inputs: {
    difficulty?: Difficulty;
    loggedIn?: boolean;
    isAuthor?: boolean;
    status?: LoadState<MyStatus>;
  }): { fixture: ComponentFixture<ProgressPanelComponent>; text: () => string; el: HTMLElement } {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ProgressPanelComponent);
    fixture.componentRef.setInput('caseId', 7);
    fixture.componentRef.setInput('difficulty', inputs.difficulty ?? 'MEDIUM');
    fixture.componentRef.setInput('loggedIn', inputs.loggedIn ?? true);
    fixture.componentRef.setInput('isAuthor', inputs.isAuthor ?? false);
    fixture.componentRef.setInput('status', inputs.status ?? ready(status()));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, text: () => el.textContent ?? '' };
  }

  it('the locked and error states are red --stamp-text: --stamp is only 2.9:1', () => {
    render({});
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    expect(css).not.toMatch(/(?<![-\w])color\s*:\s*var\(--stamp\)/);
  });

  it('shows the points available for each difficulty', () => {
    expect(render({ difficulty: 'EASY' }).text()).toContain('10 pts');
    TestBed.resetTestingModule();
    expect(render({ difficulty: 'MEDIUM' }).text()).toContain('20 pts');
    TestBed.resetTestingModule();
    expect(render({ difficulty: 'HARD' }).text()).toContain('30 pts');
  });

  it('logged out: invites to sign in, with a returnUrl back to the case, and shows no attempts left', () => {
    const { el, text } = render({ loggedIn: false });

    const link = el.querySelector('.signin a') as HTMLAnchorElement;
    expect(link.textContent).toContain('Sign in to investigate');
    expect(link.getAttribute('href')).toBe('/login?returnUrl=%2Fcases%2F7');
    expect(text()).toContain('3 per case');
    expect(text()).not.toContain('Attempts left');
  });

  it('not solved yet: shows the attempts left from the server', () => {
    const { text } = render({ status: ready(status({ attemptsUsed: 1, attemptsLeft: 2 })) });

    expect(text()).toContain('2 of 3');
    expect(text()).toContain('Not solved yet');
  });

  it('solved: says so', () => {
    const { text } = render({ status: ready(status({ solved: true, attemptsLeft: 1 })) });

    expect(text()).toContain('Solved');
    expect(text()).not.toContain('Not solved yet');
  });

  it('solved: shows "Points earned" with the real points instead of "Points available"', () => {
    const { text } = render({
      difficulty: 'HARD', // 30 available, but the player earned 23 on the second attempt
      status: ready(status({ solved: true, attemptsUsed: 2, attemptsLeft: 1, pointsEarned: 23 })),
    });

    expect(text()).toContain('Points earned');
    expect(text()).toContain('23 pts');
    expect(text()).not.toContain('Points available');
    expect(text()).not.toContain('30 pts');
    expect(text()).not.toContain('75% on the second');
  });

  it('not solved: still shows "Points available" and never "Points earned"', () => {
    const { text } = render({ difficulty: 'MEDIUM', status: ready(status({ attemptsUsed: 2, attemptsLeft: 1 })) });

    expect(text()).toContain('Points available');
    expect(text()).toContain('20 pts');
    expect(text()).not.toContain('Points earned');
  });

  it('solved but the points are unknown: falls back to "Points available"', () => {
    const { text } = render({ status: ready(status({ solved: true, pointsEarned: null })) });

    expect(text()).toContain('Points available');
  });

  it('while the status loads: shows "Points available", not a made-up earned figure', () => {
    const { text } = render({ status: LOADING });

    expect(text()).toContain('Points available');
    expect(text()).not.toContain('Points earned');
  });

  it('locked: says there are no attempts left', () => {
    const { el, text } = render({ status: ready(status({ attemptsUsed: 3, attemptsLeft: 0, locked: true })) });

    expect(text()).toContain('Locked, no attempts left');
    expect(text()).toContain('0 of 3');
    expect(el.querySelector('[data-state="locked"]')).not.toBeNull();
  });

  it('author: says they wrote the case and hides the attempts', () => {
    const { text } = render({ isAuthor: true });

    expect(text()).toContain('You wrote this case');
    expect(text()).not.toContain('Attempts left');
  });

  it('loading: shows a status message instead of numbers', () => {
    const { el, text } = render({ status: LOADING });

    expect(text()).toContain('Checking your record');
    expect(el.querySelector('[role="status"]')).not.toBeNull();
  });

  it('error: shows a message and a Try again button that emits retry', () => {
    const { fixture, el, text } = render({ status: failed({ kind: 'other', message: 'Boom' }) });
    const retried = vi.fn();
    fixture.componentInstance.retry.subscribe(retried);

    expect(text()).toContain('Your progress could not be loaded.');
    (el.querySelector('button') as HTMLButtonElement).click();

    expect(retried).toHaveBeenCalledTimes(1);
  });
});
