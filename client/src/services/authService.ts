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
const STORAGE_KEY_PWD_HASHES = 'hiago_crm_pwd_hashes';
const STORAGE_KEY_USER_PROFILE = 'hiago_auth_user';

// Hashes SHA-256 (salted) das credenciais padrão para não expor senha em texto claro no bundle
const DEFAULT_CREDENTIAL_HASHES: Record<string, string> = {
  'hiago@loja.com': '2e1070e145f71853c687b2565b9659b55412fc929b2ddfb384a3c2d96f59842a',
};

function sha256Fallback(message: string): string {
  const utf8 = new TextEncoder().encode(message);
  const words: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    words[i >> 2] |= utf8[i] << (24 - (i % 4) * 8);
  }
  const bitLen = utf8.length * 8;
  words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let i = 0; i < words.length; i += 16) {
    const w = new Array<number>(64);
    for (let t = 0; t < 16; t++) w[t] = words[i + t] | 0;
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

async function hashCredential(email: string, password: string): Promise<string> {
  const input = `hiago-iphones:${email.trim().toLowerCase()}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback para ambientes sem WebCrypto (ex: HTTP em rede local)
    }
  }
  return sha256Fallback(input);
}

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

// Perfis pré-configurados do sistema
export const DEMO_USERS: Record<UserRole, AuthUser> = {
  admin: {
    userId: '4817d1cf-1c96-4f0d-ad58-5fda53f509ff',
    tenantId: 'tenant-001',
    name: 'Hiago (Responsável)',
    email: 'hiago@loja.com',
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
   * Verifica credencial contra hash salvo localmente (após troca de senha) ou hash padrão
   */
  private static getSavedHashes(): Record<string, string> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PWD_HASHES);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {};
  }

  private static async verifyLocalCredential(email: string, password: string): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const savedHashes = this.getSavedHashes();
    const expectedHash = savedHashes[cleanEmail] || DEFAULT_CREDENTIAL_HASHES[cleanEmail];
    if (!expectedHash) return false;
    const inputHash = await hashCredential(cleanEmail, password);
    return inputHash === expectedHash;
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
          (cleanEmail === 'hiago@loja.com' || cleanEmail.includes('admin')
            ? 'admin'
            : cleanEmail.includes('tec')
              ? 'technician'
              : 'seller');

        const authUser: AuthUser = {
          userId: authData.user.id,
          tenantId: metadata.tenantId || 'tenant-001',
          name: metadata.name || (cleanEmail === 'hiago@loja.com' ? 'Hiago (Responsável)' : cleanEmail.split('@')[0]),
          email: authData.user.email || cleanEmail,
          role,
          storeName: metadata.storeName || 'Hiago iPhones - Matriz Centro',
        };

        this.setSession(authUser, authData.session?.access_token);
        return authUser;
      }
    } catch {
      // Supabase Auth offline ou aguardando confirmação de e-mail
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

    // 3. Validação por hash SHA-256 das credenciais configuradas no sistema
    const matched = Object.values(DEMO_USERS).find(u => u.email.toLowerCase() === cleanEmail);
    if (matched && (await this.verifyLocalCredential(cleanEmail, password))) {
      this.setSession(matched, 'crm-session-token');
      return matched;
    }

    throw new Error('E-mail ou senha inválidos. Verifique suas credenciais.');
  }

  /**
   * Altera a senha do usuário autenticado (Supabase Auth + atualização local por hash)
   */
  public static async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = this.getCurrentUser();
    if (!user) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    if (!currentPassword) {
      throw new Error('Informe sua senha atual.');
    }
    if (newPassword.length < 8) {
      throw new Error('A nova senha deve ter no mínimo 8 caracteres.');
    }

    const cleanEmail = user.email.trim().toLowerCase();

    // Verifica se há sessão ativa no Supabase Auth
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error: checkErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: currentPassword,
        });
        if (checkErr) {
          throw new Error('Senha atual incorreta.');
        }

        const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
        if (updateErr) {
          throw new Error(updateErr.message || 'Falha ao atualizar senha no Supabase Auth.');
        }

        const savedHashes = this.getSavedHashes();
        savedHashes[cleanEmail] = await hashCredential(cleanEmail, newPassword);
        localStorage.setItem(STORAGE_KEY_PWD_HASHES, JSON.stringify(savedHashes));
        return;
      }
    } catch (err: any) {
      if (err?.message === 'Senha atual incorreta.' || err?.message?.includes('Supabase Auth')) {
        throw err;
      }
    }

    // Valida senha atual localmente antes de substituir
    const savedHashes = this.getSavedHashes();
    const hasKnownHash = Boolean(savedHashes[cleanEmail] || DEFAULT_CREDENTIAL_HASHES[cleanEmail]);
    if (hasKnownHash && !(await this.verifyLocalCredential(cleanEmail, currentPassword))) {
      throw new Error('Senha atual incorreta.');
    }

    savedHashes[cleanEmail] = await hashCredential(cleanEmail, newPassword);
    localStorage.setItem(STORAGE_KEY_PWD_HASHES, JSON.stringify(savedHashes));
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
    localStorage.removeItem(STORAGE_KEY_USER_PROFILE);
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

