'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Plus, Check, X, PackagePlus, Filter, Pencil, Trash2 } from 'lucide-react'
import { todayISO, formatEuros, formatKg } from '@/lib/utils'
import type { Sabor, Receta, LoteProduccion } from '@/lib/types/database'

type LoteConSabor = LoteProduccion & { sabor_nombre: string }

export default function ProduccionPage() {
  const supabase = createClient()
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [sabores, setSabores] = useState<Sabor[]>([])
  const [recetasMap, setRecetasMap] = useState<Record<string, Receta>>({})
  const [lotes, setLotes] = useState<LoteConSabor[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<LoteConSabor | null>(null)

  // Filtros
  const [filtroSabor, setFiltroSabor] = useState('')
  const [filtroFecha, setFiltroFecha] = useState('')

  // Form
  const [formSaborId, setFormSaborId] = useState('')
  const [formFecha, setFormFecha] = useState(todayISO())
  const [formHora, setFormHora] = useState('08:00')
  const [formKg, setFormKg] = useState('')
  const [formNotas, setFormNotas] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setUserId(user.id)
    const { data: tienda } = await supabase.from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)

    const [{ data: sabs }, { data: recetas }, { data: lots }] = await Promise.all([
      supabase.from('sabores').select('*').eq('tienda_id', tienda.id).eq('activo', true).order('nombre'),
      supabase.from('recetas').select('*').eq('tienda_id', tienda.id).eq('activa', true),
      supabase.from('lotes_produccion')
        .select('*, sabores(nombre)')
        .eq('tienda_id', tienda.id)
        .order('fecha', { ascending: false })
        .order('hora', { ascending: false })
        .limit(100),
    ])

    setSabores((sabs as Sabor[]) ?? [])

    const map: Record<string, Receta> = {}
    for (const r of (recetas as Receta[]) ?? []) {
      map[r.sabor_id] = r
    }
    setRecetasMap(map)

    setLotes(
      ((lots ?? []) as any[]).map(l => ({
        ...l,
        sabor_nombre: l.sabores?.nombre ?? '',
      }))
    )
    setLoading(false)
  }, [supabase])

  useEffect(() => { loadData() }, [loadData])

  function abrirFormNuevo() {
    setEditando(null)
    setFormSaborId('')
    setFormFecha(todayISO())
    setFormHora('08:00')
    setFormKg('')
    setFormNotas('')
    setShowForm(true)
  }

  function abrirFormEditar(lote: LoteConSabor) {
    setEditando(lote)
    setFormSaborId(lote.sabor_id)
    setFormFecha(lote.fecha)
    setFormHora(lote.hora.slice(0, 5))
    setFormKg(lote.kg_producidos.toString())
    setFormNotas(lote.notas ?? '')
    setShowForm(true)
  }

  function cancelar() {
    setShowForm(false)
    setEditando(null)
    setFormSaborId('')
    setFormFecha(todayISO())
    setFormHora('08:00')
    setFormKg('')
    setFormNotas('')
  }

  async function guardarLote() {
    if (!tiendaId || !formSaborId || !formFecha || !formKg) return
    const receta = recetasMap[formSaborId]

    // Solo exigimos receta activa si es un lote nuevo
    if (!receta && !editando) {
      toast.error('Este sabor no tiene receta activa. Crea una en la sección Recetas.')
      return
    }
    setSaving(true)
    const kgNum = parseFloat(formKg)

    if (editando) {
      // Recalcular coste_lote si hay coste_por_kg
      const nuevoCosteLote = editando.coste_por_kg != null ? editando.coste_por_kg * kgNum : null

      const { error } = await (supabase.from('lotes_produccion') as any).update({
        fecha: formFecha,
        hora: formHora + ':00',
        kg_producidos: kgNum,
        coste_lote: nuevoCosteLote,
        notas: formNotas.trim() || null,
      }).eq('id', editando.id)

      if (error) {
        toast.error('Error: ' + error.message)
      } else {
        toast.success('Lote actualizado')
        cancelar()
        loadData()
      }
    } else {
      const { error } = await (supabase.from('lotes_produccion') as any).insert([{
        tienda_id: tiendaId,
        sabor_id: formSaborId,
        receta_id: receta.id,
        fecha: formFecha,
        hora: formHora + ':00',
        kg_producidos: kgNum,
        estado: 'activo',
        notas: formNotas.trim() || null,
        created_by: userId,
      }])

      if (error) {
        toast.error('Error: ' + error.message)
      } else {
        toast.success('Lote registrado. El coste se calcula automáticamente.')
        cancelar()
        loadData()
      }
    }
    setSaving(false)
  }

  async function eliminarLote(id: string) {
    if (!confirm('¿Seguro que quieres eliminar este lote?')) return
    const { error } = await (supabase.from('lotes_produccion') as any).delete().eq('id', id)
    if (error) {
      toast.error('Error: ' + error.message)
    } else {
      toast.success('Lote eliminado')
      loadData()
    }
  }

  async function toggleEstado(lote: LoteConSabor) {
    const nuevoEstado = lote.estado === 'activo' ? 'cerrado' : 'activo'
    const { error } = await (supabase.from('lotes_produccion') as any)
      .update({ estado: nuevoEstado }).eq('id', lote.id)
    if (error) toast.error('Error: ' + error.message)
    else loadData()
  }

  const lotesFiltrados = lotes.filter(l => {
    if (filtroSabor && l.sabor_id !== filtroSabor) return false
    if (filtroFecha && l.fecha !== filtroFecha) return false
    return true
  })

  const recetaDelFormulario = formSaborId ? recetasMap[formSaborId] : null
  const inputClass = 'w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50'

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-white">Producción</h1>
          <p className="text-gray-400 mt-1">Registro de lotes — coste calculado automáticamente</p>
        </div>
        <button
          onClick={abrirFormNuevo}
          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuevo lote
        </button>
      </div>

      {showForm && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5 space-y-4">
          <h3 className="font-semibold text-amber-400">
            {editando ? 'Editar lote de producción' : 'Registrar lote de producción'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Sabor</label>
              {editando ? (
                <div className={`${inputClass} bg-fondo-card2 text-gray-400 cursor-not-allowed`}>
                  {editando.sabor_nombre}
                </div>
              ) : (
                <select
                  value={formSaborId}
                  onChange={(e) => setFormSaborId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Seleccionar sabor...</option>
                  {sabores.map(s => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              )}

              {!editando && formSaborId && !recetaDelFormulario && (
                <p className="text-xs text-amber-400">⚠ Sin receta activa — crea una en Recetas</p>
              )}
              {!editando && formSaborId && recetaDelFormulario && (
                <p className="text-xs text-green-400">✓ Receta v{recetaDelFormulario.version} autoseleccionada</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Fecha</label>
              <input type="date" value={formFecha} onChange={(e) => setFormFecha(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Hora</label>
              <input type="time" value={formHora} onChange={(e) => setFormHora(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Kg producidos</label>
              <input
                type="number" step="0.001" min="0" value={formKg}
                onChange={(e) => setFormKg(e.target.value)}
                placeholder="0.000"
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-sm font-medium text-white">Notas (opcional)</label>
              <input
                type="text" value={formNotas}
                onChange={(e) => setFormNotas(e.target.value)}
                placeholder="Observaciones..."
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={guardarLote}
              disabled={!formSaborId || !formFecha || !formKg || saving}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-sm font-semibold rounded-md transition-colors"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Guardando...' : (editando ? 'Guardar cambios' : 'Registrar lote')}
            </button>
            <button onClick={cancelar} className="flex items-center gap-2 px-4 py-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] text-white text-sm rounded-md transition-colors">
              <X className="w-4 h-4" />
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex items-center gap-3 flex-wrap">
        <Filter className="w-4 h-4 text-gray-500" />
        <select
          value={filtroSabor}
          onChange={(e) => setFiltroSabor(e.target.value)}
          className="px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        >
          <option value="">Todos los sabores</option>
          {sabores.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select>
        <input
          type="date"
          value={filtroFecha}
          onChange={(e) => setFiltroFecha(e.target.value)}
          className="px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
        {(filtroSabor || filtroFecha) && (
          <button onClick={() => { setFiltroSabor(''); setFiltroFecha('') }} className="text-xs text-gray-400 hover:text-white transition-colors">
            Limpiar filtros
          </button>
        )}
      </div>

      <div className="rounded-lg border border-fondo-border overflow-hidden">
        <div className="px-5 py-4 border-b border-fondo-border flex items-center justify-between">
          <h2 className="font-semibold text-white">Lotes de producción</h2>
          <span className="text-xs text-gray-500">{lotesFiltrados.length} lotes</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500">Cargando...</div>
        ) : lotesFiltrados.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <PackagePlus className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-white">Sin lotes registrados</p>
            <p className="text-sm mt-1">Registra tu primer lote de producción.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fondo-border bg-fondo-muted">
                  {['Fecha', 'Hora', 'Sabor', 'Kg producidos', 'Coste/kg', 'Coste lote', 'Estado', 'Notas', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-fondo-border">
                {lotesFiltrados.map((l) => (
                  <tr key={l.id} className="hover:bg-fondo-muted transition-colors">
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{l.fecha}</td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums">{l.hora.slice(0, 5)}</td>
                    <td className="px-4 py-3 font-medium text-white">{l.sabor_nombre}</td>
                    <td className="px-4 py-3 text-gray-400">{formatKg(l.kg_producidos)}</td>
                    <td className="px-4 py-3 text-white tabular-nums">
                      {l.coste_por_kg != null ? formatEuros(l.coste_por_kg) + '/kg' : <span className="text-amber-400 text-xs">Calculando...</span>}
                    </td>
                    <td className="px-4 py-3 text-white tabular-nums">
                      {l.coste_lote != null ? formatEuros(l.coste_lote) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleEstado(l)}
                        className={`px-2 py-0.5 rounded text-xs border transition-colors ${l.estado === 'activo' ? 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20 hover:bg-gray-500/20'}`}
                      >
                        {l.estado === 'activo' ? 'Activo' : 'Cerrado'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">{l.notas}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          onClick={() => abrirFormEditar(l)}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-[hsl(30,8%,16%)] rounded transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => eliminarLote(l.id)}
                          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-400/5 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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