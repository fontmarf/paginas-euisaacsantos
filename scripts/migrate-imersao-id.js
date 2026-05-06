/**
 * Backfill de imersao_id em cct_vendas e cct_leads.
 *
 * PRÉ-REQUISITO: rode primeiro no Supabase SQL Editor:
 *   ALTER TABLE cct_vendas ADD COLUMN IF NOT EXISTS imersao_id varchar;
 *   ALTER TABLE cct_leads  ADD COLUMN IF NOT EXISTS imersao_id varchar;
 *
 * Depois:
 *   node --env-file=.env scripts/migrate-imersao-id.js
 */

import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE,
  { auth: { persistSession: false, autoRefreshToken: false } }
)

async function run() {
  console.log('Backfill cct_vendas → imersao_id = "01" (rows sem valor)...')
  const { error: e1, count: c1 } = await supabase
    .from('cct_vendas')
    .update({ imersao_id: '01' })
    .is('imersao_id', null)
    .select('id', { count: 'exact', head: true })
  if (e1) throw new Error('cct_vendas: ' + e1.message)
  console.log(`  cct_vendas: ${c1 ?? '?'} rows marcadas como I1`)

  console.log('Backfill cct_leads → imersao_id = "01" (rows sem valor)...')
  const { error: e2, count: c2 } = await supabase
    .from('cct_leads')
    .update({ imersao_id: '01' })
    .is('imersao_id', null)
    .select('id', { count: 'exact', head: true })
  if (e2) throw new Error('cct_leads: ' + e2.message)
  console.log(`  cct_leads: ${c2 ?? '?'} rows marcadas como I1`)

  console.log('\nBackfill concluído.')
}

run().catch((e) => { console.error(e.message); process.exit(1) })
