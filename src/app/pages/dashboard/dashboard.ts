import { Component, computed, DestroyRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map, Subscription } from 'rxjs';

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
  public orcamentoPadrao = signal<number>(0);
  public orcamentoRestante = computed(() => this.orcamentoPadrao() - this.totalDespesa());
  public porcentagemValorConsumido = computed(() => {
    const orcamento = this.orcamentoPadrao();
    return orcamento ? Math.round((this.totalDespesa() / orcamento) * 100) : 0;
  });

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

  /** Busca em andamento: cancelada quando outra começa, para uma resposta antiga não sobrescrever a nova. */
  private carregamento?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.carregamento?.unsubscribe());
  }

  ngOnInit(): void {
    this.carregarDespesas(new Date());
    // O orçamento padrão vale para todos os meses: busca uma vez só, não a cada troca de mês.
    this.buscarOrcamentoPadrao();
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

  private carregarDespesas(mesSelecionado: Date): void {
    this.carregamento?.unsubscribe();

    this.carregamento = this.despesaService.getDespesas(mesSelecionado, { incluirTotalMesAnterior: false }).subscribe(({ totalAtual, despesas }) => {
      this.totalDespesa.set(totalAtual);
      this.despesas.set(despesas);
      this.calcularDiasDoMes();
    });
  }

  buscarOrcamentoPadrao(): void {
    this.orcamentosService.buscaOrcamentoPadrao().subscribe((resp) => {
      this.orcamentoPadrao.set(resp?.valor || 0);
    });
  }

  private calcularDiasDoMes(): void {
    const hoje = new Date();
    const ano = this.periodoSelecionado.getFullYear();
    const mes = this.periodoSelecionado.getMonth();
    const totalDiasMes = new Date(ano, mes + 1, 0).getDate();

    // Média: hoje conta como decorrido (mesmo cálculo da tela de Despesas).
    const diasDecorridos = DataUtil.diasDecorridosNoMes(this.periodoSelecionado, hoje);

    let diasRestantes: number;

    if (this.periodoEhAtual) {
      diasRestantes = totalDiasMes - hoje.getDate() + 1; // pode gastar: hoje ainda está disponível
    } else if (this.periodoSelecionado < hoje) {
      diasRestantes = 0;
    } else {
      diasRestantes = totalDiasMes;
    }

    this.diasDecorridos.set(diasDecorridos);
    this.diasRestantesMes.set(diasRestantes);
    this.mediaDiaria.set(diasDecorridos ? this.totalDespesa() / diasDecorridos : 0);
    this.projecao.set(this.mediaDiaria() * totalDiasMes);
  }
}
