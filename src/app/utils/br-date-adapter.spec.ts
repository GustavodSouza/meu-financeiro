import { TestBed } from '@angular/core/testing';
import { DateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { BrDateAdapter } from './br-date-adapter';

describe('BrDateAdapter', () => {
  let adapter: BrDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideNativeDateAdapter(), { provide: DateAdapter, useClass: BrDateAdapter }],
    });
    adapter = TestBed.inject(DateAdapter) as BrDateAdapter;
  });

  const lerData = (texto: string) => {
    const data = adapter.parse(texto);
    return data && adapter.isValid(data) ? adapter.format(data, null as never) : 'inválida';
  };

  it('lê dd/mm/aaaa', () => {
    expect(lerData('05/10/2026')).toBe('05/10/2026');
    expect(lerData('5/1/2026')).toBe('05/01/2026');
  });

  it('lê ano com 2 dígitos como 20xx, sem trocar dia e mês', () => {
    expect(lerData('05/10/26')).toBe('05/10/2026');
  });

  it('usa o ano atual quando o ano é omitido', () => {
    expect(lerData('5/10')).toBe(`05/10/${new Date().getFullYear()}`);
  });

  it('aceita ponto e hífen como separador', () => {
    expect(lerData('10.12.2026')).toBe('10/12/2026');
    expect(lerData('10-12-2026')).toBe('10/12/2026');
  });

  it('rejeita formatos que não são brasileiros e datas inexistentes', () => {
    expect(lerData('2026-12-10')).toBe('inválida');
    expect(lerData('31/02/2026')).toBe('inválida');
    expect(lerData('10/13/2026')).toBe('inválida');
    expect(lerData('abc')).toBe('inválida');
  });

  it('devolve null para campo vazio', () => {
    expect(adapter.parse('')).toBeNull();
    expect(adapter.parse('   ')).toBeNull();
  });
});
