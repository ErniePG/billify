import { useState, useEffect } from 'react'
import { X, Building2, Save, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// Formatear RNC: XXX-XXXXX-X
const formatRNC = (value) => {
  const cleaned = value.replace(/\D/g, '')
  if (cleaned.length <= 3) return cleaned
  if (cleaned.length <= 8) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 8)}-${cleaned.slice(8, 9)}`
}

// Validación: ahora usa legal_name y tax_regime (nuevos nombres)
const empresaSchema = z.object({
  rnc: z.string()
    .min(11, 'RNC debe tener 11 caracteres')
    .regex(/^\d{3}-\d{5}-\d{1}$/, 'Formato: 000-00000-0'),
  legal_name: z.string().min(3, 'Mínimo 3 caracteres'),
  trade_name: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  tax_regime: z.enum(['Normal', 'Simplificado']),
})

export default function EmpresaModal({ isOpen, onClose, empresa = null, onSuccess }) {
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = !!empresa

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm({
    resolver: zodResolver(empresaSchema),
    defaultValues: {
      rnc: '', legal_name: '', trade_name: '',
      address: '', phone: '', email: '', tax_regime: 'Normal',
    }
  })

  const rncValue = watch('rnc')

  useEffect(() => {
    if (empresa) {
      // Poblar con los nuevos nombres de columna
      reset({
        rnc: empresa.rnc || '',
        legal_name: empresa.legal_name || '',
        trade_name: empresa.trade_name || '',
        address: empresa.address || '',
        phone: empresa.phone || '',
        email: empresa.email || '',
        tax_regime: empresa.tax_regime || 'Normal',
      })
    } else {
      reset({ rnc: '', legal_name: '', trade_name: '', address: '', phone: '', email: '', tax_regime: 'Normal' })
    }
  }, [empresa, reset])

  // Auto-formatear RNC
  useEffect(() => {
    if (rncValue && !isEditing) {
      const formatted = formatRNC(rncValue)
      if (formatted !== rncValue) setValue('rnc', formatted)
    }
  }, [rncValue, setValue, isEditing])

  const onSubmit = async (data) => {
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /companies (POST) o /companies/:id (PUT)
      const url = isEditing
        ? `${API_URL}/companies/${empresa.id}`
        : `${API_URL}/companies`
      const method = isEditing ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(data)
      })
      const result = await response.json()

      if (result.success) {
        toast.success(isEditing ? 'Empresa actualizada exitosamente' : 'Empresa creada exitosamente')
        onSuccess?.(result.data || null)
      } else {
        throw new Error(result.error || 'Error al guardar empresa')
      }
    } catch (error) {
      toast.error(error.message || 'Error al guardar empresa')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-8 border-4 border-primary-500">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-primary-500 to-accent-light p-6 flex items-center justify-between rounded-t-xl">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-dark-DEFAULT/10 rounded-xl">
              <Building2 className="h-8 w-8 text-dark-DEFAULT" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-dark-DEFAULT">{isEditing ? 'Editar Empresa' : 'Nueva Empresa'}</h2>
              <p className="text-sm text-dark-DEFAULT/70 font-semibold">
                {isEditing ? 'Actualiza los datos' : 'Completa el formulario'}
              </p>
            </div>
          </div>
          <button onClick={() => !isLoading && onClose()} disabled={isLoading}
            className="text-dark-DEFAULT hover:bg-dark-DEFAULT/10 p-2 rounded-lg transition disabled:opacity-50">
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          {/* RNC */}
          <div>
            <label className="block text-sm font-bold text-dark-DEFAULT mb-2">
              RNC * {!isEditing && <span className="text-xs font-normal text-dark-light">(Formato: 000-00000-0)</span>}
            </label>
            <input type="text" {...register('rnc')}
              className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold ${errors.rnc ? 'border-red-500' : 'border-secondary-300'} ${isEditing ? 'bg-secondary-100 cursor-not-allowed' : ''}`}
              placeholder="131-12345-6" maxLength={11} disabled={isEditing || isLoading} />
            {isEditing && <p className="mt-1 text-xs text-dark-light">⚠️ El RNC no se puede modificar</p>}
            {errors.rnc && <p className="mt-1 text-sm text-red-600 font-semibold">{errors.rnc.message}</p>}
          </div>

          {/* legal_name en lugar de razon_social */}
          <div>
            <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Razón Social *</label>
            <input type="text" {...register('legal_name')}
              className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.legal_name ? 'border-red-500' : 'border-secondary-300'}`}
              placeholder="Ej: Comercial Santo Domingo S.R.L." disabled={isLoading} />
            {errors.legal_name && <p className="mt-1 text-sm text-red-600 font-semibold">{errors.legal_name.message}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* trade_name en lugar de nombre_comercial */}
            <div>
              <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Nombre Comercial</label>
              <input type="text" {...register('trade_name')}
                className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Ej: CSD" disabled={isLoading} />
            </div>

            {/* tax_regime en lugar de regimen_fiscal */}
            <div>
              <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Régimen Fiscal *</label>
              <select {...register('tax_regime')} disabled={isLoading}
                className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold">
                <option value="Normal">Normal</option>
                <option value="Simplificado">Simplificado</option>
              </select>
            </div>
          </div>

          {/* address en lugar de direccion */}
          <div>
            <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Dirección</label>
            <textarea {...register('address')} rows={3} disabled={isLoading}
              className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              placeholder="Ej: Av. Winston Churchill, Santo Domingo" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* phone en lugar de telefono */}
            <div>
              <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Teléfono</label>
              <input type="tel" {...register('phone')} disabled={isLoading}
                className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="809-555-1234" />
            </div>

            <div>
              <label className="block text-sm font-bold text-dark-DEFAULT mb-2">Email</label>
              <input type="email" {...register('email')} disabled={isLoading}
                className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.email ? 'border-red-500' : 'border-secondary-300'}`}
                placeholder="info@empresa.com" />
              {errors.email && <p className="mt-1 text-sm text-red-600 font-semibold">{errors.email.message}</p>}
            </div>
          </div>

          {/* Botones */}
          <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t-2 border-primary-500/20">
            <button type="button" onClick={onClose} disabled={isLoading}
              className="w-full sm:flex-1 px-6 py-3 border-2 border-secondary-300 text-dark-DEFAULT font-semibold rounded-xl hover:bg-secondary-100 transition disabled:opacity-50">
              Cancelar
            </button>
            <button type="submit" disabled={isLoading}
              className="w-full sm:flex-1 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center justify-center space-x-2 transition transform hover:scale-105 disabled:opacity-50 disabled:transform-none shadow-lg">
              {isLoading
                ? <><Loader2 className="h-5 w-5 animate-spin" /><span>Guardando...</span></>
                : <><Save className="h-5 w-5" /><span>{isEditing ? 'Actualizar' : 'Crear Empresa'}</span></>
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
