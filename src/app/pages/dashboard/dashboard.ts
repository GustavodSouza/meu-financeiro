import { Component, computed, inject, OnInit, signal, ViewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { DataUtil } from '../../utils/data.util';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { CurrencyPipe } from '@angular/common';
import { DespesasService } from '../../services/despesas.service';
import { OrcamentosService } from '../../services/orcamentos.service';
import { Despesa } from '../../models/despesa.model';
import { CardPorCategoria } from './cards/card-por-categoria/card-por-categoria';
import { CardUltimasDespesas } from './cards/card-ultimas-despesas/card-ultimas-despesas';
import { NovaDespesa } from '../../components/common/dialog/templates/nova-despesa/nova-despesa';

@Component({
  selector: 'app-dashboard',
  imports: [
    MatIconModule,
    MatButtonModule,
    MatCardModule,
    MatProgressBarModule,
    CurrencyPipe,
    CardPorCategoria,
    CardUltimasDespesas,
    NovaDespesa,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  standalone: true
})
export class Dashboard implements OnInit {
  @ViewChild(NovaDespesa)
  novaDespesaCmp!: NovaDespesa;

  public periodoSelecionado: Date = new Date();
  public totalDespesa = signal<number>(0);
  public orcamentoRestante = signal<number>(0);
  public orcamentoPadrao = signal<number>(0);
  public porcentagemValorConsumido = signal<number>(0);

  public diasRestantesMes = signal<number>(0);
  public diasDecorridos = signal<number>(0);
  public mediaDiaria = signal<number>(0);
  public projecao = signal<number>(0);
  public podeGastarDia = computed(() => {
    const diasRestantes = this.diasRestantesMes();
      return diasRestantes ? Math.max(this.orcamentoRestante(), 0) / diasRestantes : 0;
    });

  private despesaService = inject(DespesasService);
  private orcamentosService = inject(OrcamentosService);

  private breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false }
  );
  public projecaoConfiavel = computed(() => !this.periodoEhAtual || this.diasDecorridos() >= 5);

  public despesas = signal<Despesa[]>([]);

  ngOnInit(): void {
    this.carregarDespesas(new Date());
  }

  public retrocederMes(): void {
    this.periodoSelecionado = new Date(this.periodoSelecionado.getFullYear(), this.periodoSelecionado.getMonth() - 1, 1);
    this.carregarDespesas(this.periodoSelecionado);
  }

  public avancarMes(): void {
    this.periodoSelecionado = new Date(this.periodoSelecionado.getFullYear(), this.periodoSelecionado.getMonth() + 1, 1);
    this.carregarDespesas(this.periodoSelecionado);
  }

  openDialogNovaDespesa(): void {
    this.novaDespesaCmp.abrirNova();
  }

  /** Chamado pelo (salvo) do NovaDespesa. */
  onDespesaSalva(): void {
    this.carregarDespesas(this.periodoSelecionado);
  }

  get mesRef(): string {
    return DataUtil.formatarData(this.periodoSelecionado).mes_ref;
  }

  get anoRef(): number {
    return DataUtil.formatarData(this.periodoSelecionado).ano_ref;
  }

  get periodoEhAtual(): boolean {
    const hoje = new Date();
    return (
      this.periodoSelecionado.getMonth() === hoje.getMonth() &&
      this.periodoSelecionado.getFullYear() === hoje.getFullYear()
    );
  }

  public obterPercentualOrcamentoUtilizado(): number {
    const orcamento = this.orcamentoPadrao();
    if (!orcamento) return 0;

    this.porcentagemValorConsumido.set(Math.round((this.totalDespesa() / orcamento) * 100));

    return this.porcentagemValorConsumido();
  }

  private carregarDespesas(mesSelecionado: Date): void {
    this.despesaService.getDespesas(mesSelecionado, { incluirTotalMesAnterior: false }).subscribe(({ totalAtual, despesas }) => {
      this.totalDespesa.set(totalAtual);
      this.despesas.set(despesas);
      this.buscarOrcamentoPadrao();
      this.calcularDiasDoMes();
    })
  }

  buscarOrcamentoPadrao(): void {
    this.orcamentosService.buscaOrcamentoPadrao().subscribe((resp) => {
      const valorOrcamentoPadrao = resp?.valor || 0;
      this.orcamentoPadrao.set(valorOrcamentoPadrao);
      this.orcamentoRestante.set(valorOrcamentoPadrao - this.totalDespesa());
      this.obterPercentualOrcamentoUtilizado();
    });
  }

  private calcularDiasDoMes(): void {
    const hoje = new Date();
    const ano = this.periodoSelecionado.getFullYear();
    const mes = this.periodoSelecionado.getMonth();
    const totalDiasMes = new Date(ano, mes + 1, 0).getDate();

    let diasDecorridos: number;
    let diasRestantes: number;

    if (this.periodoEhAtual) {
      diasDecorridos = hoje.getDate();                  // média: hoje conta como decorrido
      diasRestantes = totalDiasMes - hoje.getDate() + 1; // pode gastar: hoje ainda está disponível
    } else if (this.periodoSelecionado < hoje) {
      diasDecorridos = totalDiasMes;
      diasRestantes = 0;
    } else {
      diasDecorridos = 0;
      diasRestantes = totalDiasMes;
    }

    this.diasDecorridos.set(diasDecorridos);
    this.diasRestantesMes.set(diasRestantes);
    this.mediaDiaria.set(diasDecorridos ? this.totalDespesa() / diasDecorridos : 0);
    this.projecao.set(this.mediaDiaria() * totalDiasMes);
  }
}
