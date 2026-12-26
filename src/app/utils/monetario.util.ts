export class MonetarioUtil {
  /**
   * Verifica se o valor começa com os dígitos digitados no campo com máscara de moeda.
   * Ex.: ao digitar 1250, o filtro passa por 0,01 / 0,12 / 1,25 / 12,50 e o valor 12,50 continua visível.
   */
  static correspondeAoFiltro(valor: number, filtro: number | null): boolean {
    return !filtro || this.emCentavos(valor).startsWith(this.emCentavos(filtro));
  }

  private static emCentavos(valor: number): string {
    return Math.round(valor * 100).toString();
  }
}
