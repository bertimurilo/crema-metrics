'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, Check, X, ShoppingBasket } from 'lucide-react'
import type { MateriaPrima } from '@/lib/types/database'

type Unidad = 'kg' | 'L' | 'unidad'

export default function MateriasPrimasPage() {
  const supabase = createClient()
  const [materias, setMaterias] = useState<MateriaPrima[]>([])
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<MateriaPrima | null>(null)

  // Form fields
  const [nombre, setNombre] = useState('')
  const [unidad, setUnidad] = useState<Unidad>('kg')
  const [precio, setPrecio] = useState('')
  const [proveedor, setProveedor] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: tienda } = await supabase
      .from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)
    const { data } = await supabase
      .from('materias_primas')
      .select('*')
      .eq('tienda_id', tienda.id)
      .order('nombre')
    setMaterias((data as MateriaPrima[]) ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { loadData() }, [loadData])

  function abrirFormNuevo() {
    setEditando(null)
    setNombre('')
    setUnidad('kg')
    setPrecio('')
    setProveedor('')
    setShowForm(true)
  }

  function abrirFormEditar(mp: MateriaPrima) {
    setEditando(mp)
    setNombre(mp.nombre)
    setUnidad(mp.unidad_base)
    setPrecio(mp.precio_por_unidad.toString())
    setProveedor(mp.proveedor ?? '')
    setShowForm(true)
  }

  function cancelar() {
    setShowForm(false)
    setEditando(null)
    setNombre('')
    setUnidad('kg')
    setPrecio('')
    setProveedor('')
  }

  async function guardar() {
    if (!tiendaId || !nombre.trim() || !precio) return
    setSaving(true)
    const precioNum = parseFloat(precio)

    if (editando) {
      const precioAnterior = editando.precio_por_unidad
      const { error } = await (supabase.from('materias_primas') as any)
        .update({
          nombre: nombre.trim(),
          unidad_base: unidad,
          precio_por_unidad: precioNum,
          proveedor: proveedor.trim() || null,
        })
        .eq('id', editando.id)

      if (error) {
        toast.error('Error: ' + error.message)
      } else {
        // Registrar cambio de precio en historial si cambió
        if (precioNum !== precioAnterior) {
          await (supabase.from('materias_primas_precios_hist') as any).insert([{
            materia_prima_id: editando.id,
            tienda_id: tiendaId,
            precio: precioNum,
          }])
        }
        toast.success('Materia prima actualizada')
        cancelar()
        loadData()
      }
    } else {
      const { data: nueva, error } = await (supabase.from('materias_primas') as any)
        .insert([{
          tienda_id: tiendaId,
          nombre: nombre.trim(),
          unidad_base: unidad,
          precio_por_unidad: precioNum,
          proveedor: proveedor.trim() || null,
          activo: true,
        }])
        .select()
        .single()

      if (error) {
        toast.error('Error: ' + error.message)
      } else {
        // Registrar precio inicial en historial
        if (nueva) {
          await (supabase.from('materias_primas_precios_hist') as any).insert([{
            materia_prima_id: nueva.id,
            tienda_id: tiendaId,
            precio: precioNum,
          }])
        }
        toast.success('Materia prima creada')
        cancelar()
        loadData()
      }
    }
    setSaving(false)
  }

  async function toggleActivo(mp: MateriaPrima) {
    const { error } = await (supabase.from('materias_primas') as any)
      .update({ activo: !mp.activo }).eq('id', mp.id)
    if (error) toast.error('Error: ' + error.message)
    else loadData()
  }

  async function eliminar(id: string) {
    if (!confirm('¿Seguro que quieres eliminar esta materia prima?')) return
    const { error } = await (supabase.from('materias_primas') as any).delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Materia prima eliminada'); loadData() }
  }

  const inputClass = 'w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50'

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-white">Materias primas</h1>
          <p className="text-gray-400 mt-1">Ingredientes y precios de coste</p>
        </div>
        <button
          onClick={abrirFormNuevo}
          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nueva materia prima
        </button>
      </div>

      {showForm && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5 space-y-4">
          <h3 className="font-semibold text-amber-400">
            {editando ? 'Editar materia prima' : 'Nueva materia prima'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Nombre</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Leche entera, Azúcar..."
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Unidad</label>
              <select
                value={unidad}
                onChange={(e) => setUnidad(e.target.value as Unidad)}
                className={inputClass}
              >
                <option value="kg">kg</option>
                <option value="L">L (litros)</option>
                <option value="unidad">unidad</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Precio (€ por unidad)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="0.00"
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Proveedor (opcional)</label>
              <input
                type="text"
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                placeholder="Ej: Lácteos García"
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={guardar}
              disabled={!nombre.trim() || !precio || saving}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-sm font-semibold rounded-md transition-colors"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              onClick={cancelar}
              className="flex items-center gap-2 px-4 py-2 bg-[hsl(30,8%,16%)] hover:bg-[hsl(30,8%,20%)] text-white text-sm rounded-md transition-colors"
            >
              <X className="w-4 h-4" />
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-fondo-border overflow-hidden">
        <div className="px-5 py-4 border-b border-fondo-border flex items-center justify-between">
          <h2 className="font-semibold text-white">Ingredientes</h2>
          <span className="text-xs text-gray-500">{materias.length} registradas</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500">Cargando...</div>
        ) : materias.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <ShoppingBasket className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-white">Sin materias primas todavía</p>
            <p className="text-sm mt-1">Añade tus ingredientes para calcular costes de recetas.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fondo-border bg-fondo-muted">
                  {['Nombre', 'Unidad', 'Precio actual', 'Proveedor', 'Estado', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-fondo-border">
                {materias.map((mp) => (
                  <tr key={mp.id} className="hover:bg-fondo-muted transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{mp.nombre}</td>
                    <td className="px-4 py-3 text-gray-400">{mp.unidad_base}</td>
                    <td className="px-4 py-3 text-white tabular-nums">{mp.precio_por_unidad.toFixed(3)} €/{mp.unidad_base}</td>
                    <td className="px-4 py-3 text-gray-400">{mp.proveedor ?? <span className="text-gray-600">—</span>}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActivo(mp)}
                        className={`px-2 py-0.5 rounded text-xs border transition-colors ${mp.activo ? 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20 hover:bg-gray-500/20'}`}
                      >
                        {mp.activo ? 'Activo' : 'Inactivo'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          onClick={() => abrirFormEditar(mp)}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-[hsl(30,8%,16%)] rounded transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => eliminar(mp.id)}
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