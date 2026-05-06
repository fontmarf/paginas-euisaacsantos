import { getRedis } from './_redis.js'

// Endpoint admin pra ajustes manuais.
// Ações:
//   action=get          → lê estado completo (respeita imersao:ativa)
//   action=get_state    → lê todas as keys de todas as imersões + ativa
//   action=archive_to_i1 → arquiva dados atuais em imersao:01:* e ativa I2
//   action=set_ativa&value=02 → troca imersao:ativa manualmente
//   action=incr&key=K&by=1
//   action=set&key=K&value=V

const LOTES_I2 = [
  { id: 1, nome: '1° Lote', preco:  9, vagas_max: 50, checkout: 'https://checkout.ticto.app/OF2C85B97', offer_code: 'OF2C85B97' },
  { id: 2, nome: '2° Lote', preco: 15, vagas_max: 50, checkout: 'https://checkout.ticto.app/OE6189E11', offer_code: 'OE6189E11' },
  { id: 3, nome: '3° Lote', preco: 19, vagas_max: 50, checkout: 'https://checkout.ticto.app/O7C22AADF', offer_code: 'O7C22AADF' },
]
const MESA_I2 = { total: 15, preco: 197, checkout: 'https://checkout.ticto.app/O4CB25B0C', offer_code: 'O4CB25B0C' }

export default async function handler(req, res) {
  const token = req.query.token
  if (!process.env.ADMIN_SECRET || token !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'unauthorized' })
  }

  const action = req.query.action || 'get'
  const r = getRedis()

  try {
    if (action === 'get') {
      const ativa = await r.get('imersao:ativa')
      const vk = ativa ? `imersao:${ativa}:vendas`      : 'imersao:vendas'
      const mk = ativa ? `imersao:${ativa}:mesa:vendas`  : 'mesa:vendas'
      const ck = ativa ? `imersao:${ativa}:config`       : 'imersao:config'
      const mck = ativa ? `imersao:${ativa}:mesa:config` : 'mesa:config'
      const [vendas, mesa, imersaoConfig, mesaConfig] = await Promise.all([
        r.get(vk), r.get(mk), r.get(ck), r.get(mck),
      ])
      return res.status(200).json({
        imersao_ativa: ativa || null,
        vendas: parseInt(vendas || '0', 10),
        mesa_vendas: parseInt(mesa || '0', 10),
        imersao_config: JSON.parse(imersaoConfig || '[]'),
        mesa_config: JSON.parse(mesaConfig || '{}'),
      })
    }

    if (action === 'get_state') {
      const keys = [
        'imersao:ativa',
        'imersao:config', 'imersao:vendas', 'mesa:config', 'mesa:vendas',
        'imersao:01:config', 'imersao:01:vendas', 'imersao:01:mesa:config', 'imersao:01:mesa:vendas',
        'imersao:02:config', 'imersao:02:vendas', 'imersao:02:mesa:config', 'imersao:02:mesa:vendas',
      ]
      const vals = await Promise.all(keys.map((k) => r.get(k)))
      const state = {}
      keys.forEach((k, i) => { state[k] = vals[i] })
      return res.status(200).json({ state })
    }

    if (action === 'archive_to_i1') {
      const i1Exists = await r.exists('imersao:01:config')
      if (!i1Exists) {
        const [cfg, v, mcfg, mv] = await Promise.all([
          r.get('imersao:config'), r.get('imersao:vendas'),
          r.get('mesa:config'),   r.get('mesa:vendas'),
        ])
        await Promise.all([
          r.set('imersao:01:config',      cfg  || '[]'),
          r.set('imersao:01:vendas',      v    || '0'),
          r.set('imersao:01:mesa:config', mcfg || '{}'),
          r.set('imersao:01:mesa:vendas', mv   || '0'),
        ])
      }
      await r.set('imersao:02:config',      JSON.stringify(LOTES_I2))
      await r.set('imersao:02:mesa:config', JSON.stringify(MESA_I2))
      if (!await r.exists('imersao:02:vendas'))      await r.set('imersao:02:vendas', 0)
      if (!await r.exists('imersao:02:mesa:vendas')) await r.set('imersao:02:mesa:vendas', 0)
      await r.set('imersao:ativa', '02')
      return res.status(200).json({ ok: true, imersao_ativa: '02', i1_already_existed: !!i1Exists })
    }

    if (action === 'set_ativa') {
      const val = req.query.value
      if (!val) return res.status(400).json({ error: 'value obrigatório (ex: 01 ou 02)' })
      await r.set('imersao:ativa', val)
      return res.status(200).json({ ok: true, imersao_ativa: val })
    }

    if (action === 'incr') {
      const key = req.query.key
      const by = parseInt(req.query.by || '1', 10)
      if (!key) return res.status(400).json({ error: 'key obrigatória' })
      const newValue = await r.incrby(key, by)
      return res.status(200).json({ key, value: newValue })
    }

    if (action === 'set') {
      const key = req.query.key
      const value = req.query.value
      if (!key || value === undefined) return res.status(400).json({ error: 'key e value obrigatórios' })
      await r.set(key, value)
      return res.status(200).json({ key, value })
    }

    return res.status(400).json({ error: `action desconhecida: ${action}` })
  } catch (err) {
    console.error('[api/admin]', err)
    res.status(500).json({ error: err.message })
  }
}
