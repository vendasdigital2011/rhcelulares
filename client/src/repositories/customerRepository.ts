import { supabase } from '../services/supabaseClient.js';
import type { Customer, CustomerDevice } from '../types.js';
import { INITIAL_CUSTOMERS } from '../data/erpData.js';

export class CustomerRepository {
  private static readonly UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  private static mapFromDb(row: any): Customer {
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      cpf: row.cpf || undefined,
      email: row.email || undefined,
      purchasedDevices: Array.isArray(row.purchased_devices) ? row.purchased_devices : [],
      totalSpent: Number(row.total_spent || 0),
      lastPurchaseDate: row.last_purchase_date || (row.created_at ? new Date(row.created_at).toLocaleDateString('pt-BR') : ''),
      notes: row.notes || undefined,
      birthday: row.birthday || undefined,
    };
  }

  static async getAll(): Promise<Customer[]> {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('name');

      if (error) {
        console.warn('Erro ao consultar Supabase (customers), usando fallback:', error.message);
        return INITIAL_CUSTOMERS;
      }

      return (data || []).map(this.mapFromDb);
    } catch {
      return INITIAL_CUSTOMERS;
    }
  }

  static async create(customer: Customer): Promise<{ success: boolean; data?: Customer; error?: string }> {
    try {
      const payload = {
        ...(this.UUID_PATTERN.test(customer.id) ? { id: customer.id } : {}),
        name: customer.name,
        phone: customer.phone,
        cpf: customer.cpf || null,
        email: customer.email || null,
        total_spent: customer.totalSpent || 0,
        last_purchase_date: customer.lastPurchaseDate || new Date().toLocaleDateString('pt-BR'),
        notes: customer.notes || null,
        birthday: customer.birthday || null,
      };

      const { data, error } = await supabase
        .from('customers')
        .insert([payload])
        .select()
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data: this.mapFromDb(data) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Falha inesperada ao salvar cliente.' };
    }
  }

  static async update(id: string, customer: Customer): Promise<{ success: boolean; data?: Customer; error?: string }> {
    try {
      if (!this.UUID_PATTERN.test(id)) {
        return { success: false, error: 'Identificador do cliente inválido.' };
      }

      const { data, error } = await supabase
        .from('customers')
        .update({
          name: customer.name,
          phone: customer.phone,
          cpf: customer.cpf || null,
          email: customer.email || null,
          notes: customer.notes || null,
          birthday: customer.birthday || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data: this.mapFromDb(data) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Falha inesperada ao atualizar cliente.' };
    }
  }

  /**
   * Atualiza ou cadastra cliente após realização de venda no PDV
   */
  static async recordPurchase(
    name: string,
    phone: string,
    amount: number,
    deviceModel?: string,
    imei?: string,
    customerId?: string
  ): Promise<Customer | null> {
    try {
      const cleanPhone = (phone || '').replace(/\D/g, '');
      const trimmedName = (name || '').trim();
      const isAnonymous = !trimmedName || trimmedName.toLowerCase() === 'consumidor final';

      // Se for Consumidor Final anônimo sem telefone, não vincula a clientes reais nem altera LTV
      if (isAnonymous && cleanPhone.length < 8 && !customerId) {
        return null;
      }

      let existing: any = null;

      if (customerId) {
        const { data } = await supabase.from('customers').select('*').eq('id', customerId).maybeSingle();
        existing = data;
      }

      if (!existing && cleanPhone.length >= 8) {
        const { data } = await supabase.from('customers').select('*').ilike('phone', `%${cleanPhone}%`).limit(1);
        if (data && data.length > 0) existing = data[0];
      }

      if (!existing && !isAnonymous && trimmedName.length >= 3) {
        const { data } = await supabase.from('customers').select('*').ilike('name', trimmedName).limit(1);
        if (data && data.length > 0) existing = data[0];
      }

      const newDeviceEntry: CustomerDevice = {
        model: deviceModel || 'iPhone',
        imei: imei || undefined,
        purchaseDate: new Date().toLocaleDateString('pt-BR'),
        batteryHealth: 100,
        value: amount,
      };

      if (existing) {
        const newTotalSpent = Number(existing.total_spent || 0) + amount;
        await supabase
          .from('customers')
          .update({
            total_spent: newTotalSpent,
            last_purchase_date: new Date().toLocaleDateString('pt-BR'),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        return {
          ...this.mapFromDb(existing),
          totalSpent: newTotalSpent,
          lastPurchaseDate: new Date().toLocaleDateString('pt-BR'),
        };
      } else if (!isAnonymous) {
        const newCust: Customer = {
          id: `cust-${Date.now()}`,
          name: trimmedName,
          phone,
          purchasedDevices: [newDeviceEntry],
          totalSpent: amount,
          lastPurchaseDate: new Date().toLocaleDateString('pt-BR'),
        };
        const created = await this.create(newCust);
        return created.success && created.data ? created.data : null;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Reverte o valor da compra quando a venda for cancelada/estornada
   */
  static async revertPurchase(name: string, phone: string, amount: number, customerId?: string): Promise<void> {
    try {
      const cleanPhone = (phone || '').replace(/\D/g, '');
      const trimmedName = (name || '').trim();
      const isAnonymous = !trimmedName || trimmedName.toLowerCase() === 'consumidor final';

      if (isAnonymous && cleanPhone.length < 8 && !customerId) {
        return;
      }

      let existing: any = null;

      if (customerId) {
        const { data } = await supabase.from('customers').select('*').eq('id', customerId).maybeSingle();
        existing = data;
      }

      if (!existing && cleanPhone.length >= 8) {
        const { data } = await supabase.from('customers').select('*').ilike('phone', `%${cleanPhone}%`).limit(1);
        if (data && data.length > 0) existing = data[0];
      }

      if (!existing && !isAnonymous && trimmedName.length >= 3) {
        const { data } = await supabase.from('customers').select('*').ilike('name', trimmedName).limit(1);
        if (data && data.length > 0) existing = data[0];
      }

      if (existing) {
        const newTotalSpent = Math.max(0, Number(existing.total_spent || 0) - amount);
        await supabase
          .from('customers')
          .update({
            total_spent: newTotalSpent,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
      }
    } catch {
      // Fallback
    }
  }
}
