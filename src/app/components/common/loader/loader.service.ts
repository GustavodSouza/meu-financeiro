import { computed, Injectable, signal } from "@angular/core";
import { defer, finalize, Observable } from "rxjs";

/**
 * Loader global. Cada carregamento recebe uma marca própria e o loader fica visível
 * enquanto houver alguma pendente: quando várias buscas rodam juntas, a primeira que
 * termina remove só a própria marca e não esconde o loader das outras.
 */
@Injectable({
  providedIn: 'root',
})
export class LoaderService {
  private readonly pendentes = signal<ReadonlySet<symbol>>(new Set());

  public readonly isLoading = computed(() => this.pendentes().size > 0);

  /** Mostra o loader enquanto o Observable estiver ativo (até completar, falhar ou ser cancelado). */
  public track<T>(source$: Observable<T>): Observable<T> {
    return defer(() => {
      const marca = this.adicionar();
      return source$.pipe(finalize(() => this.remover(marca)));
    });
  }

  /** Mostra o loader até a Promise da ação terminar, com sucesso ou erro. */
  public async run<T>(action: () => Promise<T>): Promise<T> {
    const marca = this.adicionar();

    try {
      return await action();
    } finally {
      this.remover(marca);
    }
  }

  private adicionar(): symbol {
    const marca = Symbol('carregamento');
    this.pendentes.update((atual) => new Set(atual).add(marca));
    return marca;
  }

  private remover(marca: symbol): void {
    this.pendentes.update((atual) => {
      const proximo = new Set(atual);
      proximo.delete(marca);
      return proximo;
    });
  }
}
