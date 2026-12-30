import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

/** dd/mm/aaaa, dd/mm/aa ou dd/mm (sem ano = ano atual). Separadores: / . ou - */
const DATA_BR = /^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2}|\d{4}))?$/;

@Injectable()
export class BrDateAdapter extends NativeDateAdapter {
  /**
   * Só aceita datas no formato brasileiro. Qualquer outro texto vira data inválida em vez de
   * cair no Date.parse nativo, que lê "05/10/26" como 10 de maio (formato EUA), "5/10" como
   * ano 2001 e "2026-12-10" em UTC (um dia antes no Brasil).
   */
  override parse(value: unknown): Date | null {
    if (typeof value === 'number') {
      return super.parse(value);
    }

    if (typeof value !== 'string' || !value.trim()) {
      return null;
    }

    const match = value.trim().match(DATA_BR);
    if (!match) {
      return this.invalid();
    }

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = this.normalizarAno(match[3]);

    if (month < 1 || month > 12 || day < 1) {
      return this.invalid();
    }

    try {
      // createDate lança erro para dia inexistente no mês (ex.: 31/02).
      return this.createDate(year, month - 1, day);
    } catch {
      return this.invalid();
    }
  }

  override format(date: Date, displayFormat: Object): string {
    if (!this.isValid(date)) {
      throw Error('BrDateAdapter: Cannot format invalid date.');
    }

    const day = String(this.getDate(date)).padStart(2, '0');
    const month = String(this.getMonth(date) + 1).padStart(2, '0');
    const year = this.getYear(date);
    return `${day}/${month}/${year}`;
  }

  private normalizarAno(ano: string | undefined): number {
    if (!ano) {
      return this.getYear(this.today());
    }

    return ano.length === 2 ? 2000 + Number(ano) : Number(ano);
  }
}
