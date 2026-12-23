import { Injectable, inject, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { FIREBASE_AUTH } from '../firebase/firebase.providers';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(FIREBASE_AUTH);
  private readonly googleProvider = new GoogleAuthProvider();

  private readonly currentUserSignal = signal<User | null>(this.auth.currentUser);
  readonly currentUser = this.currentUserSignal.asReadonly();

  private readonly authReady: Promise<User | null>;
  private authInitialized = false;

  constructor() {
    this.authReady = new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(this.auth, (user) => {
        this.currentUserSignal.set(user);
        this.authInitialized = true;
        resolve(user);
        unsubscribe();
      });
    });

    onAuthStateChanged(this.auth, (user) => this.currentUserSignal.set(user));
  }

  waitForAuthInit(): Promise<User | null> {
    if (this.authInitialized) {
      return Promise.resolve(this.currentUserSignal());
    }

    return this.authReady;
  }

  /**
   * Usuário logado, aguardando a inicialização do Auth. Lança erro se não houver usuário:
   * use antes de gravar, para a operação falhar em vez de "dar certo" sem fazer nada.
   */
  async usuarioObrigatorio(): Promise<User> {
    const user = await this.waitForAuthInit();

    if (!user) {
      throw new Error('Usuário não autenticado.');
    }

    return user;
  }

  /**
   * Pré-carrega o iframe de autenticação do Firebase. Sem isso, o primeiro clique em
   * "Entrar com o Google" espera o iframe carregar antes do window.open e o navegador
   * deixa de considerar a abertura como resposta ao clique, bloqueando o popup.
   * Usa um método interno do SDK (não há API pública para isso); falhas são ignoradas.
   */
  prepararLogin(): void {
    const resolver = (this.auth as unknown as {
      _popupRedirectResolver?: { _initialize?: (auth: unknown) => Promise<unknown> };
    })._popupRedirectResolver;

    resolver?._initialize?.(this.auth)?.catch(() => undefined);
  }

  async loginWithGoogle(): Promise<User> {
    const credential = await signInWithPopup(this.auth, this.googleProvider);
    return credential.user;
  }

  logout(): Promise<void> {
    return signOut(this.auth);
  }
}
