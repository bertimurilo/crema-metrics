'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard, Scale, IceCream2, FlaskConical,
  PackagePlus, BarChart3, ShoppingBasket, Settings, LogOut,
} from 'lucide-react'
import { toast } from 'sonner'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/pesajes', label: 'Pesajes', icon: Scale },
  { href: '/sabores', label: 'Sabores', icon: IceCream2 },
  { href: '/materias-primas', label: 'Materias primas', icon: ShoppingBasket },
  { href: '/recetas', label: 'Recetas', icon: FlaskConical },
  { href: '/produccion', label: 'Producción', icon: PackagePlus },
  { href: '/reportes', label: 'Reportes', icon: BarChart3 },
]

export function Sidebar({ tiendaNombre }: { tiendaNombre: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
    toast.success('Sesión cerrada')
  }

  return (
    <aside className="w-60 min-h-screen bg-fondo-card border-r border-fondo-border flex flex-col">
      <div className="h-16 flex items-center px-5 border-b border-fondo-border">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="CremaMetrics" className="w-10 h-10 object-contain" />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-white truncate">CremaMetrics</p>
            <p className="text-xs text-gray-500 truncate">{tiendaNombre}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-0.5">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${isActive
                ? 'bg-amber-500/10 text-amber-400 font-medium'
                : 'text-gray-400 hover:text-white hover:bg-fondo-input'
                }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-gray-500'}`} />
              {label}
            </Link>
          )
        })}
      </nav>

      <Link
        href="/ajustes"
        className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-gray-400 hover:text-white hover:bg-fondo-input transition-colors"
      >
        <Settings className="w-4 h-4" />
        Ajustes
      </Link>
      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-gray-400 hover:text-red-400 hover:bg-red-400/5 transition-colors"
      >
        <LogOut className="w-4 h-4" />
        Cerrar sesión
      </button>
    </aside>
  )
}