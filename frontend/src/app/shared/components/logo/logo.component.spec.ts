import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LogoComponent } from './logo.component';

describe('LogoComponent', () => {
  let fixture: ComponentFixture<LogoComponent>;

  const svg = () => fixture.nativeElement.querySelector('svg') as SVGElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LogoComponent);
  });

  it('draws the mark with the original viewBox and five folder outlines plus the filled tab', () => {
    fixture.detectChanges();

    expect(svg().getAttribute('viewBox')).toBe('238 278 604 444');
    expect(svg().querySelectorAll('g > path').length).toBe(5);
    expect(svg().querySelectorAll(':scope > path').length).toBe(1);
  });

  it('takes its colour from the text around it, with no hard-coded colour', () => {
    fixture.detectChanges();

    const html = svg().outerHTML;
    expect(html).toContain('currentColor');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}|rgb/);
  });

  it('is 52px wide by default and follows the size input', () => {
    fixture.detectChanges();
    expect(svg().style.width).toBe('52px');

    fixture.componentRef.setInput('size', '32px');
    fixture.detectChanges();
    expect(svg().style.width).toBe('32px');
  });

  it('is hidden from screen readers when it has no label', () => {
    fixture.detectChanges();

    expect(svg().getAttribute('aria-hidden')).toBe('true');
    expect(svg().hasAttribute('role')).toBe(false);
    expect(svg().hasAttribute('aria-label')).toBe(false);
  });

  it('becomes an image with an accessible name when a label is given', () => {
    fixture.componentRef.setInput('label', 'CASE/404 logo');
    fixture.detectChanges();

    expect(svg().getAttribute('role')).toBe('img');
    expect(svg().getAttribute('aria-label')).toBe('CASE/404 logo');
    expect(svg().hasAttribute('aria-hidden')).toBe(false);
  });
});
