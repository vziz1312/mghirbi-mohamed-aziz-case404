import { CaseRefPipe } from './case-ref.pipe';
import { StatusLabelPipe } from './status-label.pipe';

describe('CaseRefPipe', () => {
  const pipe = new CaseRefPipe();

  it('prefixes the case number', () => {
    expect(pipe.transform('001')).toBe('CASE/001');
  });

  it('returns an empty string when there is no code', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});

describe('StatusLabelPipe', () => {
  const pipe = new StatusLabelPipe();

  it('turns API values into readable labels', () => {
    expect(pipe.transform('OPEN')).toBe('Open');
    expect(pipe.transform('IN_PROGRESS')).toBe('In progress');
    expect(pipe.transform('CLOSED')).toBe('Closed');
  });
});
