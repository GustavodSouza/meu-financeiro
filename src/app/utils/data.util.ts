/** dd/mm/aaaa, dd/mm/aa ou dd/mm (sem ano = ano atual). Separadores: / . ou - */
const DATA_BR = /^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2}|\d{4}))?$/;

/** Formato legado de `dt_reg`: "dd/mm/aaaa, hh:mm:ss". */
const DATA_HORA_BR_LEGADO = /^(\d{2})\/(\d{2})\/(\d{4}),?\s*(\d{2}):(\d{2}):(\d{2})$/;

/** Formato do input type="date": "aaaa-mm-dd". */
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Todas as operações de data do app. Datas são tratadas no fuso local, como o usuário as vê;
 * "período" é qualquer data dentro do mês de referência.
 */
export class DataUtil {

  // ---------- Período (mês de referência) ----------

  /** Primeiro dia do mês de `data`, deslocado `meses` meses (ex.: -1 = mês anterior). */
  static inicioDoMes(data: Date, meses = 0): Date {
    return new Date(data.getFullYear(), data.getMonth() + meses, 1);
  }

  static mesmoMes(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  }

  static ehMesAtual(periodo: Date, hoje: Date = new Date()): boolean {
    return this.mesmoMes(periodo, hoje);
  }

  static qtdDiasMes(data: Date = new Date()): number {
    return new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate();
  }

  /**
   * Dias já decorridos no mês de `periodo`, usados como divisor da média diária:
   * mês atual conta até hoje (inclusive), mês passado conta todos os dias e mês futuro, nenhum.
   */
  static diasDecorridosNoMes(periodo: Date, hoje: Date = new Date()): number {
    if (this.ehMesAtual(periodo, hoje)) {
      return hoje.getDate();
    }

    return periodo < hoje ? this.qtdDiasMes(periodo) : 0;
  }

  /**
   * Dias que ainda restam no mês de `periodo`, para o "pode gastar por dia":
   * mês atual conta hoje como disponível, mês passado não tem nenhum e mês futuro tem todos.
   */
  static diasRestantesNoMes(periodo: Date, hoje: Date = new Date()): number {
    const totalDias = this.qtdDiasMes(periodo);

    if (this.ehMesAtual(periodo, hoje)) {
      return totalDias - hoje.getDate() + 1;
    }

    return periodo < hoje ? 0 : totalDias;
  }

  // ---------- Formatação ----------

  /** Nome do mês em pt-BR com inicial maiúscula, ex.: "Dezembro". */
  static nomeMes(data: Date): string {
    return this.capitalize(data.toLocaleString('pt-BR', { month: 'long' }));
  }

  /** "dd/mm/aaaa". */
  static formatarDataBr(data: Date): string {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}/${data.getFullYear()}`;
  }

  /** Campos de referência gravados no Firestore para uma despesa. */
  static formatarData(data: Date): { mes_ref: string; ano_ref: number; dt_reg: string } {
    return {
      mes_ref: this.nomeMes(data),
      ano_ref: data.getFullYear(),
      dt_reg: data.toISOString()
    };
  }

  static capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // ---------- Leitura ----------

  /**
   * Lê uma data digitada no formato brasileiro (ver DATA_BR). Devolve null para texto vazio,
   * em outro formato ou com data inexistente (ex.: 31/02). Não usa o Date.parse nativo, que lê
   * "05/10/26" como 10 de maio (formato EUA) e "2026-12-10" em UTC (um dia antes no Brasil).
   */
  static lerDataBr(texto: string, hoje: Date = new Date()): Date | null {
    const match = texto.trim().match(DATA_BR);
    if (!match) {
      return null;
    }

    const [, dia, mes, ano] = match;
    const anoCompleto = !ano ? hoje.getFullYear() : ano.length === 2 ? 2000 + Number(ano) : Number(ano);

    return this.criarDataValida(anoCompleto, Number(mes), Number(dia));
  }

  /** Lê "aaaa-mm-dd" (valor do input type="date") como data local; null se incompleto ou inválido. */
  static lerDataIso(texto: string): Date | null {
    const match = texto.match(DATA_ISO);
    return match ? this.criarDataValida(Number(match[1]), Number(match[2]), Number(match[3])) : null;
  }

  /**
   * Converte o que vem do Firestore em Date: Timestamp (qualquer objeto com toDate()),
   * o formato legado "dd/mm/aaaa, hh:mm:ss" ou uma string ISO.
   */
  static paraDate(valor: unknown): Date {
    if (valor instanceof Date) {
      return valor;
    }

    if (typeof (valor as { toDate?: unknown })?.toDate === 'function') {
      return (valor as { toDate(): Date }).toDate();
    }

    if (typeof valor === 'string') {
      const legado = valor.match(DATA_HORA_BR_LEGADO);

      if (legado) {
        const [, dia, mes, ano, hora, minuto, segundo] = legado.map(Number);
        return new Date(ano, mes - 1, dia, hora, minuto, segundo);
      }
    }

    return new Date(valor as string);
  }

  /** Cria a data (mês de 1 a 12) só se ela existir; senão null. */
  private static criarDataValida(ano: number, mes: number, dia: number): Date | null {
    const data = new Date(ano, mes - 1, dia);
    data.setFullYear(ano); // anos 0–99: o construtor somaria 1900

    const existe = data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
    return existe ? data : null;
  }
}
