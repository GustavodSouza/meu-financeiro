import { AfterViewInit, Component, DestroyRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { Navbar } from '../components/navbar/navbar';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { Router, RouterLink, RouterModule, RouterOutlet } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { MenuService } from '../components/services/menu.service';
import { AuthService } from '../core/auth/auth.service';
// Import nomeado: o build leva só o campo version, não o package.json inteiro.
import { version } from '../../../package.json';
import { MatListModule, MatNavList } from '@angular/material/list';

interface IMenu {
  label: string,
  icon: string,
  exact: boolean,
  path: string
}

@Component({
  selector: 'app-layout',
  imports: [
    MatButtonModule,
    MatInputModule,
    Navbar,
    MatSidenavContainer,
    MatSidenav,
    MatSidenavContent,
    RouterOutlet,
    MatNavList,
    MatIcon,
    MatListModule,
    RouterModule,
    RouterLink
],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
  standalone: true,
})
export class Layout implements OnInit, AfterViewInit {
  @ViewChild('drawer')
  drawer!: MatSidenav;

  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly isMobile = signal(false);
  readonly versao = version;

  itensMenu: Array<IMenu> = [
    {
      label: 'Dashboard',
      icon: 'home',
      path: '/dashboard',
      exact: true
    },
    {
      label: 'Despesas',
      icon: 'receipt_long',
      path: '/despesas',
      exact: false
    },
    {
      label: 'Configurações',
      icon: 'settings',
      path: '/configuracoes',
      exact: false
    }
  ]

  constructor(private menuService: MenuService) {}

  ngOnInit(): void {
    // takeUntilDestroyed: sem ele, cada logout + login deixava assinaturas antigas mexendo num drawer destruído.
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      this.isMobile.set(result.matches);

      if (result.matches) {
        this.menuService.close();
      } else {
        this.menuService.open();
      }
    });
  }

  ngAfterViewInit(): void {
    this.menuService.opened$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(async (opened) => {
      if (opened) {
        await this.drawer.open();
      } else {
        await this.drawer.close();
      }
    });
  }

  onDrawerOpenedChange(opened: boolean): void {
    if (opened) {
      this.menuService.open();
    } else {
      this.menuService.close();
    }
  }

  async logout(): Promise<void> {
    await this.authService.logout();
    await this.router.navigateByUrl('/login');
  }

  onNavLinkClick(): void {
    if (this.isMobile()) {
      this.menuService.close();
    }
  }
}
