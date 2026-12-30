import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map } from 'rxjs';

import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CurrencyMaskDirective } from '../../../app/directives/currency-mask.directive';
import { OrcamentosService } from '../../services/orcamentos.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DataUtil } from '../../utils/data.util';
import { DespesasService } from '../../services/despesas.service';

@Component({
  selector: 'app-configuracoes',
  imports: [
    MatCardModule,
    MatInputModule,
    MatFormFieldModule,
    MatButtonModule,
    ReactiveFormsModule,
    FormsModule,
    CurrencyMaskDirective,
    CurrencyPipe,
    DecimalPipe,
  ],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.scss',
})
export class Configuracoes implements OnInit {
  public orcamentoPadrao = signal(0);
  private orcamentoPadraoOriginal = signal(0);
  private totalDespesas = signal(0);

  /** Já existe orçamento salvo: define se a mensagem é de criação ou de atualização. */
  private existeOrcamento = false;
  readonly salvando = signal(false);

  /** Mês usado no cálculo por dia (o atual), ex.: "Dezembro". */
  readonly mesAtual = DataUtil.formatarData(new Date()).mes_ref;

  // Injects
  private readonly _snackBar = inject(MatSnackBar);
  private orcamentosService = inject(OrcamentosService);
  private despesaService = inject(DespesasService);
  private breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false }
  );

  public isAlteracao = computed(() => this.orcamentoPadrao() !== this.orcamentoPadraoOriginal());

  ngOnInit(): void {
    this.buscarOrcamentoPadrao();
    this.buscarTotalDespesas();
  }

  buscarOrcamentoPadrao(): void {
    this.orcamentosService.buscaOrcamentoPadrao().subscribe((resp) => {
      this.existeOrcamento = !!resp;
      const valor = resp?.valor || 0;
      this.orcamentoPadrao.set(valor);
      this.orcamentoPadraoOriginal.set(valor);
    });
  }

  buscarTotalDespesas(): void {
    this.despesaService.getDespesas(new Date(), { incluirTotalMesAnterior: false }).subscribe(({ totalAtual }) => {
      this.totalDespesas.set(totalAtual);
    })
  }

  async cadastrarOrcamentoPadrao(): Promise<void> {
    if (this.salvando()) {
      return;
    }

    const acao = this.existeOrcamento ? 'atualizar' : 'criar';
    this.salvando.set(true);

    try {
      await this.orcamentosService.salvarOrcamentoPadrao(this.orcamentoPadrao());
      this.orcamentoPadraoOriginal.set(this.orcamentoPadrao());
      this._snackBar.open(
        this.existeOrcamento ? 'Orçamento Padrão atualizado com sucesso!' : 'Orçamento Padrão criado com sucesso!',
        'Fechar',
        { duration: 4000 },
      );
      this.existeOrcamento = true;
    } catch (error) {
      console.error(`Erro ao ${acao} Orçamento:`, error);
      this._snackBar.open(`Erro ao ${acao} o Orçamento. Por favor, tente novamente.`, 'Fechar', { duration: 4000 });
    } finally {
      this.salvando.set(false);
    }
  }

  descartarAlteracoes(): void {
    this.orcamentoPadrao.set(this.orcamentoPadraoOriginal());
  }

  readonly valorPorDia = computed(() => this.orcamentoPadrao() / DataUtil.qtdDiasMes());
  readonly valorPorSemana = computed(() => this.valorPorDia() * 7);
  readonly gastoEmPorcentagem = computed(() => {
    const orcamento = this.orcamentoPadrao();
    return orcamento ? (this.totalDespesas() / orcamento) * 100 : 0;
  });
}
