import { AfterViewInit, Component, effect, EventEmitter, inject, Input, Output, ViewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatCardModule } from '@angular/material/card';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { defer, map } from 'rxjs';
import { MonetarioUtil } from '../../../utils/monetario.util';
import { DataUtil } from '../../../utils/data.util';
import { CurrencyMaskDirective } from '../../../directives/currency-mask.directive';

import { AsyncPipe, CurrencyPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

export interface Despesas {
  id: string;
  descricao: string;
  data: string;
  preco: number;
  categoria?: string;
  acoes?: string;
}

@Component({
  selector: 'app-tabela',
  imports: [
    MatTableModule,
    MatPaginatorModule,
    MatCardModule,
    MatSortModule,
    MatIconModule,
    CurrencyPipe,
    AsyncPipe,
    FormsModule,
    CurrencyMaskDirective
  ],
  templateUrl: './tabela.html',
  styleUrl: './tabela.scss',
  standalone: true
})
export class Tabela implements AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  // O MatSort só existe na versão desktop (dentro do @if), então é ligado ao dataSource quando aparece.
  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  displayedColumns: string[] = ['descricao', 'data', 'preco', 'acoes'];
  filterColumns: string[] = ['descricao-filtro', 'data-filtro', 'preco-filtro', 'acoes-filtro'];
  dataSource = new MatTableDataSource<Despesas>([]);
  trackBy = (index: number, el: Despesas) => el.id;

  filtros = {
    descricao: '',
    data: '',
    preco: null as number | null,
  };

  @Input()
  set dados(dados: Despesas[] | null) {
    this.dataSource.data = dados ?? [];
  }

  @Output() acaoEditar = new EventEmitter<string>();
  @Output() acaoExcluir = new EventEmitter<Despesas>();

  private _liveAnnouncer = inject(LiveAnnouncer);
  private breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false }
  );

  // Linhas já filtradas e paginadas, usadas pela lista de cards no mobile.
  // defer: reconecta ao dataSource quando a lista aparece, pois a mat-table chama disconnect() ao ser destruída.
  readonly linhas$ = defer(() => this.dataSource.connect());

  constructor() {
    this.dataSource.filterPredicate = (element, filter) => {
      const filtros = JSON.parse(filter) as typeof this.filtros;
      return (
        element.descricao.toLowerCase().includes(filtros.descricao.trim().toLowerCase()) &&
        this.correspondeAData(element.data, filtros.data) &&
        MonetarioUtil.correspondeAoFiltro(element.preco, filtros.preco)
      );
    };

    // O layout mobile só tem a busca por descrição: ao entrar nele, limpa os filtros de
    // data e preço, que continuariam valendo sem nenhum campo visível para desfazê-los.
    effect(() => {
      if (this.isMobile() && (this.filtros.data || this.filtros.preco)) {
        this.filtros = { ...this.filtros, data: '', preco: null };
        this.aplicarFiltro();
      }
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  aplicarFiltro(): void {
    this.dataSource.filter = JSON.stringify(this.filtros);
  }

  /**
   * O input type="date" entrega "aaaa-mm-dd" (ou "" quando vazio/incompleto) e a linha
   * guarda a data como "dd/mm/aaaa": converte o filtro e compara a data exata.
   */
  private correspondeAData(dataLinha: string, filtroIso: string): boolean {
    const data = DataUtil.lerDataIso(filtroIso);
    return !data || dataLinha === DataUtil.formatarDataBr(data);
  }

  openDialogEditar(element: Despesas): void {
    this.acaoEditar.emit(element.id);
  }

  openDialogExcluir(element: Despesas): void {
    this.acaoExcluir.emit(element);
  }

  sortTable(sortState: Sort) {
    if (sortState.direction) {
      this._liveAnnouncer.announce(`Sorted ${sortState.direction}ending`);
    } else {
      this._liveAnnouncer.announce('Sorting cleared');
    }
  }
}
