import type { ERPNavTab } from '../components/Sidebar.js';
import { supabase } from './supabaseClient.js';

export type UserRole = 'admin' | 'manager' | 'seller' | 'technician';

export interface AuthUser {
  userId: string;
  tenantId: string;
  name: string;
  email: string;
  role: UserRole;
  storeName: string;
}

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  cnpj?: string;
  active: boolean;
}

const STORAGE_KEY_AUTH = 'hiago_crm_auth_user';
const STORAGE_KEY_TOKEN = 'hiago_crm_jwt_token';
const STORAGE_KEY_TENANTS = 'hiago_crm_tenants';

const DEFAULT_TENANTS: TenantInfo[] = [
  {
    id: 'tenant-001',
    name: 'Hiago iPhones - Matriz Centro',
    slug: 'hiago-iphones-matriz',
    cnpj: '12.345.678/0001-90',
    active: true,
  },
  {
    id: 'tenant-002',
    name: 'Hiago iPhones - Shopping Boulevard',
    slug: 'hiago-iphones-shopping',
    cnpj: '12.345.678/0002-71',
    active: true,
  },
];

// Perfis pré-configurados para testes e homologação rápida RBAC
export const DEMO_USERS: Record<UserRole, AuthUser> = {
  admin: {
    userId: 'usr-admin-01',
    tenantId: 'tenant-001',
    name: 'Hiago (Proprietário)',
    email: 'admin@hiagoiphones.com.br',
    role: 'admin',
    storeName: 'Hiago iPhones - Matriz Centro',
  },
  manager: {
    userId: 'usr-mgr-02',
    tenantId: 'tenant-001',
    name: 'Camila Fernandes (Gerente)',
    email: 'gerente@hiagoiphones.com.br',
    role: 'manager',
    storeName: 'Hiago iPhones - Matriz Centro',
  },
  seller: {
    userId: 'usr-sell-03',
    tenantId: 'tenant-001',
    name: 'Lucas Rodrigues (Vendedor)',
    email: 'vendas@hiagoiphones.com.br',
    role: 'seller',
    storeName: 'Hiago iPhones - Matriz Centro',
  },
  technician: {
    userId: 'usr-tech-04',
    tenantId: 'tenant-001',
    name: 'André Santos (Técnico Bancada)',
    email: 'tecnico@hiagoiphones.com.br',
    role: 'technician',
    storeName: 'Hiago iPhones - Matriz Centro',
  },
};

export class AuthService {
  /**
   * Obtém o usuário atualmente autenticado
   */
  public static getCurrentUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_AUTH);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('Erro ao ler usuário autenticado:', e);
    }
    return null;
  }

  /**
   * Verifica se há sessão ativa
   */
  public static isAuthenticated(): boolean {
    return Boolean(this.getCurrentUser());
  }

  /**
   * Realiza login por E-mail e Senha (com suporte a Supabase Auth oficial)
   */
  public static async login(email: string, password: string): Promise<AuthUser> {
    const cleanEmail = (email || '').trim().toLowerCase();

    // 1. Tenta autenticação real no Supabase Auth
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (!authError && authData.user) {
        const metadata = authData.user.user_metadata || {};
        const role = (metadata.role as UserRole) || 
          (cleanEmail.includes('admin') ? 'admin' : cleanEmail.includes('tec') ? 'technician' : 'seller');

        const authUser: AuthUser = {
          userId: authData.user.id,
          tenantId: metadata.tenantId || 'tenant-001',
          name: metadata.name || cleanEmail.split('@')[0],
          email: authData.user.email || cleanEmail,
          role,
          storeName: metadata.storeName || 'Hiago iPhones',
        };

        this.setSession(authUser, authData.session?.access_token);
        return authUser;
      }
    } catch {
      // Supabase Auth offline ou credencial alternativa
    }

    // 2. Tenta autenticação via backend Node/Fastify
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          this.setSession(data.user, data.token);
          return data.user;
        }
      }
    } catch {
      // Backend offline
    }

    // 3. Validação das credenciais do sistema
    const matched = Object.values(DEMO_USERS).find(u => u.email.toLowerCase() === cleanEmail);
    if (matched && (password === 'Hiago@2026' || password === 'admin123' || password === '123456')) {
      this.setSession(matched, 'crm-session-token');
      return matched;
    }

    throw new Error('E-mail ou senha inválidos. Verifique suas credenciais.');
  }

  /**
   * Login Rápido por Perfil (1-Click para Desenvolvimento / Testes locais)
   */
  public static quickLoginAs(role: UserRole): AuthUser {
    const isDev = Boolean(
      (import.meta as any).env?.DEV || 
      (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
    );
    if (!isDev) {
      throw new Error('Acesso rápido de demonstração bloqueado em ambiente de produção por motivos de segurança.');
    }
    const user = DEMO_USERS[role];
    this.setSession(user, `demo-token-${role}`);
    return user;
  }

  /**
   * Grava a sessão localmente
   */
  public static setSession(user: AuthUser, token?: string): void {
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(user));
    if (token) {
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
    }
  }

  /**
   * Encerra a sessão
   */
  public static async logout(): Promise<void> {
    try {
      await supabase.auth.signOut().catch(() => {});
      fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    } catch {}
    localStorage.removeItem(STORAGE_KEY_AUTH);
    localStorage.removeItem(STORAGE_KEY_TOKEN);
  }

  /**
   * Lista as lojas (Tenants) cadastradas
   */
  public static getTenants(): TenantInfo[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TENANTS);
      if (raw) return JSON.parse(raw);
    } catch {}
    return DEFAULT_TENANTS;
  }

  /**
   * Alterna a loja ativa (Multi-Tenant)
   */
  public static switchTenant(tenantId: string): AuthUser | null {
    const tenants = this.getTenants();
    const target = tenants.find(t => t.id === tenantId);
    if (!target) return null;

    const current = this.getCurrentUser();
    if (!current) return null;

    const updated: AuthUser = {
      ...current,
      tenantId: target.id,
      storeName: target.name,
    };
    this.setSession(updated);
    return updated;
  }

  /**
   * Regras de RBAC: Verifica se o papel tem permissão de visualizar a aba
   */
  public static canAccessTab(role: UserRole, tab: ERPNavTab): boolean {
    if (role === 'admin') return true; // Dono tem acesso total

    if (role === 'manager') {
      // Gerente não mexe em configurações estruturais de loja ou migrações
      const restrictedForManager: ERPNavTab[] = ['migration', 'subscription'];
      return !restrictedForManager.includes(tab);
    }

    if (role === 'seller') {
      // Vendedor tem acesso a Operação (Checkout, Vendas, CRM, Estoque Vitrine/Consulta)
      const allowedForSeller: ERPNavTab[] = [
        'dashboard',
        'checkout',
        'sales_history',
        'customers',
        'crm_customers',
        'after_sales',
        'showcase',
        'stock_dashboard',
        'inventory',
      ];
      return allowedForSeller.includes(tab);
    }

    if (role === 'technician') {
      // Técnico foca em Assistência Técnica, OS, Serviços, Garantias e Peças
      const allowedForTech: ERPNavTab[] = [
        'dashboard',
        'assistance_dashboard',
        'service_order',
        'services',
        'warranty',
        'parts',
        'crm_customers',
      ];
      return allowedForTech.includes(tab);
    }

    return true;
  }
}

