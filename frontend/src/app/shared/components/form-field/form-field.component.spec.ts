import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormFieldComponent } from './form-field.component';

@Component({
  imports: [FormFieldComponent, ReactiveFormsModule],
  template: `
    <app-form-field label="Title" [control]="control">
      <input [formControl]="control" />
    </app-form-field>
  `,
})
class HostComponent {
  readonly control = new FormControl('', Validators.required);
}

describe('FormFieldComponent', () => {
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('marks a required field with an asterisk, and shows the error only once the field is touched', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.req')).not.toBeNull();
    expect(el.querySelector('.error')).toBeNull();

    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    expect(el.querySelector('.error')?.textContent?.trim()).toBe('This field is required.');
  });

  it('red text is --stamp-text: --stamp (2.9:1 on the dark background) is never a text colour', () => {
    render();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    expect(css).not.toMatch(/(?<![-\w])color\s*:\s*var\(--stamp\)/);
  });
});
