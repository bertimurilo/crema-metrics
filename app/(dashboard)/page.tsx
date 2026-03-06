import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { todayISO, formatEuros, formatPct, formatKg } from '@/lib/utils'
import { AlertTriangle, TrendingUp, TrendingDown, Scale, Euro } from 'lucide-react'
import type { ResumenDiario, ReporteDiario } from '@/lib/types/database'

export const revalidate = 0

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: tienda } = await supabase
    .from('tiendas')
    .select('id, modo_precio')
    .eq('owner_id', user.id)
    .single<{ id: string; modo_precio: string }>()

  if (!tienda) redirect('/login')

  const hoy = todayISO()

  const { data: resumen } = await supabase
    .from('resumen_diario')
    .select('*')
    .eq('tienda_id', tienda.id)
    .eq('fecha', hoy)
    .single<ResumenDiario>()

  const { data: sabores } = await supabase
    .from('reporte_diario')
    .select('*')
    .eq('tienda_id', tienda.id)
    .eq('fecha', hoy)
    .order('lucro', { ascending: false })
    .returns<ReporteDiario[]>()

  const alertas = sabores?.filter(
    s => s.sin_lote || s.pendiente_cierre || s.pesaje_inconsistente
  ) ?? []

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-white">Dashboard</h1>
          <p className="text-gray-400 mt-1">
            {new Date(hoy + 'T12:00:00').toLocaleDateString('es-ES', {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
          </p>
        </div>
        <a
          href="/pesajes"
          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors"
        >
          <Scale className="w-4 h-4" />
          Registrar pesaje
        </a>
      </div>

      {alertas.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center gap-2 text-amber-400 font-medium text-sm mb-2">
            <AlertTriangle className="w-4 h-4" />
            {alertas.length} alertas pendientes
          </div>
          {alertas.map((s) => (
            <div key={s.sabor_id} className="text-sm text-gray-400">
              <span className="text-white font-medium">{s.sabor}</span>
              {s.sin_lote && ' · Sin lote de producción'}
              {s.pendiente_cierre && ' · Pendiente de cierre'}
              {s.pesaje_inconsistente && ' · Pesaje inconsistente'}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Ingresos estimados" value={resumen ? formatEuros(resumen.total_ingresos) : '—'} icon={<Euro className="w-4 h-4" />} />
        <KpiCard label="Coste (COGS)" value={resumen ? formatEuros(resumen.total_cogs) : '—'} muted />
        <KpiCard label="Lucro del día" value={resumen ? formatEuros(resumen.total_lucro) : '—'} positive={resumen ? resumen.total_lucro > 0 : null} icon={resumen && resumen.total_lucro > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />} />
        <KpiCard label="Margen" value={resumen ? formatPct(resumen.margen_total_pct) : '—'} positive={resumen ? (resumen.margen_total_pct ?? 0) >= 50 : null} />
      </div>

      <div className="rounded-lg border border-fondo-border overflow-hidden">
        <div className="px-5 py-4 border-b border-fondo-border flex items-center justify-between">
          <h2 className="font-semibold text-white">Ranking por sabor</h2>
          <span className="text-xs text-gray-500">{hoy}</span>
        </div>
        {!sabores || sabores.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <Scale className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-white">Sin pesajes hoy</p>
            <p className="text-sm mt-1">Registra el peso de apertura para empezar.</p>
            <a href="/pesajes" className="inline-block mt-4 px-4 py-2 bg-amber-500 text-black text-sm font-semibold rounded-md hover:bg-amber-400 transition-colors">
              Ir a pesajes
            </a>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fondo-border bg-fondo-muted">
                  {['Sabor', 'Kg consumidos', 'Ingresos', 'Coste/kg', 'COGS', 'Lucro', 'Margen', 'Estado'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-fondo-border">
                {sabores.map((s) => (
                  <tr key={s.sabor_id} className="hover:bg-fondo-muted transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{s.sabor}</td>
                    <td className="px-4 py-3 text-gray-400">{formatKg(s.kg_consumidos)}</td>
                    <td className="px-4 py-3 text-white">{formatEuros(s.ingresos)}</td>
                    <td className="px-4 py-3 text-gray-400">
                      {s.coste_por_kg ? formatEuros(s.coste_por_kg) + '/kg' : <span className="text-amber-400">Sin lote</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-400">{formatEuros(s.cogs)}</td>
                    <td className={`px-4 py-3 font-semibold ${s.lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatEuros(s.lucro)}
                    </td>
                    <td className={`px-4 py-3 font-medium ${(s.margen_pct ?? 0) >= 50 ? 'text-green-400' : (s.margen_pct ?? 0) >= 30 ? 'text-amber-400' : 'text-red-400'}`}>
                      {formatPct(s.margen_pct)}
                    </td>
                    <td className="px-4 py-3">
                      {s.pendiente_cierre && (
                        <span className="px-2 py-0.5 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">Abierto</span>
                      )}
                      {s.pesaje_inconsistente && (
                        <span className="px-2 py-0.5 rounded text-xs bg-red-500/10 text-red-400 border border-red-500/20">Pesaje</span>
                      )}
                      {!s.pendiente_cierre && !s.pesaje_inconsistente && !s.sin_lote && (
                        <span className="px-2 py-0.5 rounded text-xs bg-green-500/10 text-green-400 border border-green-500/20">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function KpiCard({ label, value, icon, positive, muted }: {
  label: string
  value: string
  icon?: React.ReactNode
  positive?: boolean | null
  muted?: boolean
}) {
  return (
    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{label}</p>
        {icon && (
          <span className={positive === true ? 'text-green-400' : positive === false ? 'text-red-400' : 'text-gray-500'}>
            {icon}
          </span>
        )}
      </div>
      <p className={`text-2xl font-semibold ${muted ? 'text-gray-400' : positive === true ? 'text-green-400' : positive === false ? 'text-red-400' : 'text-white'}`}>
        {value}
      </p>
    </div>
  )
}