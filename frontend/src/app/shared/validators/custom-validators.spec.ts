import { FormControl } from '@angular/forms';
import { atLeastOne, caseCode, displayNameChars, evidenceCode, notFutureDate } from './custom-validators';

/** One character from its code, so an invisible one is readable in the source (a zero-width space is not). */
const ch = (code: number) => String.fromCharCode(code);

describe('custom validators', () => {
  it('notFutureDate accepts today and the past, rejects tomorrow', () => {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    expect(notFutureDate(new FormControl(today.toISOString().slice(0, 10)))).toBeNull();
    expect(notFutureDate(new FormControl('2020-01-01'))).toBeNull();
    expect(notFutureDate(new FormControl(tomorrow.toISOString().slice(0, 10)))).toEqual({ futureDate: true });
  });

  it('evidenceCode accepts E01 and rejects other shapes', () => {
    expect(evidenceCode(new FormControl('E01'))).toBeNull();
    expect(evidenceCode(new FormControl('e01'))).toEqual({ evidenceCode: true });
    expect(evidenceCode(new FormControl('E1'))).toEqual({ evidenceCode: true });
    expect(evidenceCode(new FormControl('EVIDENCE'))).toEqual({ evidenceCode: true });
  });

  it('caseCode needs exactly three digits', () => {
    expect(caseCode(new FormControl('042'))).toBeNull();
    expect(caseCode(new FormControl('42'))).toEqual({ caseCode: true });
    expect(caseCode(new FormControl('abc'))).toEqual({ caseCode: true });
  });

  it('atLeastOne rejects an empty list and anything that is not a list, accepts one item', () => {
    expect(atLeastOne(new FormControl([]))).toEqual({ atLeastOne: true });
    expect(atLeastOne(new FormControl(null))).toEqual({ atLeastOne: true });
    expect(atLeastOne(new FormControl([4]))).toBeNull();
  });

  it('displayNameChars accepts ordinary names, accents and emoji, and an empty value', () => {
    expect(displayNameChars(new FormControl('Nora Vale'))).toBeNull();
    expect(displayNameChars(new FormControl('Zo' + ch(0xeb) + ' M' + ch(0xfc) + 'ller'))).toBeNull();
    expect(displayNameChars(new FormControl('Mina ' + String.fromCodePoint(0x1f575)))).toBeNull();
    expect(displayNameChars(new FormControl(''))).toBeNull();
  });

  it('displayNameChars rejects control, invisible and separator characters (same set as the backend)', () => {
    const bad = [
      'a' + ch(0x00) + 'b', // control: NUL
      'line' + ch(0x0a) + 'break', // control: new line
      'tab' + ch(0x09) + 'here', // control: tab
      'zero' + ch(0x200b) + 'width', // format: zero-width space
      'rtl' + ch(0x202e) + 'override', // format: right-to-left override
      'sep' + ch(0x2028) + 'arator', // line separator
      'para' + ch(0x2029) + 'graph', // paragraph separator
    ];
    for (const value of bad) {
      expect(displayNameChars(new FormControl(value)), JSON.stringify(value)).toEqual({ displayNameChars: true });
    }
  });

  it('leave empty values to the required validator', () => {
    expect(notFutureDate(new FormControl(''))).toBeNull();
    expect(evidenceCode(new FormControl(''))).toBeNull();
    expect(caseCode(new FormControl(''))).toBeNull();
  });
});
