'use server'

import { createClient } from '@/lib/supabase/server'

export async function crearTienda(nombre: string): Promise<{ error: string | null }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        return { error: 'No autenticado' }
    }

    const { error } = await (supabase.from('tiendas') as any).insert([{
        nombre,
        owner_id: user.id,
        modo_precio: 'kg',
    }])

    return { error: error?.message ?? null }
}
