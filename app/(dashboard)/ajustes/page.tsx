'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Check, Settings } from 'lucide-react'
import type { Tienda } from '@/lib/types/database'

export default function AjustesPage() {
    const supabase = createClient()
    const [tienda, setTienda] = useState<Tienda | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    // Form fields
    const [nombre, setNombre] = useState('')
    const [modoPrecio, setModoPrecio] = useState<'kg' | '100g'>('kg')
    const [alertaConsumoMax, setAlertaConsumoMax] = useState('')
    const [alertaMargenMin, setAlertaMargenMin] = useState('')
    const [alertaVariacionCoste, setAlertaVariacionCoste] = useState('')
    const [emailReporte, setEmailReporte] = useState('')

    const loadData = useCallback(async () => {
        setLoading(true)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
            .from('tiendas')
            .select('*')
            .eq('owner_id', user.id)
            .single() as any

        if (data) {
            const t = data as Tienda
            setTienda(t)
            setNombre(t.nombre)
            setModoPrecio(t.modo_precio)
            setAlertaConsumoMax(t.alerta_consumo_max_kg?.toString() ?? '')
            setAlertaMargenMin(t.alerta_margen_min_pct?.toString() ?? '')
            setAlertaVariacionCoste(t.alerta_variacion_coste_pct?.toString() ?? '')
            setEmailReporte(t.email_reporte_diario ?? '')
        }
        setLoading(false)
    }, [supabase])

    useEffect(() => { loadData() }, [loadData])

    async function guardar() {
        if (!tienda || !nombre.trim()) return
        setSaving(true)

        const { error } = await (supabase.from('tiendas') as any).update({
            nombre: nombre.trim(),
            modo_precio: modoPrecio,
            alerta_consumo_max_kg: alertaConsumoMax ? parseFloat(alertaConsumoMax) : null,
            alerta_margen_min_pct: alertaMargenMin ? parseFloat(alertaMargenMin) : null,
            alerta_variacion_coste_pct: alertaVariacionCoste ? parseFloat(alertaVariacionCoste) : null,
            email_reporte_diario: emailReporte.trim() || null,
        }).eq('id', tienda.id)

        if (error) {
            toast.error('Error al guardar: ' + error.message)
        } else {
            toast.success('Ajustes guardados correctamente')
            loadData()
        }
        setSaving(false)
    }

    const inputClass = 'w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50'
    const labelClass = 'text-sm font-medium text-white'
    const hintClass = 'text-xs text-gray-500 mt-1'

    return (
        <div className="p-8 space-y-8 max-w-2xl">
            <div className="flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-semibold text-white">Ajustes</h1>
                    <p className="text-gray-400 mt-1">Configuración de tu heladería</p>
                </div>
            </div>

            {loading ? (
                <div className="p-8 text-center text-gray-500">Cargando...</div>
            ) : (
                <div className="space-y-6">

                    {/* Información general */}
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5 space-y-4">
                        <div className="flex items-center gap-2 mb-1">
                            <Settings className="w-4 h-4 text-amber-400" />
                            <h2 className="font-semibold text-white">Información general</h2>
                        </div>

                        <div className="space-y-1.5">
                            <label className={labelClass}>Nombre de la heladería</label>
                            <input
                                type="text"
                                value={nombre}
                                onChange={(e) => setNombre(e.target.value)}
                                placeholder="Mi Heladería Artesana"
                                className={inputClass}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className={labelClass}>Modo precio</label>
                            <div className="flex gap-4">
                                {(['kg', '100g'] as const).map((modo) => (
                                    <label key={modo} className="flex items-center gap-2.5 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="modo_precio"
                                            value={modo}
                                            checked={modoPrecio === modo}
                                            onChange={() => setModoPrecio(modo)}
                                            className="w-4 h-4 accent-amber-500"
                                        />
                                        <span className="text-sm text-white">
                                            {modo === 'kg' ? 'Por kg' : 'Por 100g'}
                                        </span>
                                    </label>
                                ))}
                            </div>
                            <p className={hintClass}>Define cómo se expresan los precios de venta en los cálculos.</p>
                        </div>
                    </div>

                    {/* Alertas */}
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5 space-y-4">
                        <h2 className="font-semibold text-white">Alertas</h2>
                        <p className="text-sm text-gray-500">Umbrales para detectar anomalías en la operación diaria.</p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label className={labelClass}>Consumo máx. (kg)</label>
                                <input
                                    type="number" step="0.1" min="0"
                                    value={alertaConsumoMax}
                                    onChange={(e) => setAlertaConsumoMax(e.target.value)}
                                    placeholder="Ej: 10"
                                    className={inputClass}
                                />
                                <p className={hintClass}>Alerta si un sabor supera este consumo diario.</p>
                            </div>
                            <div className="space-y-1.5">
                                <label className={labelClass}>Margen mínimo (%)</label>
                                <input
                                    type="number" step="1" min="0" max="100"
                                    value={alertaMargenMin}
                                    onChange={(e) => setAlertaMargenMin(e.target.value)}
                                    placeholder="Ej: 30"
                                    className={inputClass}
                                />
                                <p className={hintClass}>Alerta si el margen cae por debajo de este %.</p>
                            </div>
                            <div className="space-y-1.5">
                                <label className={labelClass}>Variación de coste (%)</label>
                                <input
                                    type="number" step="1" min="0"
                                    value={alertaVariacionCoste}
                                    onChange={(e) => setAlertaVariacionCoste(e.target.value)}
                                    placeholder="Ej: 15"
                                    className={inputClass}
                                />
                                <p className={hintClass}>Alerta si un coste varía más de este % respecto al anterior.</p>
                            </div>
                        </div>
                    </div>

                    {/* Notificaciones */}
                    <div className="rounded-lg border border-fondo-border bg-fondo-card p-5 space-y-4">
                        <h2 className="font-semibold text-white">Notificaciones</h2>
                        <div className="space-y-1.5">
                            <label className={labelClass}>Email para reporte diario</label>
                            <input
                                type="email"
                                value={emailReporte}
                                onChange={(e) => setEmailReporte(e.target.value)}
                                placeholder="tu@heladeria.com"
                                className={inputClass}
                            />
                            <p className={hintClass}>Recibirás un resumen diario con los KPIs principales.</p>
                        </div>
                    </div>

                    {/* Guardar */}
                    <div className="flex justify-end">
                        <button
                            onClick={guardar}
                            disabled={!nombre.trim() || saving}
                            className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-sm font-semibold rounded-md transition-colors"
                        >
                            <Check className="w-4 h-4" />
                            {saving ? 'Guardando...' : 'Guardar ajustes'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
