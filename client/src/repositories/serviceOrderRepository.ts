import { supabase } from '../services/supabaseClient.js';
import type { 
  ServiceOrder, 
  OSStatus, 
  OSQuoteServiceItem, 
  OSQuotePartItem, 
  OSClientApproval,
  OSStatusHistoryEntry 
} from '../types.js';
import { PartRepository } from './partRepository.js';
import { WarrantyRepository } from './warrantyRepository.js';

export const INITIAL_SERVICE_ORDERS_RICH: ServiceOrder[] = [];

function toDbStatus(status?: OSStatus): string {
  switch (status) {
    case 'aberta':
    case 'received':
      return 'received';
    case 'aguardando_diagnostico':
    case 'em_diagnostico':
    case 'aguardando_orcamento':
    case 'aguardando_aprovacao':
    case 'aprovada':
    case 'diagnosing':
      return 'diagnosing';
    case 'aguardando_pecas':
    case 'em_reparo':
    case 'waiting_parts':
      return 'waiting_parts';
    case 'em_testes':
    case 'pronta':
    case 'ready':
      return 'ready';
    case 'entregue':
    case 'cancelada':
    case 'reprovada':
    case 'delivered':
      return 'delivered';
    default:
      return 'received';
  }
}

function fromDbStatus(dbStatus?: string, realStatus?: OSStatus): OSStatus {
  if (realStatus) return realStatus;
  switch (dbStatus) {
    case 'received':
      return 'aberta';
    case 'diagnosing':
      return 'em_diagnostico';
    case 'waiting_parts':
      return 'aguardando_pecas';
    case 'ready':
      return 'pronta';
    case 'delivered':
      return 'entregue';
    default:
      return 'aberta';
  }
}

function packMetadata(os: Partial<ServiceOrder>): any {
  return {
    checklist: os.checklistItems || [],
    realStatus: os.status || 'aberta',
    accessoriesReceived: os.accessoriesReceived || null,
    deviceType: os.deviceType || 'Smartphone',
    brand: os.brand || 'Apple',
    imei2: os.imei2?.replace(/\D/g, '') || null,
    serialNumber: os.serialNumber || null,
    deviceOwnerType: os.deviceOwnerType || 'customer',
    stockDeviceId: os.stockDeviceId || null,
    physicalCondition: os.physicalCondition || null,
    quoteServices: os.quoteServices || [],
    quoteParts: os.quoteParts || [],
    subtotalServices: os.subtotalServices || 0,
    subtotalParts: os.subtotalParts || 0,
    discount: os.discount || 0,
    clientApproval: os.clientApproval || { status: 'pending' },
    partsConsumed: Boolean(os.partsConsumed),
    finalTestsSummary: os.finalTestsSummary || null,
    deliveryNotes: os.deliveryNotes || null,
    deliveredTo: os.deliveredTo || null,
    deliveredBy: os.deliveredBy || null,
    paymentMethod: os.paymentMethod || null,
    paymentStatus: os.paymentStatus || 'pending',
    estimatedDeliveryDate: os.estimatedDeliveryDate || null,
    readyDate: os.readyDate || null,
    deliveredDate: os.deliveredDate || null,
    warrantyDays: os.warrantyDays || 90,
    warrantyId: os.warrantyId || null,
    internalNotes: os.internalNotes || null,
    statusHistory: os.statusHistory || [],
  };
}

export class ServiceOrderRepository {
  private static localOrders: ServiceOrder[] = [...INITIAL_SERVICE_ORDERS_RICH];

  private static mapFromDb(row: any): ServiceOrder {
    const meta = (row.entry_checklist && typeof row.entry_checklist === 'object' && !Array.isArray(row.entry_checklist))
      ? row.entry_checklist
      : null;

    const checklistItems = meta?.checklist 
      || (Array.isArray(row.entry_checklist) ? row.entry_checklist : undefined)
      || (Array.isArray(row.checklist_items) ? row.checklist_items : undefined);

    const realStatus: OSStatus | undefined = meta?.realStatus;

    return {
      id: row.id,
      osNumber: row.os_number,
      customerId: row.customer_id || undefined,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      customerCpf: row.customer_cpf || undefined,
      deviceType: row.device_type || meta?.deviceType || 'Smartphone',
      brand: row.brand || meta?.brand || 'Apple',
      deviceModel: row.device_model,
      imei: row.imei || undefined,
      imei2: row.imei2 || meta?.imei2 || undefined,
      serialNumber: row.serial_number || meta?.serialNumber || undefined,
      color: row.color || undefined,
      deviceOwnerType: row.device_owner_type || meta?.deviceOwnerType || 'customer',
      stockDeviceId: row.stock_device_id || meta?.stockDeviceId || undefined,
      physicalCondition: row.physical_condition || meta?.physicalCondition || undefined,
      reportedIssue: row.reported_issue || row.defect_reported || '',
      accessoriesReceived: row.accessories_received || meta?.accessoriesReceived || undefined,
      checklistCount: row.checklist_count || 13,
      checklistItems: Array.isArray(checklistItems) ? checklistItems : undefined,
      technician: row.technician_name || 'Técnico Responsável',
      status: fromDbStatus(row.status, realStatus),
      statusHistory: Array.isArray(row.status_history) ? row.status_history : (meta?.statusHistory || undefined),
      technicalDiagnosis: row.technical_diagnosis || undefined,
      serviceExecuted: row.service_executed || undefined,
      quoteServices: Array.isArray(row.quote_services) ? row.quote_services : (meta?.quoteServices || undefined),
      quoteParts: Array.isArray(row.quote_parts) ? row.quote_parts : (meta?.quoteParts || undefined),
      subtotalServices: Number(row.subtotal_services || meta?.subtotalServices || 0),
      subtotalParts: Number(row.subtotal_parts || meta?.subtotalParts || 0),
      discount: Number(row.discount || meta?.discount || 0),
      estimatedValue: Number(row.estimated_value || row.total_price || 0),
      finalValue: row.final_value ? Number(row.final_value) : (meta?.finalValue ? Number(meta.finalValue) : undefined),
      clientApproval: row.client_approval || meta?.clientApproval || undefined,
      partsConsumed: Boolean(row.parts_consumed ?? meta?.partsConsumed),
      finalTestsSummary: row.final_tests_summary || meta?.finalTestsSummary || undefined,
      deliveryNotes: row.delivery_notes || meta?.deliveryNotes || undefined,
      deliveredTo: row.delivered_to || meta?.deliveredTo || undefined,
      deliveredBy: row.delivered_by || meta?.deliveredBy || undefined,
      paymentMethod: row.payment_method || meta?.paymentMethod || undefined,
      paymentStatus: row.payment_status || meta?.paymentStatus || 'pending',
      entryDate: row.entry_date || (row.created_at ? new Date(row.created_at).toLocaleDateString('pt-BR') : ''),
      estimatedDeliveryDate: row.estimated_delivery_date || meta?.estimatedDeliveryDate || undefined,
      readyDate: row.ready_date || meta?.readyDate || undefined,
      deliveredDate: row.delivered_date || meta?.deliveredDate || undefined,
      warrantyDays: Number(row.warranty_days || meta?.warrantyDays || 90),
      warrantyId: row.warranty_id || meta?.warrantyId || undefined,
      internalNotes: row.internal_notes || meta?.internalNotes || undefined,
      createdAt: row.created_at,
    };
  }

  static async getAll(): Promise<ServiceOrder[]> {
    try {
      const { data, error } = await supabase
        .from('service_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data || data.length === 0) {
        return this.localOrders;
      }

      const mapped = data.map(this.mapFromDb);
      this.localOrders = mapped;
      return mapped;
    } catch {
      return this.localOrders;
    }
  }

  static async getById(id: string): Promise<ServiceOrder | undefined> {
    const all = await this.getAll();
    return all.find(os => os.id === id);
  }

  static async create(os: ServiceOrder): Promise<{ success: boolean; data?: ServiceOrder }> {
    const newOS: ServiceOrder = {
      ...os,
      id: os.id || `os-${Date.now()}`,
      status: os.status || 'aberta',
      checklistCount: os.checklistCount || 13,
      entryDate: os.entryDate || new Date().toLocaleDateString('pt-BR'),
      createdAt: os.createdAt || new Date().toISOString(),
      statusHistory: os.statusHistory || [
        {
          id: `h-${Date.now()}`,
          toStatus: os.status || 'aberta',
          changedAt: new Date().toLocaleString('pt-BR'),
          changedBy: os.technician || 'Hiago',
          notes: 'Abertura da Ordem de Serviço',
        }
      ],
    };

    try {
      const dbStatus = toDbStatus(newOS.status);
      const meta = packMetadata(newOS);

      const baseRow: any = {
        id: newOS.id,
        os_number: newOS.osNumber,
        customer_id: newOS.customerId || null,
        customer_name: newOS.customerName,
        customer_phone: newOS.customerPhone || '00000000000',
        device_model: newOS.deviceModel,
        imei: newOS.imei?.replace(/\D/g, '') || null,
        color: newOS.color || null,
        technician_name: newOS.technician || 'André Técnico',
        status: dbStatus,
        checklist_count: newOS.checklistCount || 13,
        entry_checklist: meta,
        reported_issue: newOS.reportedIssue,
        technical_diagnosis: newOS.technicalDiagnosis || null,
        service_executed: newOS.serviceExecuted || null,
        estimated_value: newOS.estimatedValue || 0,
        final_value: newOS.finalValue || null,
        entry_date: newOS.entryDate || new Date().toLocaleDateString('pt-BR'),
        delivered_date: newOS.deliveredDate || null,
      };

      const { error } = await supabase.from('service_orders').insert([baseRow]);

      if (error) {
        console.warn('Falha ao salvar OS no Supabase:', error.message);
      }

      this.localOrders.unshift(newOS);
      return { success: true, data: newOS };
    } catch (e: any) {
      console.warn('Erro ao criar OS:', e);
      this.localOrders.unshift(newOS);
      return { success: true, data: newOS };
    }
  }

  // ----------------------------------------------------
  // MÁQUINA DE ESTADOS & REGRAS DE TRANSIÇÃO
  // ----------------------------------------------------
  static async updateStatus(
    id: string, 
    newStatus: OSStatus, 
    notes?: string, 
    operatorName: string = 'André Técnico',
    extraData?: Partial<ServiceOrder>
  ): Promise<{ success: boolean; error?: string }> {
    const os = this.localOrders.find(o => o.id === id);
    if (!os) return { success: false, error: 'Ordem de Serviço não encontrada' };

    // REGRA DE TRANSIÇÃO 1: Não permitir início de reparo se orçamento não aprovado
    if (newStatus === 'em_reparo') {
      const isApproved = os.clientApproval?.status === 'approved' || os.status === 'aprovada';
      if (!isApproved && !extraData?.clientApproval) {
        return { 
          success: false, 
          error: 'Operação bloqueada: O orçamento ainda não foi aprovado pelo cliente. Registre a aprovação formal antes de iniciar o reparo.' 
        };
      }
    }

    // REGRA DE TRANSIÇÃO 2: Ao entrar em reparo, consumir peças do estoque real
    if (newStatus === 'em_reparo' && !os.partsConsumed && os.quoteParts && os.quoteParts.length > 0) {
      for (const partItem of os.quoteParts) {
        if (partItem.partId) {
          try {
            await PartRepository.adjustStock(
              partItem.partId, 
              -partItem.quantity, 
              `Consumo bancada na ${os.osNumber}`, 
              operatorName
            );
            partItem.consumed = true;
          } catch (e) {
            console.warn(`Erro ao baixar peça ${partItem.name}:`, e);
          }
        }
      }
      os.partsConsumed = true;
    }

    // REGRA DE TRANSIÇÃO 3: Se cancelada após consumo de peças, oferecer estorno
    if (newStatus === 'cancelada' && os.partsConsumed && os.quoteParts) {
      for (const partItem of os.quoteParts) {
        if (partItem.partId && partItem.consumed) {
          try {
            await PartRepository.adjustStock(
              partItem.partId, 
              partItem.quantity, 
              `Estorno por cancelamento da ${os.osNumber}`, 
              operatorName
            );
            partItem.consumed = false;
          } catch (e) {
            console.warn(`Erro ao estornar peça ${partItem.name}:`, e);
          }
        }
      }
      os.partsConsumed = false;
    }

    // REGRA DE TRANSIÇÃO 4: Ao entregar equipamento, gerar garantia automaticamente
    if (newStatus === 'entregue' || newStatus === 'delivered') {
      if (!os.deliveredDate) {
        os.deliveredDate = new Date().toLocaleDateString('pt-BR');
      }
      if (!os.warrantyId) {
        try {
          const createdWarranty = await WarrantyRepository.createFromOS(os, 'service', os.warrantyDays || 90);
          os.warrantyId = createdWarranty.id;
        } catch (e) {
          console.warn('Erro ao emitir garantia automática:', e);
        }
      }
    }

    const historyEntry: OSStatusHistoryEntry = {
      id: `h-${Date.now()}`,
      fromStatus: os.status,
      toStatus: newStatus,
      changedAt: new Date().toLocaleString('pt-BR'),
      changedBy: operatorName,
      notes: notes || `Mudança de status para ${newStatus}`,
    };

    const currentHistory = os.statusHistory || [];
    const updatedHistory = [...currentHistory, historyEntry];

    os.status = newStatus;
    os.statusHistory = updatedHistory;

    if (extraData) {
      Object.assign(os, extraData);
    }

    // Persistência no Supabase
    try {
      const dbStatus = toDbStatus(newStatus);
      const meta = packMetadata(os);
      const updates: any = {
        status: dbStatus,
        entry_checklist: meta,
        updated_at: new Date().toISOString(),
      };
      if (os.technicalDiagnosis) updates.technical_diagnosis = os.technicalDiagnosis;
      if (os.serviceExecuted) updates.service_executed = os.serviceExecuted;
      if (os.deliveredDate) updates.delivered_date = os.deliveredDate;
      if (extraData?.finalValue !== undefined) updates.final_value = extraData.finalValue;

      await supabase.from('service_orders').update(updates).eq('id', id);
    } catch (e: any) {
      console.warn('Erro ao atualizar status da OS no Supabase:', e);
    }

    return { success: true };
  }

  // ----------------------------------------------------
  // GESTÃO DE ORÇAMENTO COM REVISÕES
  // ----------------------------------------------------
  static async updateQuote(
    id: string,
    services: OSQuoteServiceItem[],
    parts: OSQuotePartItem[],
    discount: number = 0,
    operatorName: string = 'André Técnico'
  ): Promise<boolean> {
    const os = this.localOrders.find(o => o.id === id);
    if (!os) return false;

    const subtotalServices = services.reduce((acc, s) => acc + (s.subtotal || s.unitPrice * s.quantity), 0);
    const subtotalParts = parts.reduce((acc, p) => acc + (p.subtotal || p.unitPrice * p.quantity), 0);
    const totalAmount = Math.max(0, subtotalServices + subtotalParts - discount);

    os.quoteServices = services;
    os.quoteParts = parts;
    os.subtotalServices = subtotalServices;
    os.subtotalParts = subtotalParts;
    os.discount = discount;
    os.estimatedValue = totalAmount;
    os.finalValue = totalAmount;

    // Se o orçamento foi alterado após aprovação, resetar aprovação para nova validação
    if (os.clientApproval?.status === 'approved') {
      os.clientApproval = {
        status: 'pending',
        notes: `Orçamento revisado em ${new Date().toLocaleString('pt-BR')} por ${operatorName}. Requer nova autorização do cliente.`,
      };
      os.status = 'aguardando_aprovacao';
    }

    try {
      const meta = packMetadata(os);
      await supabase.from('service_orders').update({
        entry_checklist: meta,
        estimated_value: totalAmount,
        final_value: totalAmount,
        status: toDbStatus(os.status),
        updated_at: new Date().toISOString(),
      }).eq('id', id);
    } catch (e: any) {
      console.warn('Erro ao atualizar orçamento da OS no Supabase:', e);
    }

    return true;
  }

  // ----------------------------------------------------
  // REGISTRO FORMAL DE APROVAÇÃO / RECUSA DO CLIENTE
  // ----------------------------------------------------
  static async recordApproval(
    id: string,
    approval: OSClientApproval,
    operatorName: string = 'Hiago'
  ): Promise<boolean> {
    const os = this.localOrders.find(o => o.id === id);
    if (!os) return false;

    os.clientApproval = {
      ...approval,
      registeredBy: operatorName,
      approvedAt: approval.approvedAt || new Date().toLocaleString('pt-BR'),
    };

    const targetStatus: OSStatus = approval.status === 'approved' ? 'aprovada' : 'reprovada';
    return (await this.updateStatus(id, targetStatus, approval.notes, operatorName, { clientApproval: os.clientApproval })).success;
  }
}
