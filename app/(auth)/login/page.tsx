'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    console.log('Login result:', { data, error })
    if (error) {
      toast.error(error.message)
    } else {
      window.location.href = '/pesajes'
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-fondo-base flex">
      {/* Lado izquierdo (Landing Minimalista) */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 border-r border-fondo-border">

        {/* 1. Logo */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="CremaMetrics" className="w-16 h-auto object-contain" />
          <span className="text-white font-semibold text-lg">CremaMetrics</span>
        </div>

        {/* 2. Headline + subtítulo */}
        <div className="space-y-5">
          <h1 className="text-5xl font-semibold leading-tight text-white">
            ¿Sabes cuánto ganas<br />
            <span className="text-amber-400">por kilo de pistacho?</span>
          </h1>
          <p className="text-gray-400 text-lg max-w-sm leading-relaxed">
            Pesas al abrir y al cerrar. CremaMetrics hace el resto — coste real, ingresos reales, lucro real por sabor.
          </p>

          {/* 3. Mini dashboard simulado */}
          <div className="rounded-xl border border-[hsl(30,8%,20%)] bg-fondo-card p-5 space-y-4 max-w-sm shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 font-medium tracking-wider">HOY · LUCRO POR SABOR</span>
              <span className="text-xs text-green-400 font-medium">↑ +12% vs ayer</span>
            </div>
            <div className="space-y-3">
              {[
                { sabor: 'Pistacho', lucro: '38,40 €', margen: '71%', positivo: true },
                { sabor: 'Chocolate 70%', lucro: '29,10 €', margen: '63%', positivo: true },
                { sabor: 'Vainilla', lucro: '8,20 €', margen: '38%', positivo: false },
              ].map((s) => (
                <div key={s.sabor} className="flex items-center justify-between">
                  <span className="text-sm text-white">{s.sabor}</span>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-semibold ${s.positivo ? 'text-green-400' : 'text-red-400'}`}>
                      {s.lucro}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.positivo
                      ? 'bg-green-500/10 text-green-400'
                      : 'bg-red-500/10 text-red-400'
                      }`}>
                      {s.margen}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-fondo-border flex items-center justify-between">
              <span className="text-xs text-gray-500">Total lucro hoy</span>
              <span className="text-sm font-semibold text-white">75,70 €</span>
            </div>
          </div>
        </div>

        {/* 4. Footer mínimo */}
        <p className="text-gray-600 text-xs">© 2025 CremaMetrics</p>

      </div>

      {/* Lado derecho (Login Form Simplificado) */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-8">
          <div>
            <h2 className="text-3xl font-semibold text-white">Bienvenido</h2>
            <p className="text-gray-400 mt-2">Accede para ver el lucro de hoy.</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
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
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-md bg-[hsl(30,8%,16%)] border border-[hsl(30,8%,18%)] text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
              />
            </div>
            <button
              onClick={handleLogin}
              disabled={loading || !email || !password}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-md transition-colors"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </div>

          <p className="text-center text-sm text-gray-400">
            ¿Sin cuenta?{' '}
            <a href="/registro" className="text-amber-400 hover:text-amber-300 font-medium transition-colors">Crear cuenta</a>
          </p>
        </div>
      </div>
    </div>
  )
}