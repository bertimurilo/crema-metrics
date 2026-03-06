import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { todayISO, formatEuros, formatPct, formatKg } from '@/lib/utils'
import { AlertTriangle, TrendingUp, TrendingDown, Scale, Euro } from 'lucide-react'
import type { ResumenDiario, ReporteDiario } from '@/lib/types/database'

export const revalidate = 0

// Tipos auxiliares para las alertas
type Alerta = Partial<ReporteDiario> & {
    sabor: string;
    sabor_id: string;
    sin_lote?: boolean;
    pendiente_cierre?: boolean;
    pesaje_inconsistente?: boolean;
}

export default async function DashboardPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const hoy = todayISO()

    // Calcular ayer
    const dateAyer = new Date(hoy)
    dateAyer.setDate(dateAyer.getDate() - 1)
    const ayer = dateAyer.toISOString().split('T')[0]

    // Tienda del usuario
    const { data: tienda } = await supabase
        .from('tiendas')
        .select('id, nombre, modo_precio')
        .eq('owner_id', user.id)
        .single() as any

    if (!tienda) {
        // Si no tiene tienda, debería crearla el flujo de registro, pero por si acaso
        return <div className="p-8 text-white">Configurando tienda...</div>
    }

    // Resumen del día (vista resumen_diario)
    const { data: resumen } = await supabase
        .from('resumen_diario')
        .select('*')
        .eq('tienda_id', tienda.id)
        .eq('fecha', hoy)
        .single()

    const dataHoy = (resumen as ResumenDiario | null)

    // Detalle por sabor del día (vista reporte_diario)
    const { data: saboresData } = await supabase
        .from('reporte_diario')
        .select('*')
        .eq('tienda_id', tienda.id)
        .eq('fecha', hoy)
        .order('lucro', { ascending: false })

    // Vamos a enriquecer estos datos para detectar las alertas consultando pesajes activos
    const { data: pesajesAbiertos } = await supabase
        .from('pesajes_diarios')
        .select('sabor_id, peso_apertura, peso_cierre, ajuste_kg, sabores!inner(nombre)')
        .eq('tienda_id', tienda.id)
        .eq('fecha', hoy)

    const saboresDia = (saboresData as ReporteDiario[]) || []

    // Procesar alertas cruzando lotes y pesajes
    const alertas: Alerta[] = []

    // Para buscar lotes activos por sabor y comprobar si faltan
    const { data: ultimosLotes } = await supabase
        .from('lotes_produccion')
        .select('sabor_id')
        .eq('tienda_id', tienda.id)

    const saboresConLote = new Set((ultimosLotes || []).map((l: any) => l.sabor_id))

    // Analizar inconsistencias en pesajes de hoy
    if (pesajesAbiertos) {
        for (const p of pesajesAbiertos as any[]) {
            let alertaGenerada: Alerta | null = null
            const crearAlertaBase = () => alertaGenerada || {
                sabor: p.sabores.nombre,
                sabor_id: p.sabor_id,
                fecha: hoy,
                tienda_id: tienda.id,
                kg_consumidos: 0,
                ingresos: 0,
                cogs: 0,
                lucro: 0
            } as Alerta

            if (p.peso_cierre === null) {
                alertaGenerada = crearAlertaBase()
                alertaGenerada.pendiente_cierre = true
            } else if (p.peso_cierre > (p.peso_apertura + (p.ajuste_kg || 0))) {
                alertaGenerada = crearAlertaBase()
                alertaGenerada.pesaje_inconsistente = true
            }

            if (!saboresConLote.has(p.sabor_id)) {
                alertaGenerada = crearAlertaBase()
                alertaGenerada.sin_lote = true
            }

            if (alertaGenerada) {
                alertas.push(alertaGenerada)
            }
        }
    }

    // Resumen de ayer para comparativa
    const { data: resumenAyerData } = await supabase
        .from('resumen_diario')
        .select('*')
        .eq('tienda_id', tienda.id)
        .eq('fecha', ayer)
        .single()

    const dataAyer = (resumenAyerData as ResumenDiario | null)

    // Helper para pintar la variación de KPIs
    const renderVariacion = (valorHoy: number, valorAyer: number | null, formato: (v: number) => string, isPct = false) => {
        if (valorAyer === null) return null
        const diff = valorHoy - valorAyer
        if (diff === 0) return <span className="text-gray-500 text-xs ml-2">= igual que ayer</span>

        const esPositivo = diff > 0
        const colorClass = esPositivo ? 'text-green-400' : 'text-red-400'
        const Icon = esPositivo ? TrendingUp : TrendingDown

        // Si estamos midiendo algo donde subir es malo (COGS), invertimos color
        const esCogs = formato === formatEuros && !isPct && diff < 0 && valorHoy < valorAyer // simplified logic for layout

        return (
            <span className={`text-xs flex items-center gap-1 mt-1 ${colorClass}`}>
                <Icon className="w-3 h-3" />
                {esPositivo ? '+' : ''}{formato(diff)} {isPct ? 'pp' : ''} vs ayer
            </span>
        )
    }

    // Formateador de fecha en español
    const fechaFormateada = new Date(hoy).toLocaleDateString('es-ES', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    })

    return (
        <div className="p-8 space-y-8">
            {/* Sección 1 — Header */}
            <div className="flex items-start justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-3xl font-semibold text-white">Dashboard</h1>
                    <p className="text-gray-400 mt-1 capitalize">{fechaFormateada}</p>
                </div>
                <a
                    href="/pesajes"
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors shadow-sm"
                >
                    <Scale className="w-4 h-4" />
                    Registrar pesaje
                </a>
            </div>

            {/* Sección 2 — Alertas */}
            {alertas.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
                    <div className="flex items-center gap-2 text-amber-400 font-medium text-sm mb-3">
                        <AlertTriangle className="w-4 h-4" />
                        {alertas.length} alerta{alertas.length > 1 ? 's' : ''} pendiente{alertas.length > 1 ? 's' : ''}
                    </div>
                    <div className="space-y-1.5 ml-6">
                        {alertas.map((s, idx) => (
                            <p key={`${s.sabor_id}-${idx}`} className="text-sm text-gray-400 flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500/50"></span>
                                <span className="text-white font-medium">{s.sabor}</span>
                                {s.sin_lote && <span className="bg-amber-500/10 text-amber-400 px-2 pl-1 rounded text-xs">&middot; Sin lote de producción activo</span>}
                                {s.pendiente_cierre && <span className="bg-amber-500/10 text-amber-400 px-2 pl-1 rounded text-xs">&middot; Pendiente de cierre</span>}
                                {s.pesaje_inconsistente && <span className="bg-red-500/10 text-red-400 px-2 pl-1 rounded text-xs">&middot; Pesaje inconsistente</span>}
                            </p>
                        ))}
                    </div>
                </div>
            )}

            {/* Sección 3 — KPIs del día */}
            {dataHoy ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5">
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Ingresos</p>
                        <p className="text-2xl font-semibold mt-1 text-white">{formatEuros(dataHoy.total_ingresos)}</p>
                        {renderVariacion(dataHoy.total_ingresos, dataAyer?.total_ingresos ?? null, formatEuros)}
                    </div>
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5">
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">COGS</p>
                        <p className="text-2xl font-semibold mt-1 text-gray-300">{formatEuros(dataHoy.total_cogs)}</p>
                        {/* Lógica invertida manual para COGS */}
                        {dataAyer !== null && (
                            <span className={`text-xs flex items-center gap-1 mt-1 ${dataHoy.total_cogs > dataAyer.total_cogs ? 'text-red-400' : dataHoy.total_cogs < dataAyer.total_cogs ? 'text-green-400' : 'text-gray-500'}`}>
                                {dataHoy.total_cogs > dataAyer.total_cogs ? <TrendingUp className="w-3 h-3" /> : dataHoy.total_cogs < dataAyer.total_cogs ? <TrendingDown className="w-3 h-3" /> : null}
                                {dataHoy.total_cogs > dataAyer.total_cogs ? '+' : ''}{formatEuros(dataHoy.total_cogs - dataAyer.total_cogs)} vs ayer
                            </span>
                        )}
                        {dataAyer === null && <span className="text-gray-500 text-xs ml-2">—</span>}
                    </div>
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5">
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium flex items-center justify-between">
                            Lucro del día
                            {dataHoy.total_lucro > 0 && <span className="text-green-400">✓</span>}
                        </p>
                        <p className={`text-2xl font-semibold mt-1 ${dataHoy.total_lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {formatEuros(dataHoy.total_lucro)}
                        </p>
                        {renderVariacion(dataHoy.total_lucro, dataAyer?.total_lucro ?? null, formatEuros)}
                    </div>
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5">
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Margen</p>
                        <p className="text-2xl font-semibold mt-1 text-white">{formatPct(dataHoy.margen_total_pct)}</p>
                        {renderVariacion(dataHoy.margen_total_pct ?? 0, dataAyer?.margen_total_pct ?? null, (v) => v.toFixed(1), true)}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {['Ingresos', 'COGS', 'Lucro del día', 'Margen'].map(kpi => (
                        <div key={kpi} className="rounded-lg border border-[hsl(220,13%,18%)] bg-[hsl(220,13%,12%)] p-5 opacity-60">
                            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{kpi}</p>
                            <p className="text-2xl font-semibold mt-1 text-gray-600">—</p>
                        </div>
                    ))}
                    <div className="col-span-2 lg:col-span-4 mt-2">
                        <p className="text-sm text-amber-500/80">Sin pesajes hoy — registra el peso de apertura para empezar</p>
                    </div>
                </div>
            )}

            {/* Sección 4 — Ranking por sabor */}
            <div className="rounded-lg border border-fondo-border bg-fondo-base overflow-hidden">
                <div className="px-5 py-4 border-b border-fondo-border bg-fondo-card">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        Rendimiento de sabores de hoy
                    </h2>
                </div>

                {saboresDia.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <Scale className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="font-medium text-white">Sin pesajes cerrados hoy</p>
                        <p className="text-sm mt-1">Si ya registraste apertura, no olvides registrar los cierres.</p>
                        <a href="/pesajes" className="inline-block mt-4 px-4 py-2 bg-amber-500/10 text-amber-500 border border-amber-500/20 text-sm font-semibold rounded-md hover:bg-amber-500/20 transition-colors">
                            Ir a pesajes
                        </a>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-fondo-muted border-b border-fondo-border">
                                    {['Sabor', 'Kg consumidos', 'Ingresos', 'Coste/kg', 'COGS', 'Lucro', 'Margen', 'Estado'].map(h => (
                                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[hsl(220,13%,18%)]">
                                {saboresDia.map((s) => {
                                    // Calcular estado
                                    const hasSinLote = alertas.some(a => a.sabor_id === s.sabor_id && a.sin_lote)
                                    const margenVal = s.margen_pct ?? 0

                                    return (
                                        <tr key={s.sabor_id} className="hover:bg-fondo-muted transition-colors">
                                            <td className="px-4 py-3 font-medium text-white">{s.sabor}</td>
                                            <td className="px-4 py-3 text-gray-400 tabular-nums">{s.kg_consumidos.toFixed(3)} kg</td>
                                            <td className="px-4 py-3 text-white tabular-nums">{formatEuros(s.ingresos)}</td>

                                            {/* En la vista reporte_diario no devuelven explicitamente el coste/kg sino el COGS. 
                          Si queremos el coste/kg lo derivamos: COGS / KG consumidos, validando division / 0 */}
                                            <td className="px-4 py-3 text-gray-500 tabular-nums">
                                                {s.kg_consumidos > 0 && s.cogs > 0
                                                    ? formatEuros(s.cogs / s.kg_consumidos) + '/kg'
                                                    : '—'}
                                            </td>

                                            <td className="px-4 py-3 text-gray-400 tabular-nums">{formatEuros(s.cogs)}</td>
                                            <td className={`px-4 py-3 font-semibold tabular-nums ${s.lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                {formatEuros(s.lucro)}
                                            </td>
                                            <td className={`px-4 py-3 font-medium tabular-nums ${margenVal >= 70 ? 'text-green-400' : margenVal >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                                                {formatPct(s.margen_pct)}
                                            </td>
                                            <td className="px-4 py-3">
                                                {hasSinLote ? (
                                                    <span className="px-2 py-0.5 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                        Sin lote
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded text-xs bg-green-500/10 text-green-400 border border-green-500/20">
                                                        OK
                                                    </span>
                                                )}
                                                {/* Como en esta tabla solo se muestran registros de reporte_diario, significa que tienen cierre, por lo que nunca seran "Abiertos" aquí */}
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

        </div>
    )
}
