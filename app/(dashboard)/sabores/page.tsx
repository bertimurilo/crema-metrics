'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react'
import type { Sabor } from '@/lib/types/database'

export default function SaboresPage() {
  const supabase = createClient()
  const [sabores, setSabores] = useState<Sabor[]>([])
  const [tiendaId, setTiendaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Sabor | null>(null)
  const [nombre, setNombre] = useState('')
  const [precio, setPrecio] = useState('')
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: tienda } = await supabase
      .from('tiendas').select('id').eq('owner_id', user.id).single() as any
    if (!tienda) return
    setTiendaId(tienda.id)
    const { data } = await supabase
      .from('sabores').select('*').eq('tienda_id', tienda.id).order('nombre')
    setSabores(data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { loadData() }, [loadData])

  function abrirFormNuevo() {
    setEditando(null)
    setNombre('')
    setPrecio('')
    setShowForm(true)
  }

  function abrirFormEditar(sabor: Sabor) {
    setEditando(sabor)
    setNombre(sabor.nombre)
    setPrecio(sabor.precio_venta.toString())
    setShowForm(true)
  }

  function cancelar() {
    setShowForm(false)
    setEditando(null)
    setNombre('')
    setPrecio('')
  }

  async function guardar() {
    if (!tiendaId || !nombre.trim() || !precio) return
    setSaving(true)

    if (editando) {
      const { error } = await (supabase.from('sabores') as any)
        .update({ nombre: nombre.trim(), precio_venta: parseFloat(precio) })
        .eq('id', editando.id)
      if (error) toast.error('Error: ' + error.message)
      else { toast.success('Sabor actualizado'); cancelar(); loadData() }
    } else {
      const { error } = await (supabase.from('sabores') as any)
        .insert([{ tienda_id: tiendaId, nombre: nombre.trim(), precio_venta: parseFloat(precio), activo: true }])
      if (error) toast.error('Error: ' + error.message)
      else { toast.success('Sabor creado'); cancelar(); loadData() }
    }
    setSaving(false)
  }

  async function toggleActivo(sabor: Sabor) {
    const { error } = await (supabase.from('sabores') as any)
      .update({ activo: !sabor.activo }).eq('id', sabor.id)
    if (error) toast.error('Error: ' + error.message)
    else loadData()
  }

  async function eliminar(id: string) {
    if (!confirm('¿Seguro que quieres eliminar este sabor?')) return
    const { error } = await (supabase.from('sabores') as any).delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Sabor eliminado'); loadData() }
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-white">Sabores</h1>
          <p className="text-gray-400 mt-1">Gestiona tus sabores y precios de venta</p>
        </div>
        <button
          onClick={abrirFormNuevo}
          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuevo sabor
        </button>
      </div>

      {showForm && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5 space-y-4">
          <h3 className="font-semibold text-amber-400">
            {editando ? 'Editar sabor' : 'Nuevo sabor'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Nombre</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Chocolate, Vainilla..."
                className="w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white">Precio venta (€/kg)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="12.50"
                className="w-full px-3 py-2 bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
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

      <div className="rounded-lg border border-[hsl(30,8%,18%)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[hsl(30,8%,18%)] flex items-center justify-between">
          <h2 className="font-semibold text-white">Tus sabores</h2>
          <span className="text-xs text-gray-500">{sabores.length} sabores</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500">Cargando...</div>
        ) : sabores.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <p className="font-medium text-white">Sin sabores todavía</p>
            <p className="text-sm mt-1">Crea tu primer sabor para empezar.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[hsl(30,8%,18%)] bg-[hsl(30,8%,11%)]">
                {['Sabor', 'Precio venta', 'Estado', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(30,8%,18%)]">
              {sabores.map((s) => (
                <tr key={s.id} className="hover:bg-[hsl(30,8%,11%)] transition-colors">
                  <td className="px-4 py-3 font-medium text-white">{s.nombre}</td>
                  <td className="px-4 py-3 text-gray-400">{s.precio_venta.toFixed(2)} €/kg</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleActivo(s)} className={`px-2 py-0.5 rounded text-xs border transition-colors ${s.activo ? 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20 hover:bg-gray-500/20'}`}>
                      {s.activo ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        onClick={() => abrirFormEditar(s)}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-[hsl(30,8%,16%)] rounded transition-colors"
                      ><Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => eliminar(s.id)} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-400/5 rounded transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}