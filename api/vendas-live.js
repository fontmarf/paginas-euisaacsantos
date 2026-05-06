import { getRedis } from './_redis.js'

export default async function handler(req, res) {
  try {
    const r = getRedis()
    const ativa = await r.get('imersao:ativa')
    const vKey = ativa ? `imersao:${ativa}:vendas`      : 'imersao:vendas'
    const mKey = ativa ? `imersao:${ativa}:mesa:vendas` : 'mesa:vendas'
    const [imersao, mesa] = await Promise.all([r.get(vKey), r.get(mKey)])
    res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=10')
    res.status(200).json({
      imersao: parseInt(imersao || '0', 10),
      mesa: parseInt(mesa || '0', 10),
    })
  } catch (err) {
    console.error('[api/vendas-live]', err)
    res.status(500).json({ error: err.message })
  }
}
