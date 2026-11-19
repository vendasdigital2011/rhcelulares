-- ==============================================================================
-- HIAGO IPHONES ERP — SUPABASE ROW LEVEL SECURITY (RLS) HARDENING SCRIPT
-- Objetivo: Fechar acesso anônimo público (USING true) e proteger o banco
-- Data: 19/11/2026
-- ==============================================================================

-- 1. Habilitar RLS em todas as tabelas operacionais e sensíveis
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_registers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;

-- 2. Remover políticas públicas permissivas anteriores (DROP OLD POLICIES)
DROP POLICY IF EXISTS "Public Full Access devices" ON public.devices;
DROP POLICY IF EXISTS "Public Full Access sales" ON public.sales;
DROP POLICY IF EXISTS "Public Full Access sale_items" ON public.sale_items;
DROP POLICY IF EXISTS "Public Full Access customers" ON public.customers;
DROP POLICY IF EXISTS "Public Full Access suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Public Full Access cash_registers" ON public.cash_registers;
DROP POLICY IF EXISTS "Public Full Access cash_transactions" ON public.cash_transactions;
DROP POLICY IF EXISTS "Public Full Access service_orders" ON public.service_orders;
DROP POLICY IF EXISTS "Public Full Access products" ON public.products;
DROP POLICY IF EXISTS "Public Full Access parts" ON public.parts;

-- 3. POLÍTICA: Vitrine Pública / Catálogo (Apenas leitura de aparelhos disponíveis na vitrine)
CREATE POLICY "Public Read Showcase Devices" ON public.devices
  FOR SELECT
  TO anon
  USING (is_showcase_public = true AND status = 'available');

-- 4. POLÍTICAS: Acesso Autenticado Completo (Operadores, Vendedores e Administradores)
-- Aplicável aos usuários que fazem login via Supabase Auth (auth.role() = 'authenticated')

CREATE POLICY "Authenticated Full Access devices" ON public.devices
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access sales" ON public.sales
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access sale_items" ON public.sale_items
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access customers" ON public.customers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access suppliers" ON public.suppliers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access cash_registers" ON public.cash_registers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access cash_transactions" ON public.cash_transactions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access service_orders" ON public.service_orders
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access products" ON public.products
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated Full Access parts" ON public.parts
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Revogar permissões perigosas do role anon
REVOKE DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;
