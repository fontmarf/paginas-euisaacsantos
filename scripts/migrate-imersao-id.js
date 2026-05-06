/**
 * Adiciona coluna imersao_id em cct_vendas e cct_leads,
 * e faz backfill de todas as rows existentes como '01'.
 *
 * Rodar uma vez:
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
  console.log('1. Adicionando coluna imersao_id em cct_vendas...')
  const { error: e1 } = await supabase.rpc('exec_sql', {
    sql: `ALTER TABLE cct_vendas ADD COLUMN IF NOT EXISTS imersao_id varchar;`
  })
  if (e1) throw new Error('cct_vendas ALTER: ' + e1.message)

  console.log('2. Adicionando coluna imersao_id em cct_leads...')
  const { error: e2 } = await supabase.rpc('exec_sql', {
    sql: `ALTER TABLE cct_leads ADD COLUMN IF NOT EXISTS imersao_id varchar;`
  })
  if (e2) throw new Error('cct_leads ALTER: ' + e2.message)

  console.log('3. Backfill cct_vendas → imersao_id = "01"...')
  const { error: e3, count: c3 } = await supabase
    .from('cct_vendas')
    .update({ imersao_id: '01' })
    .is('imersao_id', null)
  if (e3) throw new Error('cct_vendas UPDATE: ' + e3.message)
  console.log(`   ${c3 ?? 'n'} rows atualizadas`)

  console.log('4. Backfill cct_leads → imersao_id = "01"...')
  const { error: e4, count: c4 } = await supabase
    .from('cct_leads')
    .update({ imersao_id: '01' })
    .is('imersao_id', null)
  if (e4) throw new Error('cct_leads UPDATE: ' + e4.message)
  console.log(`   ${c4 ?? 'n'} rows atualizadas`)

  console.log('\nMigração concluída.')
}

run().catch((e) => { console.error(e.message); process.exit(1) })
