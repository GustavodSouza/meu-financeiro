import { ChangeDetectorRef, Component, DestroyRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Subscription } from 'rxjs';

import { DateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableDataSource } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { BrDateAdapter } from '../../utils/br-date-adapter';
import { Dialog } from '../../components/common/dialog/dialog';
import { DeletarDespesa } from '../../components/common/dialog/templates/deletar-despesa/deletar-despesa';
import { NovaDespesa as NovaDespesaComponent } from '../../components/common/dialog/templates/nova-despesa/nova-despesa';
import { Despesas as DespesaTabela, Tabela } from '../../components/common/tabela/tabela';
import { DespesasService } from '../../services/despesas.service';
import { DataUtil } from '../../utils/data.util';
import { ColunaExcel, ExcelExportService, FORMATO_MOEDA_BRL } from '../../services/excel.service';
import { CategoriasService } from '../../services/categorias.service';
import { Categoria } from '../../models/categoria.model';

@Component({
  selector: 'app-despesas',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatDatepickerModule,
    CurrencyPipe,
    MatTooltipModule,
    MatSnackBarModule,
    Tabela,
    NovaDespesaComponent,
    DeletarDespesa,
  ],
  templateUrl: './despesas.html',
  styleUrl: './despesas.scss',
  providers: [
    provideNativeDateAdapter(),
    { provide: DateAdapter, useClass: BrDateAdapter },
  ],
  standalone: true
})
export class Despesas implements OnInit {
  @ViewChild(NovaDespesaComponent)
  novaDespesaCmp!: NovaDespesaComponent;

  @ViewChild(DeletarDespesa)
  deletarDespesaCmp!: DeletarDespesa;

  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly despesaService = inject(DespesasService);
  private readonly _snackBar = inject(MatSnackBar);
  readonly dialog = inject(MatDialog);
  private excelService = inject(ExcelExportService);
  private categoriaService = inject(CategoriasService);

  dataSource = new MatTableDataSource<DespesaTabela>([]);
  dialogRef?: MatDialogRef<Dialog>;

  readonly isMobile = signal(false);
  readonly totalDespesasMesAnterior = signal(0);
  readonly percentualRelacaoMesAnterior = signal(0);
  readonly mesAnterior = signal('');

  public periodoSelecionado: Date = new Date();
  public despesaExcluir: DespesaTabela | null = null;
  readonly excluindo = signal(false);

  private todasCategorias: Array<Categoria> = [];

  /** Busca em andamento: cancelada quando outra começa, para uma resposta antiga não sobrescrever a nova. */
  private carregamento?: Subscription;

  /** Ano escolhido no seletor; só vira período quando o mês também é escolhido. */
  private anoEmSelecao: number | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.carregamento?.unsubscribe());
  }

  async ngOnInit(): Promise<void> {
    this.carregarDespesas();
    this.carregarCategorias();
    this.iniciarBreakpoint();
  }

  private iniciarBreakpoint(): void {
    this.breakpointObserver.observe(Breakpoints.Handset).subscribe((result) => {
      this.isMobile.set(result.matches);
    });
  }

  private carregarDespesas(): void {
    this.carregamento?.unsubscribe();

    this.carregamento = this.despesaService.getDespesas(this.periodoSelecionado).subscribe(({ despesas, totalAtual, totalMesAnterior }) => {
      this.dataSource.data = despesas.map(despesa => ({
        id: despesa.id,
        descricao: despesa.descricao,
        data: new Date(despesa.data).toLocaleDateString('pt-BR'),
        preco: despesa.preco,
        categoria: despesa.categoria
      }));

      this.totalDespesasMesAnterior.set(totalMesAnterior);

      this.calcularPercentualRelacaoMesAnterior(totalAtual, totalMesAnterior);

      this.obtemMesAnteriorExtenso();
    });
  }

  private calcularPercentualRelacaoMesAnterior(totalDespesasAtual: number, totalDespesasMesAnterior: number): void {
    const totalPorcentagem: number = (totalDespesasAtual - totalDespesasMesAnterior) / (totalDespesasMesAnterior || 1) * 100;

    this.percentualRelacaoMesAnterior.set(parseFloat(totalPorcentagem.toFixed(2)));
  }

  private obtemMesAnteriorExtenso(): void {
    const mesAnterior = new Date(this.periodoSelecionado.getFullYear(), this.periodoSelecionado.getMonth() - 1, 1);

    const mes = mesAnterior.toLocaleDateString('pt-BR', {
      month: 'long'
    });

    this.mesAnterior.set(mes.charAt(0).toUpperCase() + mes.slice(1));
  }

  onAnoSelecionado(ano: Date): void {
    // Não altera o período ainda: se o seletor for fechado sem escolher o mês,
    // o cabeçalho mostraria o ano novo com as despesas do período antigo.
    this.anoEmSelecao = ano.getFullYear();
  }

  onMesSelecionado(mes: Date, datepicker: MatDatepicker<Date>): void {
    const ano = this.anoEmSelecao ?? mes.getFullYear();
    this.anoEmSelecao = null;
    this.periodoSelecionado = new Date(ano, mes.getMonth(), 1);
    datepicker.close();
    this.carregarDespesas();
  }

  openDialogNovaDespesa(): void {
    this.novaDespesaCmp.abrirNova();
  }

  openDialogEditar(id: string): void {
    this.novaDespesaCmp.abrirEdicao(id);
  }

  /** Chamado pelo (salvo) do NovaDespesa. */
  onDespesaSalva(): void {
    this.carregarDespesas();
  }

  closeDialog(): void {
    this.dialogRef?.close();
  }

  resetarPeriodo(): void {
    this.periodoSelecionado = new Date();
    this.carregarDespesas();
  }

  openDialogExcluir(despesa: DespesaTabela): void {
    this.despesaExcluir = despesa;

    // Garante que o @Input() despesa do DeletarDespesa já esteja atualizado
    // antes do MatDialog renderizar o conteúdo (ver contentTemplate/buttonsTemplate).
    this.changeDetectorRef.detectChanges();

    this.dialogRef = this.dialog.open(Dialog, {
      width: '400px',
      data: {
          titulo: 'Excluir Despesa',
          content: this.deletarDespesaCmp.contentTemplate,
          buttons: this.deletarDespesaCmp.buttonsTemplate,
          edit: true
        },
      });
  }

  excluirDespesa(): void {
    // A guarda é no método, não só no [disabled]: dois cliques no mesmo tick
    // chegam aqui antes de o botão ser re-renderizado como desabilitado.
    if (!this.despesaExcluir || this.excluindo()) {
      return;
    }

    this.definirExcluindo(true);

    this.despesaService.deleteDespesa(this.despesaExcluir.id).then(() => {
      this.definirExcluindo(false);
      this.carregarDespesas();
      this.closeDialog();
      this.despesaExcluir = null;
      this._snackBar.open('Despesa deletada com sucesso!', 'Fechar', { duration: 4000 });
    }).catch((error) => {
      this.definirExcluindo(false);
      console.error('Erro ao deletar despesa:', error);
      this._snackBar.open('Erro ao deletar despesa. Por favor, tente novamente.', 'Fechar', { duration: 4000 });
    });
  }

  /** Enquanto exclui, trava os botões e impede fechar o diálogo (ESC, clique fora e o X do Dialog). */
  private definirExcluindo(valor: boolean): void {
    this.excluindo.set(valor);

    if (this.dialogRef) {
      this.dialogRef.disableClose = valor;
    }
  }

  obterTotalDespesas(): number {
    return this.dataSource.data.reduce((total, despesa) => total + despesa.preco, 0);
  }

  obterValorMaiorDespesa(): number {
    return this.dataSource.data.reduce((maior, despesa) => Math.max(maior, despesa.preco), 0);
  }

  /** 0 quando o mês não tem despesas. */
  obterValorMenorDespesa(): number {
    return this.obterMenorDespesa()?.preco ?? 0;
  }

  obterMaiorDespesa(): DespesaTabela | undefined {
    return this.dataSource.data.reduce((maior, despesa) => {
      return despesa.preco > (maior?.preco ?? 0) ? despesa : maior;
    }, undefined as DespesaTabela | undefined);
  }

  obterMenorDespesa(): DespesaTabela | undefined {
    return this.dataSource.data.reduce((menor, despesa) => {
      return !menor || despesa.preco < menor.preco ? despesa : menor;
    }, undefined as DespesaTabela | undefined);
  }

  /** Média por dia decorrido do mês selecionado, com o mesmo cálculo do Dashboard. */
  obterMediaDespesas(): number {
    const diasDecorridos = DataUtil.diasDecorridosNoMes(this.periodoSelecionado);
    return diasDecorridos ? this.obterTotalDespesas() / diasDecorridos : 0;
  }

  copyValue(value: number): void {
    const input = document.createElement('input');
    input.value = value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);

    this._snackBar.open('Valor copiado!', 'Fechar', { duration: 4000 });
  }

  exportar (): void {
    const colunas: ColunaExcel<DespesaTabela>[] = [
      { cabecalho: 'Descrição', campo: 'descricao' },
      { cabecalho: 'Data', campo: 'data' },
      { cabecalho: 'Categoria', campo: 'categoria', formatar: (categoria) => this.categoriaService.obterNomeCategoria(categoria, this.todasCategorias) },
      { cabecalho: 'Preço', campo: 'preco', formatoNumero: FORMATO_MOEDA_BRL, largura: 15 },
    ];

    this.excelService.exportToExcel(this.dataSource.data, colunas, {
      nomeArquivo: `despesas-${this.mesRef.toLowerCase()}-${this.anoRef}`,
      nomePlanilha: `${this.mesRef} ${this.anoRef}`,
    });
  }

  carregarCategorias(): void {
    this.categoriaService.getCategorias().subscribe((resp) => {
      this.todasCategorias = resp;
    })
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

  get corNegativa(): boolean {
    return this.percentualRelacaoMesAnterior() > 0;
  }

  get corPositiva(): boolean {
    return this.percentualRelacaoMesAnterior() < 0;
  }
}
