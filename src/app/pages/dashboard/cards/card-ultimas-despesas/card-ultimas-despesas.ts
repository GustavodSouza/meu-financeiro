import { Component, computed, inject, input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map } from 'rxjs';

import { MatCardModule } from '@angular/material/card';

import { Despesa } from '../../../../models/despesa.model';

const QUANTIDADE_ULTIMAS_DESPESAS = 5;

@Component({
  selector: 'app-card-ultimas-despesas',
  imports: [
    MatCardModule,
    CurrencyPipe,
    DatePipe,
    RouterLink
  ],
  templateUrl: './card-ultimas-despesas.html',
  styleUrl: './card-ultimas-despesas.scss',
})
export class CardUltimasDespesas {

  /** Despesas do mês selecionado, já carregadas pelo dashboard. */
  public despesasMes = input<Despesa[]>([]);

  private breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false }
  );

  // Ordena pela data de cadastro: despesas antigas não têm dataCadastro e caem na data da despesa.
  public despesas = computed(() =>
    [...this.despesasMes()]
      .sort((a, b) => this.ordemCadastro(b) - this.ordemCadastro(a))
      .slice(0, QUANTIDADE_ULTIMAS_DESPESAS)
  );

  private ordemCadastro(despesa: Despesa): number {
    return (despesa.dataCadastro ?? despesa.data).getTime();
  }
}
