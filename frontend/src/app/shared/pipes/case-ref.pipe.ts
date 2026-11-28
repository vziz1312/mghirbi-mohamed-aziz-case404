import { Pipe, PipeTransform } from '@angular/core';

/** Custom pipe: "001" → "CASE/001". */
@Pipe({ name: 'caseRef' })
export class CaseRefPipe implements PipeTransform {
  transform(code: string | null | undefined): string {
    return code ? `CASE/${code}` : '';
  }
}
