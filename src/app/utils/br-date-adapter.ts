import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';
import { DataUtil } from './data.util';

/** Adaptador do datepicker para dd/mm/aaaa. A leitura e a formatação ficam no DataUtil. */
@Injectable()
export class BrDateAdapter extends NativeDateAdapter {
  override parse(value: unknown): Date | null {
    if (typeof value === 'number') {
      return super.parse(value);
    }

    if (typeof value !== 'string' || !value.trim()) {
      return null;
    }

    return DataUtil.lerDataBr(value, this.today()) ?? this.invalid();
  }

  override format(date: Date, displayFormat: Object): string {
    if (!this.isValid(date)) {
      throw Error('BrDateAdapter: Cannot format invalid date.');
    }

    return DataUtil.formatarDataBr(date);
  }
}
