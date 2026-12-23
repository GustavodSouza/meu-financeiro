import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { FirebaseError } from 'firebase/app';
import { AuthService } from '../../core/auth/auth.service';

const MENSAGENS_ERRO: Record<string, string> = {
  'auth/unauthorized-domain':
    'Este domínio não está autorizado no Firebase. Adicione-o em Authentication > Settings > Authorized domains.',
  'auth/popup-blocked': 'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.',
  'auth/popup-closed-by-user': 'A janela de login foi fechada antes de concluir.',
  'auth/cancelled-popup-request': 'A janela de login foi fechada antes de concluir.',
  'auth/network-request-failed': 'Falha de conexão. Verifique sua internet e tente novamente.',
  'auth/operation-not-allowed': 'O login com Google não está habilitado no Firebase.',
  'auth/invalid-api-key': 'A chave de API do Firebase é inválida para este ambiente.',
};

@Component({
  selector: 'app-login',
  imports: [MatButtonModule, MatCardModule, MatIconModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.authService.prepararLogin();
  }

  async loginWithGoogle(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      await this.authService.loginWithGoogle();
      await this.router.navigateByUrl('/dashboard');
    } catch (erro) {
      console.error('Falha no login com Google:', erro);
      const codigo = erro instanceof FirebaseError ? erro.code : '';
      this.error.set(MENSAGENS_ERRO[codigo] ?? 'Não foi possível entrar com o Google. Tente novamente.');
    } finally {
      this.loading.set(false);
    }
  }
}
