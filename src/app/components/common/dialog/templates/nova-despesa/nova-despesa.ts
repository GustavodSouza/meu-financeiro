import { Component, inject, OnInit, output, signal, TemplateRef, ViewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { DateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Categorias } from '../../../../../models/categoria.model';
import { CategoriasService } from '../../../../../services/categorias.service';
import { DespesasService, NovaDespesa as NovaDespesaDados } from '../../../../../services/despesas.service';
import { CurrencyMaskDirective } from '../../../../../directives/currency-mask.directive';
import { BrDateAdapter } from '../../../../../utils/br-date-adapter';
import { Dialog } from '../../dialog';

/**
 * Fluxo completo de nova/editar despesa: dono do formulário, abre o diálogo,
 * grava pelo DespesasService e emite `salvo` para a página recarregar seus dados.
 *
 * Uso: `<app-nova-despesa (salvo)="recarregar()" />` e, via @ViewChild,
 * `abrirNova()` ou `abrirEdicao(id)`.
 */
@Component({
  selector: 'app-nova-despesa',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    MatDatepickerModule,
    CurrencyMaskDirective
  ],
  providers: [
    provideNativeDateAdapter(),
    { provide: DateAdapter, useClass: BrDateAdapter },
  ],
  templateUrl: './nova-despesa.html',
  styleUrl: './nova-despesa.scss',
  standalone: true
})
export class NovaDespesa implements OnInit {

  /** Emitido depois que a despesa foi adicionada ou atualizada com sucesso. */
  readonly salvo = output<void>();

  @ViewChild('formTemplate', { static: true }) formTemplate!: TemplateRef<unknown>;
  @ViewChild('buttonsTemplate', { static: true }) buttonsTemplate!: TemplateRef<unknown>;

  readonly form = new FormGroup({
    id: new FormControl(''),
    descricao: new FormControl('', [Validators.required]),
    data: new FormControl<Date | null>(null, [Validators.required]),
    preco: new FormControl(0, [Validators.required, Validators.min(0.01)]),
    categoria: new FormControl('', [Validators.required]),
    observacao: new FormControl(''),
  });

  public categorias: Categorias = [];

  readonly salvando = signal(false);

  private readonly categoriaService = inject(CategoriasService);
  private readonly despesaService = inject(DespesasService);
  private readonly breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  private dialogRef?: MatDialogRef<Dialog>;

  ngOnInit(): void {
    this.categoriaService.getCategorias().subscribe((categorias) => {
      this.categorias = categorias;
    });
  }

  /**
   * Categorias do select: só as ativas (sem o campo ativo conta como ativa), mais a categoria
   * atual da despesa em edição, para não apagar o valor de uma despesa antiga.
   */
  get categoriasSelecionaveis(): Categorias {
    const atual = this.form.controls.categoria.value;
    return this.categorias.filter((categoria) => categoria.ativo !== false || categoria.id === atual);
  }

  get editando(): boolean {
    return !!this.form.controls.id.value;
  }

  abrirNova(): void {
    this.form.reset({ id: '', preco: 0 });
    this.abrirDialog('Nova Despesa');
  }

  abrirEdicao(id: string): void {
    this.despesaService.getDespesasById(id).subscribe((despesa) => {
      if (!despesa) {
        this.snackBar.open('Despesa não encontrada.', 'Fechar', { duration: 4000 });
        return;
      }

      this.form.reset({
        id: despesa.id,
        descricao: despesa.descricao,
        categoria: despesa.categoria,
        data: despesa.data,
        preco: despesa.preco,
        observacao: despesa.observacao ?? '',
      });

      this.abrirDialog('Editar Despesa');
    });
  }

  async salvar(): Promise<void> {
    // A guarda é no método, não só no [disabled]: dois cliques no mesmo tick
    // chegam aqui antes de o botão ser re-renderizado como desabilitado.
    if (this.salvando()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { id, descricao, categoria, data, preco, observacao } = this.form.getRawValue();

    const despesa: NovaDespesaDados = {
      descricao: descricao!,
      categoria: categoria!,
      data: data!,
      preco: preco!,
      observacao: observacao ?? '',
    };

    const acao = id ? 'atualizar' : 'adicionar';

    this.definirSalvando(true);

    try {
      if (id) {
        await this.despesaService.updateDespesa(id, despesa);
      } else {
        await this.despesaService.addDespesa(despesa);
      }
    } catch (error) {
      console.error(`Erro ao ${acao} despesa:`, error);
      this.snackBar.open(`Erro ao ${acao} despesa. Por favor, tente novamente.`, 'Fechar', { duration: 4000 });
      return;
    } finally {
      this.definirSalvando(false);
    }

    this.snackBar.open(id ? 'Despesa atualizada com sucesso!' : 'Despesa adicionada com sucesso!', 'Fechar', { duration: 4000 });
    this.fechar();
    this.salvo.emit();
  }

  fechar(): void {
    if (this.salvando()) {
      return;
    }

    this.dialogRef?.close();
    this.dialogRef = undefined;
  }

  /** Enquanto grava, trava os botões e impede fechar o diálogo (ESC, clique fora e o X do Dialog, que respeita disableClose). */
  private definirSalvando(valor: boolean): void {
    this.salvando.set(valor);

    if (this.dialogRef) {
      this.dialogRef.disableClose = valor;
    }
  }

  private abrirDialog(titulo: string): void {
    this.dialogRef = this.dialog.open(Dialog, {
      width: '600px',
      data: {
        titulo,
        content: this.formTemplate,
        buttons: this.buttonsTemplate
      },
    });
  }
}
