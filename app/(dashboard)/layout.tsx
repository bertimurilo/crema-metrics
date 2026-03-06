import { Sidebar } from '@/components/app/Sidebar'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let tiendaNombre = 'Mi Heladería'
  if (user) {
    const { data: tienda } = await supabase
      .from('tiendas')
      .select('nombre')
      .eq('owner_id', user.id)
      .single() as any
    if (tienda?.nombre) tiendaNombre = tienda.nombre
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar tiendaNombre={tiendaNombre} />
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}