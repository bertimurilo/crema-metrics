'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { crearTienda } from '@/app/actions/auth'
import { toast } from 'sonner'

export default function RegistroPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombreTienda, setNombreTienda] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleRegistro() {
    if (!nombreTienda.trim()) {
      toast.error('El nombre de tu heladería es obligatorio')
      return
    }
    setLoading(true)

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nombre_tienda: nombreTienda } },
    })

    if (error) {
      toast.error(error.message)
      setLoading(false)
      return
    }

    if (!data.user?.id) {
      toast.success('¡Revisa tu email para confirmar la cuenta!')
      setLoading(false)
      return
    }

    // Usar Server Action para el insert — evita el problema de RLS desde cliente
    const { error: tiendaError } = await crearTienda(nombreTienda.trim())

    if (tiendaError) {
      toast.error('Error al crear la tienda: ' + tiendaError)
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-fondo-base flex items-center justify-center p-8">
      <div className="w-full max-w-sm space-y-8">
        <div>
          <div className="flex items-center gap-2 mb-6">
            <img src="/logo.png" alt="CremaMetrics" className="w-14 h-14 object-contain" />
            <span className="text-white font-semibold text-lg">CremaMetrics</span>
          </div>
          <h2 className="text-3xl font-semibold text-white">Crea tu cuenta</h2>
          <p className="text-gray-400 mt-2">Empieza a saber tu lucro real por sabor.</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Nombre de tu heladería</label>
            <input
              type="text"
              value={nombreTienda}
              onChange={(e) => setNombreTienda(e.target.value)}
              placeholder="Heladería Artesana..."
              className="w-full px-4 py-2.5 rounded-md bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@heladeria.com"
              className="w-full px-4 py-2.5 rounded-md bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="w-full px-4 py-2.5 rounded-md bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
            />
          </div>
          <button
            onClick={handleRegistro}
            disabled={loading || !email || !password || !nombreTienda}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-md transition-colors"
          >
            {loading ? 'Creando cuenta...' : 'Crear cuenta gratis'}
          </button>
        </div>

        <p className="text-center text-sm text-gray-400">
          ¿Ya tienes cuenta?{' '}
          <a href="/login" className="text-amber-400 hover:text-amber-300">Entrar</a>
        </p>
      </div>
    </div>
  )
}