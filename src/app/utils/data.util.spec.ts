import { DataUtil } from './data.util';

describe('DataUtil', () => {
  const hoje = new Date(2026, 11, 26); // 26/12/2026

  it('inicioDoMes desloca meses e atravessa o ano', () => {
    expect(DataUtil.inicioDoMes(new Date(2026, 0, 15), -1)).toEqual(new Date(2025, 11, 1));
    expect(DataUtil.inicioDoMes(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
    expect(DataUtil.inicioDoMes(new Date(2026, 4, 20))).toEqual(new Date(2026, 4, 1));
  });

  it('ehMesAtual compara mês e ano', () => {
    expect(DataUtil.ehMesAtual(new Date(2026, 11, 1), hoje)).toBe(true);
    expect(DataUtil.ehMesAtual(new Date(2025, 11, 26), hoje)).toBe(false);
  });

  it('qtdDiasMes considera ano bissexto', () => {
    expect(DataUtil.qtdDiasMes(new Date(2028, 1, 10))).toBe(29);
    expect(DataUtil.qtdDiasMes(new Date(2026, 1, 10))).toBe(28);
  });

  it('dias decorridos e restantes no mês atual, passado e futuro', () => {
    expect(DataUtil.diasDecorridosNoMes(new Date(2026, 11, 1), hoje)).toBe(26);
    expect(DataUtil.diasRestantesNoMes(new Date(2026, 11, 1), hoje)).toBe(6); // 26 a 31

    expect(DataUtil.diasDecorridosNoMes(new Date(2026, 10, 1), hoje)).toBe(30);
    expect(DataUtil.diasRestantesNoMes(new Date(2026, 10, 1), hoje)).toBe(0);

    expect(DataUtil.diasDecorridosNoMes(new Date(2027, 0, 1), hoje)).toBe(0);
    expect(DataUtil.diasRestantesNoMes(new Date(2027, 0, 1), hoje)).toBe(31);
  });

  it('formata nome do mês e dd/mm/aaaa', () => {
    expect(DataUtil.nomeMes(new Date(2026, 2, 1))).toBe('Março');
    expect(DataUtil.formatarDataBr(new Date(2026, 0, 5))).toBe('05/01/2026');
  });

  it('lerDataIso lê o valor do input type="date" no fuso local', () => {
    expect(DataUtil.lerDataIso('2026-12-10')).toEqual(new Date(2026, 11, 10));
    expect(DataUtil.lerDataIso('')).toBeNull();
    expect(DataUtil.lerDataIso('2026-02-31')).toBeNull();
  });

  it('paraDate aceita Timestamp, formato legado e ISO', () => {
    const timestamp = { toDate: () => new Date(2026, 5, 1) };
    expect(DataUtil.paraDate(timestamp)).toEqual(new Date(2026, 5, 1));
    expect(DataUtil.paraDate('10/12/2026, 14:30:05')).toEqual(new Date(2026, 11, 10, 14, 30, 5));

    const iso = new Date(2026, 11, 10, 9, 0).toISOString();
    expect(DataUtil.paraDate(iso)).toEqual(new Date(2026, 11, 10, 9, 0));
  });
});
