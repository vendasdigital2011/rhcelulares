import { createClient } from '../client/node_modules/@supabase/supabase-js/dist/index.mjs';

const SUPABASE_URL = 'https://bytmvqvydxealupmvlme.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xnG6KZJgB4jiRhMgyxSUFA_NbSPfsjX';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function sanitize() {
  console.log('=== SANITIZING PRODUCTION SUPABASE DATABASE ===');

  // 1. Delete QA device
  console.log('1. Cleaning QA devices...');
  const { data: delDev, error: delDevErr } = await supabase
    .from('devices')
    .delete()
    .or('imei.eq.990000000000010,model.ilike.%QA_CLAUDE%')
    .select();
  console.log('Deleted QA devices:', delDev?.length, delDevErr || 'OK');

  // 2. Delete QA product
  console.log('2. Cleaning QA products...');
  const { data: delProd, error: delProdErr } = await supabase
    .from('products')
    .delete()
    .or('sku.eq.QA-CLAUDE-CAP-01,name.ilike.%QA_CLAUDE%')
    .select();
  console.log('Deleted QA products:', delProd?.length, delProdErr || 'OK');

  // 3. Delete QA customers
  console.log('3. Cleaning QA customers...');
  const { data: delCust, error: delCustErr } = await supabase
    .from('customers')
    .delete()
    .ilike('name', '%QA_CLAUDE%')
    .select();
  console.log('Deleted QA customers:', delCust?.length, delCustErr || 'OK');

  // 4. Delete QA suppliers
  console.log('4. Cleaning QA suppliers...');
  const { data: delSupp, error: delSuppErr } = await supabase
    .from('suppliers')
    .delete()
    .ilike('name', '%QA_CLAUDE%')
    .select();
  console.log('Deleted QA suppliers:', delSupp?.length, delSuppErr || 'OK');

  // 5. Regularize Sale VD-2092
  console.log('5. Regularizing Sale VD-2092 to cancelled...');
  const { data: updSale, error: updSaleErr } = await supabase
    .from('sales')
    .update({
      status: 'cancelled',
      cancellation_reason: 'Estorno regularizado - Saída de caixa já havia sido registrada em 12/11/2026',
      cancelled_at: '2026-11-12T01:15:14.916+00:00',
      cancelled_by: 'Hiago'
    })
    .eq('sale_number', 'VD-2092')
    .select();
  console.log('Updated VD-2092:', updSale, updSaleErr || 'OK');

  // 6. Regularize Customer Robson
  console.log('6. Regularizing Customer Robson (total_spent = 0, last_purchase_date = null)...');
  const { data: updRobson, error: updRobsonErr } = await supabase
    .from('customers')
    .update({
      total_spent: 0,
      last_purchase_date: null
    })
    .eq('id', 'f80488c9-e244-4914-bce3-49bbec93eeb3')
    .select();
  console.log('Updated Robson:', updRobson, updRobsonErr || 'OK');

  // 7. Close orphan cash register 60b7dd66...
  console.log('7. Closing stale orphan cash register 60b7dd66...');
  const { data: updReg, error: updRegErr } = await supabase
    .from('cash_registers')
    .update({
      status: 'closed',
      closed_at: '2026-11-12T11:43:04.803905+00:00',
      closing_notes: 'Fechamento automático de caixa órfão anterior ao caixa a59dfc6b',
      closing_cash_counted: 0,
      closing_difference: 0
    })
    .eq('id', '60b7dd66-a425-4ac4-9c75-f2946bb2bb99')
    .select();
  console.log('Closed orphan cash register:', updReg, updRegErr || 'OK');

  // 8. Verify open cash registers now
  const { data: openRegs } = await supabase
    .from('cash_registers')
    .select('*')
    .eq('status', 'open');
  console.log('Remaining open registers (should be exactly 1):', openRegs?.length, openRegs?.map(r => ({ id: r.id, opened_at: r.opened_at })));

  console.log('=== SANITIZATION COMPLETE ===');
}

sanitize().catch(console.error);
