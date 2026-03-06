'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Plus, Trash2, FlaskConical, ChevronRight } from 'lucide-react'
import { formatEuros } from '@/lib/utils'
import type { Sabor, MateriaPrima, Receta } from '@/lib/types/database'

type Ingrediente = {
  id?: string
  materia_prima_id: string
  cantidad: number
  nombre?: string
  precio_por_unidad?: number
  unidad_base?: string
}

export default function RecetasPage() {
  const supabase = createClient()
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [sabores, setSabores] = useState<Sabor[]>([])
  const [materias, setMaterias] = useState<MateriaPrima[]>([])
  const [recetasMap, setRecetasMap] = useState<Record<string, Receta>>({}) // sabor_id → receta activa
  const [selectedSabor, setSelectedSabor] = useState<Sabor | null>(null)
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([])
  const [notas, setNotas] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: tienda } = await supabase.from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)

    const [{ data: sabs }, { data: mats }, { data: recetas }] = await Promise.all([
      supabase.from('sabores').select('*').eq('tienda_id', tienda.id).eq('activo', true).order('nombre'),
      supabase.from('materias_primas').select('*').eq('tienda_id', tienda.id).eq('activo', true).order('nombre'),
      supabase.from('recetas').select('*').eq('tienda_id', tienda.id).eq('activa', true),
    ])

    setSabores((sabs as Sabor[]) ?? [])
    setMaterias((mats as MateriaPrima[]) ?? [])

    const map: Record<string, Receta> = {}
    for (const r of (recetas as Receta[]) ?? []) {
      map[r.sabor_id] = r
    }
    setRecetasMap(map)
    setLoading(false)
  }, [supabase])

  useEffect(() => { loadData() }, [loadData])

  async function abrirSabor(sabor: Sabor) {
    setSelectedSabor(sabor)
    setNotas('')
    const receta = recetasMap[sabor.id]
    if (!receta) {
      setIngredientes([])
      return
    }
    const { data: ings } = await supabase
      .from('receta_ingredientes')
      .select('*, materias_primas(nombre, precio_por_unidad, unidad_base)')
      .eq('receta_id', receta.id) as any
    setNotas(receta.notas ?? '')
    setIngredientes(
      (ings ?? []).map((i: any) => ({
        id: i.id,
        materia_prima_id: i.materia_prima_id,
        cantidad: i.cantidad,
        nombre: i.materias_primas?.nombre,
        precio_por_unidad: i.materias_primas?.precio_por_unidad,
        unidad_base: i.materias_primas?.unidad_base,
      }))
    )
  }

  function agregarIngrediente() {
    setIngredientes(prev => [...prev, { materia_prima_id: '', cantidad: 0 }])
  }

  function eliminarIngrediente(idx: number) {
    setIngredientes(prev => prev.filter((_, i) => i !== idx))
  }

  function actualizarIngrediente(idx: number, campo: keyof Ingrediente, valor: string | number) {
    setIngredientes(prev => prev.map((ing, i) => {
      if (i !== idx) return ing
      if (campo === 'materia_prima_id') {
        const mp = materias.find(m => m.id === valor)
        return { ...ing, materia_prima_id: valor as string, nombre: mp?.nombre, precio_por_unidad: mp?.precio_por_unidad, unidad_base: mp?.unidad_base }
      }
      return { ...ing, [campo]: valor }
    }))
  }

  const costeEstimado = ingredientes.reduce((sum, ing) => {
    return sum + (ing.precio_por_unidad ?? 0) * (ing.cantidad ?? 0)
  }, 0)

  async function guardarReceta() {
    if (!tiendaId || !selectedSabor) return
    if (ingredientes.some(i => !i.materia_prima_id || !i.cantidad)) {
      toast.error('Completa todos los ingredientes')
      return
    }
    setSaving(true)

    // Desactivar receta anterior si existe
    const recetaAnterior = recetasMap[selectedSabor.id]
    if (recetaAnterior) {
      await (supabase.from('recetas') as any).update({ activa: false }).eq('id', recetaAnterior.id)
    }

    // Crear nueva receta
    const { data: nuevaReceta, error: recetaErr } = await (supabase.from('recetas') as any)
      .insert([{ tienda_id: tiendaId, sabor_id: selectedSabor.id, activa: true, notas: notas.trim() || null }])
      .select()
      .single()

    if (recetaErr || !nuevaReceta) {
      toast.error('Error al crear receta: ' + recetaErr?.message)
      setSaving(false)
      return
    }

    // Insertar ingredientes
    const { error: ingErr } = await (supabase.from('receta_ingredientes') as any).insert(
      ingredientes.map(ing => ({
        receta_id: nuevaReceta.id,
        materia_prima_id: ing.materia_prima_id,
        cantidad: ing.cantidad,
      }))
    )

    if (ingErr) {
      toast.error('Error al guardar ingredientes: ' + ingErr.message)
    } else {
      toast.success('Receta guardada correctamente')
      await loadData()
      // Refrescar ingredientes del sabor seleccionado
      const { data: ings } = await supabase
        .from('receta_ingredientes')
        .select('*, materias_primas(nombre, precio_por_unidad, unidad_base)')
        .eq('receta_id', nuevaReceta.id) as any
      setIngredientes(
        (ings ?? []).map((i: any) => ({
          id: i.id,
          materia_prima_id: i.materia_prima_id,
          cantidad: i.cantidad,
          nombre: i.materias_primas?.nombre,
          precio_por_unidad: i.materias_primas?.precio_por_unidad,
          unidad_base: i.materias_primas?.unidad_base,
        }))
      )
    }
    setSaving(false)
  }

  const inputClass = 'px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50'

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-white">Recetas</h1>
        <p className="text-gray-400 mt-1">BOM — coste por kg calculado en tiempo real</p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-gray-500">Cargando...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Lista de sabores */}
          <div className="rounded-lg border border-fondo-border overflow-hidden">
            <div className="px-5 py-4 border-b border-fondo-border">
              <h2 className="font-semibold text-white">Sabores activos</h2>
            </div>
            {sabores.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <FlaskConical className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin sabores activos</p>
              </div>
            ) : (
              <div className="divide-y divide-fondo-border">
                {sabores.map(s => {
                  const tieneReceta = !!recetasMap[s.id]
                  const isSelected = selectedSabor?.id === s.id
                  return (
                    <button
                      key={s.id}
                      onClick={() => abrirSabor(s)}
                      className={`w-full flex items-center justify-between px-5 py-3.5 text-left transition-colors ${isSelected ? 'bg-amber-500/10' : 'hover:bg-fondo-muted'}`}
                    >
                      <div>
                        <p className={`text-sm font-medium ${isSelected ? 'text-amber-400' : 'text-white'}`}>{s.nombre}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {tieneReceta ? '✓ Con receta' : '— Sin receta'}
                        </p>
                      </div>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-400' : 'text-gray-600'}`} />
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Editor de ingredientes */}
          <div className="lg:col-span-2 rounded-lg border border-fondo-border overflow-hidden">
            {!selectedSabor ? (
              <div className="h-full flex items-center justify-center p-12 text-center text-gray-500">
                <div>
                  <FlaskConical className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>Selecciona un sabor para editar su receta</p>
                </div>
              </div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-fondo-border flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-white">{selectedSabor.nombre}</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {recetasMap[selectedSabor.id] ? `Versión ${recetasMap[selectedSabor.id].version} activa` : 'Sin receta — nueva versión 1'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500 uppercase tracking-wide">Coste estimado</p>
                    <p className="text-lg font-semibold text-amber-400">{formatEuros(costeEstimado)}<span className="text-xs font-normal text-gray-500">/kg</span></p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {ingredientes.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">Sin ingredientes. Añade el primero.</p>
                  ) : (
                    <div className="space-y-2">
                      {ingredientes.map((ing, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                          <select
                            value={ing.materia_prima_id}
                            onChange={(e) => actualizarIngrediente(idx, 'materia_prima_id', e.target.value)}
                            className={`flex-1 ${inputClass}`}
                          >
                            <option value="">Seleccionar ingrediente...</option>
                            {materias.map(m => (
                              <option key={m.id} value={m.id}>
                                {m.nombre} ({m.unidad_base}) — {m.precio_por_unidad.toFixed(3)} €/{m.unidad_base}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            value={ing.cantidad || ''}
                            onChange={(e) => actualizarIngrediente(idx, 'cantidad', parseFloat(e.target.value) || 0)}
                            placeholder="Cant."
                            className={`w-28 ${inputClass}`}
                          />
                          <span className="text-xs text-gray-500 w-12 shrink-0">
                            {ing.unidad_base ?? ''}
                          </span>
                          <button
                            onClick={() => eliminarIngrediente(idx)}
                            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-400/5 rounded transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={agregarIngrediente}
                    className="flex items-center gap-2 px-3 py-2 border border-dashed border-[hsl(30,8%,25%)] text-gray-400 hover:text-white hover:border-amber-500/50 text-sm rounded-md transition-colors w-full justify-center"
                  >
                    <Plus className="w-4 h-4" />
                    Añadir ingrediente
                  </button>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">Notas (opcional)</label>
                    <textarea
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      placeholder="Observaciones sobre esta receta..."
                      rows={2}
                      className={`w-full resize-none ${inputClass}`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-fondo-border">
                    <p className="text-sm text-gray-500">
                      Al guardar se crea una nueva versión de la receta.
                    </p>
                    <button
                      onClick={guardarReceta}
                      disabled={saving || ingredientes.length === 0}
                      className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-sm font-semibold rounded-md transition-colors"
                    >
                      {saving ? 'Guardando...' : 'Guardar receta'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}