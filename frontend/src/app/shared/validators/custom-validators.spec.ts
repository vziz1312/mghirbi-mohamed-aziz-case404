import { FormControl } from '@angular/forms';
import { atLeastOne, caseCode, evidenceCode, notFutureDate } from './custom-validators';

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

  it('leave empty values to the required validator', () => {
    expect(notFutureDate(new FormControl(''))).toBeNull();
    expect(evidenceCode(new FormControl(''))).toBeNull();
    expect(caseCode(new FormControl(''))).toBeNull();
  });
});
