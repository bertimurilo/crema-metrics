'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { todayISO, formatEuros, formatPct } from '@/lib/utils'
import { Download, BarChart3, X } from 'lucide-react'
import type { ResumenDiario, ReporteDiario } from '@/lib/types/database'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'

function primerDiaMes(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

export default function ReportesPage() {
  const supabase = createClient()
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [desde, setDesde] = useState(primerDiaMes())
  const [hasta, setHasta] = useState(todayISO())
  const [resumen, setResumen] = useState<ResumenDiario[]>([])
  const [detalle, setDetalle] = useState<ReporteDiario[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros de tabla detallada
  const [filtroSabor, setFiltroSabor] = useState('')
  const [filtroFecha, setFiltroFecha] = useState('')

  useEffect(() => {
    setFiltroSabor('')
    setFiltroFecha('')
  }, [desde, hasta])

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: tienda } = await supabase.from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)

    const [{ data: res }, { data: det }] = await Promise.all([
      supabase.from('resumen_diario')
        .select('*')
        .eq('tienda_id', tienda.id)
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .returns<ResumenDiario[]>(),
      supabase.from('reporte_diario')
        .select('*')
        .eq('tienda_id', tienda.id)
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: false })
        .order('lucro', { ascending: false })
        .returns<ReporteDiario[]>(),
    ])

    setResumen(res ?? [])
    setDetalle(det ?? [])
    setLoading(false)
  }, [supabase, desde, hasta])

  useEffect(() => { loadData() }, [loadData])

  function exportCSV() {
    if (resumen.length === 0) return
    const headers = ['Fecha', 'Ingresos (€)', 'COGS (€)', 'Lucro (€)', 'Margen (%)', 'Sabores']
    const rows = resumen.map(r => [
      r.fecha,
      r.total_ingresos.toFixed(2),
      r.total_cogs.toFixed(2),
      r.total_lucro.toFixed(2),
      r.margen_total_pct?.toFixed(1) ?? '',
      r.num_sabores,
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lucro-diario-${desde}-${hasta}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totalIngresos = resumen.reduce((s, r) => s + r.total_ingresos, 0)
  const totalCogs = resumen.reduce((s, r) => s + r.total_cogs, 0)
  const totalLucro = resumen.reduce((s, r) => s + r.total_lucro, 0)
  const margenPromedio = totalIngresos > 0 ? (totalLucro / totalIngresos) * 100 : 0

  const chartData = resumen.map(r => ({
    fecha: r.fecha.slice(5), // MM-DD
    lucro: parseFloat(r.total_lucro.toFixed(2)),
    ingresos: parseFloat(r.total_ingresos.toFixed(2)),
  }))

  const saboresUnicos = Array.from(new Set(detalle.map(d => d.sabor))).sort()
  const fechasUnicas = Array.from(new Set(detalle.map(d => d.fecha))).sort().reverse()

  const detalleFiltrado = detalle.filter(d => {
    if (filtroSabor && d.sabor !== filtroSabor) return false
    if (filtroFecha && d.fecha !== filtroFecha) return false
    return true
  })

  const inputClass = 'px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50'

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white">Reportes</h1>
          <p className="text-gray-400 mt-1">Histórico y análisis del período</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-400">Desde</label>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={inputClass} />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-400">Hasta</label>
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={inputClass} />
          </div>
          <button
            onClick={exportCSV}
            disabled={resumen.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] disabled:opacity-50 border border-[hsl(30,8%,18%)] text-white text-sm rounded-md transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPIs del período */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Ingresos totales', value: formatEuros(totalIngresos) },
          { label: 'COGS total', value: formatEuros(totalCogs), muted: true },
          { label: 'Lucro total', value: formatEuros(totalLucro), positive: totalLucro > 0 },
          { label: 'Margen promedio', value: formatPct(margenPromedio), positive: margenPromedio >= 50 },
        ].map(kpi => (
          <div key={kpi.label} className="rounded-lg border border-fondo-border bg-fondo-card p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{kpi.label}</p>
            <p className={`text-2xl font-semibold mt-2 ${kpi.muted ? 'text-gray-400' : kpi.positive === true ? 'text-green-400' : kpi.positive === false ? 'text-red-400' : 'text-white'}`}>
              {loading ? '—' : kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Gráfico de lucro diario */}
      <div className="rounded-lg border border-fondo-border bg-fondo-card p-5">
        <h2 className="font-semibold text-white mb-6">Evolución del lucro diario</h2>
        {loading ? (
          <div className="h-48 flex items-center justify-center text-gray-500">Cargando...</div>
        ) : chartData.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Sin datos en este período</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(30,8%,18%)" />
              <XAxis dataKey="fecha" tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}€`} />
              <Tooltip
                contentStyle={{ background: 'hsl(30, 8%, 16%)', border: '1px solid hsl(30, 8%, 18%)', borderRadius: '6px', color: '#fff' }}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={((value: number, name: string) => [value != null ? formatEuros(value) : '—', name === 'lucro' ? 'Lucro' : 'Ingresos']) as any}
                labelStyle={{ color: '#9ca3af', marginBottom: 4 }}
              />
              <Line type="monotone" dataKey="ingresos" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeOpacity={0.4} />
              <Line type="monotone" dataKey="lucro" stroke="#f59e0b" strokeWidth={2} dot={{ fill: '#f59e0b', r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tabla resumen diario */}
      <div className="rounded-lg border border-fondo-border overflow-hidden">
        <div className="px-5 py-4 border-b border-fondo-border flex items-center justify-between">
          <h2 className="font-semibold text-white">Resumen diario</h2>
          <span className="text-xs text-gray-500">{resumen.length} días</span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-500">Cargando...</div>
        ) : resumen.length === 0 ? (
          <div className="p-8 text-center text-gray-500">Sin datos para el período seleccionado.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fondo-border bg-fondo-muted">
                  {['Fecha', 'Ingresos', 'COGS', 'Lucro', 'Margen', 'Sabores'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-fondo-border">
                {[...resumen].reverse().map((r) => (
                  <tr key={r.fecha} className="hover:bg-fondo-muted transition-colors">
                    <td className="px-4 py-3 text-white tabular-nums font-medium">{r.fecha}</td>
                    <td className="px-4 py-3 text-white tabular-nums">{formatEuros(r.total_ingresos)}</td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{formatEuros(r.total_cogs)}</td>
                    <td className={`px-4 py-3 font-semibold tabular-nums ${r.total_lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatEuros(r.total_lucro)}
                    </td>
                    <td className={`px-4 py-3 font-medium tabular-nums ${(r.margen_total_pct ?? 0) >= 50 ? 'text-green-400' : (r.margen_total_pct ?? 0) >= 30 ? 'text-amber-400' : 'text-red-400'}`}>
                      {formatPct(r.margen_total_pct)}
                    </td>
                    <td className="px-4 py-3 text-gray-400">{r.num_sabores}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tabla detallada por sabor */}
      <div className="rounded-lg border border-fondo-border overflow-hidden">
        <div className="px-5 py-4 border-b border-fondo-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-semibold text-white whitespace-nowrap">Detalle por sabor</h2>

          <div className="flex items-center gap-3 flex-wrap sm:ml-auto">
            <select
              value={filtroSabor}
              onChange={(e) => setFiltroSabor(e.target.value)}
              className="px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value="">Todos los sabores</option>
              {saboresUnicos.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              className="px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value="">Todas las fechas</option>
              {fechasUnicas.map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>

            {(filtroSabor || filtroFecha) && (
              <button
                onClick={() => { setFiltroSabor(''); setFiltroFecha('') }}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            )}

            <span className="text-xs text-gray-500 ml-1">
              {detalleFiltrado.length} registros
            </span>
          </div>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-500">Cargando...</div>
        ) : detalleFiltrado.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {detalle.length === 0 ? 'Sin datos para el período seleccionado.' : 'No hay resultados para estos filtros.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fondo-border bg-fondo-muted">
                  {['Fecha', 'Sabor', 'Kg consumidos', 'Ingresos', 'COGS', 'Lucro', 'Margen'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-fondo-border">
                {detalleFiltrado.map((d, i) => (
                  <tr key={i} className="hover:bg-fondo-muted transition-colors">
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{d.fecha}</td>
                    <td className="px-4 py-3 font-medium text-white">{d.sabor}</td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{d.kg_consumidos.toFixed(3)} kg</td>
                    <td className="px-4 py-3 text-white tabular-nums">{formatEuros(d.ingresos)}</td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{formatEuros(d.cogs)}</td>
                    <td className={`px-4 py-3 font-semibold tabular-nums ${d.lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatEuros(d.lucro)}
                    </td>
                    <td className={`px-4 py-3 font-medium tabular-nums ${(d.margen_pct ?? 0) >= 50 ? 'text-green-400' : (d.margen_pct ?? 0) >= 30 ? 'text-amber-400' : 'text-red-400'}`}>
                      {formatPct(d.margen_pct)}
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