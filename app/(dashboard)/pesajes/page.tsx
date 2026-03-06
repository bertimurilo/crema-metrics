'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { todayISO, formatKg, formatEuros } from '@/lib/utils'
import { toast } from 'sonner'
import { Plus, Check, Loader2, AlertTriangle, Copy, X } from 'lucide-react'
import type { Sabor, PesajeDiario, LoteProduccion } from '@/lib/types/database'

type PesajeConDetalles = PesajeDiario & {
  sabor_nombre: string
  precio_venta: number
  coste_por_kg: number
}

export default function PesajesPage() {
  const supabase = createClient()
  const [fecha, setFecha] = useState(todayISO())
  const [sabores, setSabores] = useState<Sabor[]>([])
  const [pesajes, setPesajes] = useState<PesajeConDetalles[]>([])
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  // Nuevo pesaje
  const [formSaborId, setFormSaborId] = useState('')
  const [formApertura, setFormApertura] = useState('')

  // Reposición / Ajuste dinámico (inline en las cards)
  const [showAjuste, setShowAjuste] = useState<string | null>(null) // id del pesaje
  const [formAjuste, setFormAjuste] = useState('')

  // Cierre dinámico (inline en las cards)
  const [cierreAbierto, setCierreAbierto] = useState<string | null>(null) // id del pesaje
  const [formCierre, setFormCierre] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: tienda } = await supabase
      .from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)

    // Cargamos sabores, pesajes y todos los lotes para buscar el último coste
    const [{ data: sabs }, { data: pess }, { data: lotes }] = await Promise.all([
      supabase.from('sabores').select('*').eq('tienda_id', tienda.id).eq('activo', true).order('nombre'),
      supabase.from('pesajes_diarios').select('*, sabores(nombre, precio_venta)').eq('tienda_id', tienda.id).eq('fecha', fecha),
      supabase.from('lotes_produccion').select('sabor_id, fecha, hora, coste_por_kg').eq('tienda_id', tienda.id).order('fecha', { ascending: false }).order('hora', { ascending: false })
    ])

    const flavors = sabs as Sabor[] ?? []
    setSabores(flavors)

    // Construir mapa de ultimo coste por sabor
    const lastCostMap: Record<string, number> = {}
    if (lotes) {
      for (const lote of lotes as LoteProduccion[]) {
        if (!lastCostMap[lote.sabor_id] && lote.coste_por_kg != null) {
          lastCostMap[lote.sabor_id] = lote.coste_por_kg
        }
      }
    }

    setPesajes(
      (pess ?? []).map((p: any) => ({
        ...p,
        sabor_nombre: p.sabores?.nombre ?? '',
        precio_venta: p.sabores?.precio_venta ?? 0,
        coste_por_kg: lastCostMap[p.sabor_id] ?? 0,
      }))
    )
    setLoading(false)
  }, [fecha, supabase])

  useEffect(() => { loadData() }, [loadData])

  async function registrarApertura() {
    if (!tiendaId || !formSaborId || !formApertura) return
    setSaving(formSaborId)
    const { error } = await (supabase.from('pesajes_diarios') as any).upsert(
      [
        {
          tienda_id: tiendaId,
          sabor_id: formSaborId,
          fecha,
          peso_apertura: parseFloat(formApertura),
          ajuste_kg: 0,
        },
      ],
      { onConflict: 'tienda_id,sabor_id,fecha' }
    )

    if (error) {
      toast.error('Error al guardar: ' + error.message)
    } else {
      toast.success('Apertura registrada')
      setShowForm(false)
      setFormSaborId('')
      setFormApertura('')
      loadData()
    }
    setSaving(null)
  }

  async function guardarCierre(pesajeId: string, pesoBase: number, ajusteBase: number) {
    const numCierre = parseFloat(formCierre)
    if (isNaN(numCierre) || numCierre < 0) {
      toast.error('Peso inválido')
      return
    }
    setSaving(pesajeId)
    const { error } = await (supabase.from('pesajes_diarios') as any)
      .update({ peso_cierre: numCierre })
      .eq('id', pesajeId)
    if (error) {
      toast.error('Error: ' + error.message)
    } else {
      const consumido = Math.max(0, pesoBase + ajusteBase - numCierre)
      toast.success(`Cierre guardado · ${formatKg(consumido)} consumidos`)
      setCierreAbierto(null)
      setFormCierre('')
      loadData()
    }
    setSaving(null)
  }

  async function guardarAjuste(pesajeId: string, ajusteActual: number) {
    const numAjuste = parseFloat(formAjuste)
    if (isNaN(numAjuste) || numAjuste < 0) { toast.error('Ajuste inválido'); return }

    setSaving(`ajuste-${pesajeId}`)
    const nuevoAjuste = ajusteActual + numAjuste

    const { error } = await (supabase.from('pesajes_diarios') as any)
      .update({ ajuste_kg: nuevoAjuste })
      .eq('id', pesajeId)

    if (error) {
      toast.error('Error al guardar reposición: ' + error.message)
    } else {
      toast.success(`Reposición de ${formatKg(numAjuste)} registrada`)
      setShowAjuste(null)
      setFormAjuste('')
      loadData()
    }
    setSaving(null)
  }

  async function copiarAyer() {
    if (!tiendaId) return

    const fechaAyer = new Date(fecha)
    fechaAyer.setDate(fechaAyer.getDate() - 1)
    const strAyer = fechaAyer.toISOString().split('T')[0]

    setSaving('copying')

    // 1. Obtener pesajes de ayer cerrados
    const { data: pesajesAyer } = await supabase
      .from('pesajes_diarios')
      .select('*')
      .eq('tienda_id', tiendaId)
      .eq('fecha', strAyer)
      .not('peso_cierre', 'is', null)

    if (!pesajesAyer || pesajesAyer.length === 0) {
      toast.error('No hay pesajes cerrados de ayer para copiar')
      setSaving(null)
      return
    }

    // 2. Obtener pesajes existentes de hoy para no pisarlos
    const saboresHoy = new Set(pesajes.map(p => p.sabor_id))

    // 3. Preparar inserts
    const inserts = pesajesAyer
      .filter((p: any) => !saboresHoy.has(p.sabor_id)) // Solo copiamos sabores que NO están ya abiertos hoy
      .map((p: any) => ({
        tienda_id: tiendaId,
        sabor_id: p.sabor_id,
        fecha: fecha,
        peso_apertura: p.peso_cierre, // La apertura de hoy es el cierre de ayer
        ajuste_kg: 0
      }))

    if (inserts.length === 0) {
      toast.info('Todos los sabores de ayer ya están en la lista de hoy')
      setSaving(null)
      return
    }

    const { error } = await (supabase.from('pesajes_diarios') as any).insert(inserts)

    if (error) {
      toast.error('Error copiando: ' + error.message)
    } else {
      toast.success(`${inserts.length} pesajes copiados de ayer`)
      loadData()
    }
    setSaving(null)
  }

  const saboresSinPesaje = sabores.filter(s => !pesajes.find(p => p.sabor_id === s.id))

  // Calcular totales del resumen
  let totalKg = 0
  let totalIngresos = 0
  let totalCogs = 0
  let totalLucro = 0
  let tieneCerrados = false

  // Iterar para precalcular datos e identificar totales
  // (La UI pinta un array donde precalculamos todo inline, aquí sacaremos los totales del footer)
  pesajes.forEach(p => {
    if (p.peso_cierre !== null) {
      tieneCerrados = true
      const consumido = Math.max(0, p.peso_apertura + (p.ajuste_kg || 0) - p.peso_cierre)
      const ingresos = consumido * p.precio_venta
      const cogs = consumido * p.coste_por_kg
      const lucro = ingresos - cogs

      totalKg += consumido
      totalIngresos += ingresos
      totalCogs += cogs
      totalLucro += lucro
    }
  })

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white">Pesajes</h1>
          <p className="text-gray-400 mt-1">Apertura y cierre por sabor</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={copiarAyer}
            disabled={saving === 'copying'}
            className="flex items-center gap-2 px-3 py-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] text-white text-sm rounded-md border border-[hsl(30,8%,18%)] transition-colors disabled:opacity-50"
          >
            {saving === 'copying' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Copiar de ayer
          </button>

          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          />
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            Añadir sabor
          </button>
        </div>
      </div>

      {showForm && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5 space-y-4">
          <h3 className="font-semibold text-amber-400">Nuevo pesaje de apertura</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Sabor</label>
              <select
                value={formSaborId}
                onChange={(e) => setFormSaborId(e.target.value)}
                className="w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              >
                <option value="">Seleccionar sabor...</option>
                {saboresSinPesaje.map(s => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Peso apertura (kg)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={formApertura}
                onChange={(e) => setFormApertura(e.target.value)}
                className="w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={registrarApertura}
              disabled={!formSaborId || !formApertura || saving === formSaborId}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-md transition-colors"
            >
              {saving === formSaborId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Registrar
                </>
              )}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] border border-[hsl(30,8%,18%)] text-white font-semibold rounded-md transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
        </div>
      ) : pesajes.length === 0 ? (
        <div className="rounded-lg border border-[hsl(30,8%,18%)] bg-[hsl(30,8%,12%)] p-8 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3 opacity-50" />
          <p className="text-gray-400 font-medium text-white mb-1">No hay pesajes registrados</p>
          <p className="text-sm text-gray-400">Usa "Copiar de ayer" o registra una apertura manual para empezar.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pesajes.map((pesaje) => {
            const estaCerrado = pesaje.peso_cierre !== null
            const esInconsistente = estaCerrado && pesaje.peso_cierre! > (pesaje.peso_apertura + (pesaje.ajuste_kg || 0))
            const consumido = estaCerrado ? Math.max(0, pesaje.peso_apertura + (pesaje.ajuste_kg || 0) - pesaje.peso_cierre!) : 0

            const ingresos = consumido * pesaje.precio_venta
            const cogs = consumido * pesaje.coste_por_kg
            const lucro = ingresos - cogs

            return (
              <div
                key={pesaje.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-lg border border-[hsl(30,8%,18%)] bg-[hsl(30,8%,12%)] hover:border-[hsl(30,8%,25%)] transition-colors gap-4"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <p className="font-semibold text-white text-lg">{pesaje.sabor_nombre}</p>
                    {/* Badge de estado */}
                    {estaCerrado ? (
                      esInconsistente ? (
                        <span className="px-2 py-0.5 rounded text-xs bg-red-500/10 text-red-400 border border-red-500/20">
                          ⚠ Inconsistente
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs bg-green-500/10 text-green-400 border border-green-500/20">
                          ✓ Cerrado
                        </span>
                      )
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        Abierto
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-gray-400 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1">
                    <span>Apertura: <span className="text-white">{formatKg(pesaje.peso_apertura)}</span></span>

                    {/* Mostrar reposición si > 0 o si está abierto */}
                    {(pesaje.ajuste_kg > 0 || !estaCerrado) && (
                      <span className="flex items-center gap-2">
                        <span>Reposición: <span className="text-white">{formatKg(pesaje.ajuste_kg || 0)}</span></span>

                        {!estaCerrado && showAjuste !== pesaje.id && (
                          <button
                            onClick={() => setShowAjuste(pesaje.id)}
                            className="text-xs text-amber-500 hover:text-amber-400 py-0.5 px-1 bg-amber-500/10 rounded transition-colors"
                          >
                            [+] Añadir
                          </button>
                        )}
                      </span>
                    )}

                    {estaCerrado && (
                      <span>Cierre: <span className="text-white">{formatKg(pesaje.peso_cierre!)}</span></span>
                    )}
                  </p>

                  {/* Fila de resultados financieros solo si cerrado */}
                  {estaCerrado && (
                    <div className="mt-3 text-sm flex gap-x-4 flex-wrap text-gray-400 p-2.5 bg-[hsl(30,8%,11%)] rounded border border-[hsl(30,8%,18%)]">
                      <span>Consumido: <span className="text-white font-medium">{formatKg(consumido)}</span></span>
                      <span>·</span>
                      <span>Ingresos est.: <span className="text-white">{formatEuros(ingresos)}</span></span>
                      <span>·</span>
                      <span>COGS: <span className="text-white">{formatEuros(cogs)}</span></span>
                      <span>·</span>
                      <span>Lucro: <span className={`font-medium ${lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>{formatEuros(lucro)}</span></span>
                    </div>
                  )}

                  {/* Formulario reposicion inline */}
                  {showAjuste === pesaje.id && (
                    <div className="mt-3 flex items-center gap-2 max-w-sm">
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        placeholder="Kg repuestos..."
                        value={formAjuste}
                        onChange={(e) => setFormAjuste(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500/50"
                      />
                      <button
                        onClick={() => guardarAjuste(pesaje.id, pesaje.ajuste_kg || 0)}
                        disabled={saving === `ajuste-${pesaje.id}` || !formAjuste}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-medium text-sm rounded-md transition-colors disabled:opacity-50"
                      >
                        {saving === `ajuste-${pesaje.id}` ? '...' : 'Sumar'}
                      </button>
                      <button
                        onClick={() => { setShowAjuste(null); setFormAjuste('') }}
                        className="p-1.5 text-gray-500 hover:text-white bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] rounded-md transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                </div>
                {!estaCerrado && (
                  <div className="shrink-0 flex items-center justify-end">
                    {cierreAbierto === pesaje.id ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={formCierre}
                          onChange={(e) => setFormCierre(e.target.value)}
                          placeholder="0.000"
                          autoFocus
                          className="w-28 sm:w-32 px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                        />
                        <span className="text-gray-400 text-sm hidden sm:inline">kg</span>
                        <button
                          onClick={() => guardarCierre(pesaje.id, pesaje.peso_apertura, pesaje.ajuste_kg || 0)}
                          disabled={!formCierre || saving === pesaje.id}
                          className="px-3 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-sm font-semibold rounded-md transition-colors"
                        >
                          {saving === pesaje.id ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button
                          onClick={() => { setCierreAbierto(null); setFormCierre('') }}
                          className="p-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] text-white text-sm rounded-md transition-colors border border-[hsl(30,8%,18%)]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setCierreAbierto(pesaje.id)
                          setFormCierre('')
                        }}
                        className="px-5 py-2.5 bg-[hsl(30,8%,18%)] hover:bg-[hsl(30,8%,22%)] border border-[hsl(30,8%,25%)] text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
                      >
                        Registrar cierre
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tieneCerrados && (
        <div className="mt-8 rounded-lg border border-[hsl(30,8%,18%)] bg-[hsl(30,8%,12%)] p-6">
          <h3 className="font-semibold text-white mb-5 flex items-center gap-2">
            Resumen del día
            <span className="text-xs font-normal text-gray-500 bg-[hsl(30,8%,16%)] px-2 py-1 rounded border border-[hsl(30,8%,20%)]">
              Pesajes cargados
            </span>
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Kg totales</p>
              <p className="text-2xl font-semibold text-white">{formatKg(totalKg)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Ingresos est.</p>
              <p className="text-2xl font-semibold text-amber-500">{formatEuros(totalIngresos)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">COGS</p>
              <p className="text-2xl font-semibold text-gray-300">{formatEuros(totalCogs)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Lucro est.</p>
              <p className={`text-2xl font-semibold ${totalLucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatEuros(totalLucro)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}