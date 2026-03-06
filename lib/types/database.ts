export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      tiendas: {
        Row: {
          id: string; nombre: string; owner_id: string; modo_precio: 'kg' | '100g'
          alerta_consumo_max_kg: number | null; alerta_margen_min_pct: number | null
          alerta_variacion_coste_pct: number | null; hora_recordatorio_cierre: string | null
          hora_cierre_automatico: string | null; email_reporte_diario: string | null
          created_at: string; updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['tiendas']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['tiendas']['Insert']>
      }
      materias_primas: {
        Row: {
          id: string; tienda_id: string; nombre: string; unidad_base: 'kg' | 'L' | 'unidad'
          precio_por_unidad: number; proveedor: string | null; activo: boolean
          precio_actualizado_at: string; created_at: string; updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['materias_primas']['Row'], 'id' | 'created_at' | 'updated_at' | 'precio_actualizado_at'>
        Update: Partial<Database['public']['Tables']['materias_primas']['Insert']>
      }
      sabores: {
        Row: {
          id: string; tienda_id: string; nombre: string
          precio_venta: number; activo: boolean; created_at: string; updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['sabores']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['sabores']['Insert']>
      }
      recetas: {
        Row: {
          id: string; tienda_id: string; sabor_id: string; version: number
          notas: string | null; activa: boolean; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['recetas']['Row'], 'id' | 'created_at' | 'version'>
        Update: Partial<Database['public']['Tables']['recetas']['Insert']>
      }
      receta_ingredientes: {
        Row: { id: string; receta_id: string; materia_prima_id: string; cantidad: number }
        Insert: Omit<Database['public']['Tables']['receta_ingredientes']['Row'], 'id'>
        Update: Partial<Database['public']['Tables']['receta_ingredientes']['Insert']>
      }
      lotes_produccion: {
        Row: {
          id: string; tienda_id: string; sabor_id: string; receta_id: string
          fecha: string; hora: string; kg_producidos: number
          coste_lote: number | null; coste_por_kg: number | null
          estado: 'activo' | 'cerrado'; notas: string | null
          created_by: string | null; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['lotes_produccion']['Row'], 'id' | 'created_at' | 'coste_lote' | 'coste_por_kg'>
        Update: Partial<Database['public']['Tables']['lotes_produccion']['Insert']>
      }
      pesajes_diarios: {
        Row: {
          id: string; tienda_id: string; sabor_id: string; fecha: string
          peso_apertura: number; peso_cierre: number | null; ajuste_kg: number
          motivo_ajuste: 'merma' | 'degustacion' | 'ajuste_inventario' | null
          nota: string | null; created_by: string | null; created_at: string; updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['pesajes_diarios']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['pesajes_diarios']['Insert']>
      }
    }
    Views: {
      reporte_diario: {
        Row: {
          tienda_id: string; fecha: string; sabor_id: string; sabor: string
          peso_apertura: number; peso_cierre: number | null; ajuste_kg: number
          motivo_ajuste: string | null; kg_consumidos: number; precio_venta_kg: number
          coste_por_kg: number | null; lote_id: string | null
          ingresos: number; cogs: number; lucro: number; margen_pct: number | null
          sin_lote: boolean; pendiente_cierre: boolean; pesaje_inconsistente: boolean
        }
      }
      resumen_diario: {
        Row: {
          tienda_id: string; fecha: string; total_ingresos: number
          total_cogs: number; total_lucro: number; margen_total_pct: number | null
          num_sabores: number; sabores_sin_lote: number; sabores_sin_cierre: number
        }
      }
    }
    Functions: {
      mis_tiendas: { Args: Record<string, never>; Returns: string[] }
    }
  }
}

export type Tienda = Database['public']['Tables']['tiendas']['Row']
export type MateriaPrima = Database['public']['Tables']['materias_primas']['Row']
export type Sabor = Database['public']['Tables']['sabores']['Row']
export type Receta = Database['public']['Tables']['recetas']['Row']
export type LoteProduccion = Database['public']['Tables']['lotes_produccion']['Row']
export type PesajeDiario = Database['public']['Tables']['pesajes_diarios']['Row']
export type ReporteDiario = Database['public']['Views']['reporte_diario']['Row']
export type ResumenDiario = Database['public']['Views']['resumen_diario']['Row']