import { useEffect, useState } from 'react'
import { X, Building2, Save, Loader2, Camera } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'

import { empresasApi } from '../../hooks/useApi'
import FieldLabel, { FieldHelpIcon } from '../ui/FieldLabel'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { extractImageFileFromInput } from '../../utils/fileUploads'
import { formatDominicanPhone, formatRNC } from '../../utils/inputFormatters'
import { EMAIL_VALIDATION_MESSAGE, isValidEmail } from '../../utils/validators'

const empresaSchema = z.object({
  rnc: z.string()
    .min(11, 'RNC debe tener 11 caracteres')
    .regex(/^\d{3}-\d{5}-\d{1}$/, 'Formato: 000-00000-0'),
  legal_name: z.string().min(3, 'Minimo 3 caracteres'),
  trade_name: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().trim().refine((value) => isValidEmail(value), EMAIL_VALIDATION_MESSAGE),
  tax_regime: z.enum(['Normal', 'Simplificado']),
  logo_url: z.string().url('Logo invalido').optional().or(z.literal('')),
})

const emptyValues = {
  rnc: '',
  legal_name: '',
  trade_name: '',
  address: '',
  phone: '',
  email: '',
  tax_regime: 'Normal',
  logo_url: '',
}

export default function EmpresaModal({ isOpen, onClose, empresa = null, onSuccess }) {
  const [isLoading, setIsLoading] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const isEditing = !!empresa

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm({
    resolver: zodResolver(empresaSchema),
    defaultValues: emptyValues,
  })

  const rncValue = watch('rnc')
  const logoPreview = watch('logo_url')

  useEffect(() => {
    if (empresa) {
      reset({
        rnc: empresa.rnc || '',
        legal_name: empresa.legal_name || '',
        trade_name: empresa.trade_name || '',
        address: empresa.address || '',
        phone: empresa.phone || '',
        email: empresa.email || '',
        tax_regime: empresa.tax_regime || 'Normal',
        logo_url: empresa.logo_url || '',
      })
    } else {
      reset(emptyValues)
    }
  }, [empresa, reset])

  useEffect(() => {
    if (rncValue && !isEditing) {
      const formatted = formatRNC(rncValue)
      if (formatted !== rncValue) {
        setValue('rnc', formatted, { shouldDirty: true })
      }
    }
  }, [rncValue, setValue, isEditing])

  const handleLogoChange = async (event) => {
    const { file, error } = extractImageFileFromInput(event, {
      maxSizeMb: 5,
      tooLargeMessage: 'El logo no debe superar 5MB',
    })

    if (error) {
      toast.error(error)
      return
    }

    if (!file) return

    setUploadingLogo(true)
    try {
      const result = await empresasApi.uploadLogo(file)
      if (!result.success) {
        throw new Error(result.error || 'Error al subir logo')
      }

      setValue('logo_url', result.data.url, {
        shouldDirty: true,
        shouldValidate: true,
      })
      toast.success('Logo cargado. Guarda la empresa para aplicarlo.')
    } catch (error) {
      toast.error(error.message || 'Error al subir logo')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handlePhoneChange = (event) => {
    setValue('phone', formatDominicanPhone(event.target.value), {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  const onSubmit = async (data) => {
    setIsLoading(true)
    try {
      const result = isEditing
        ? await empresasApi.update(empresa.id, data)
        : await empresasApi.create(data)

      if (!result.success) {
        throw new Error(result.error || 'Error al guardar empresa')
      }

      toast.success(isEditing ? 'Empresa actualizada exitosamente' : 'Empresa creada exitosamente')
      onSuccess?.(result.data || null)
    } catch (error) {
      toast.error(error.message || 'Error al guardar empresa')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  const blockInteraction = isLoading || uploadingLogo

  return (
    <div className="fixed inset-0 z-50 bg-black/55 p-3 sm:p-4">
      <div className="flex h-full items-start justify-center overflow-y-auto">
        <div className="my-4 flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-4 border-primary-500 bg-white shadow-2xl sm:my-8 sm:max-h-[calc(100vh-4rem)] max-h-[calc(100vh-1.5rem)]">
          <div className="sticky top-0 z-10 flex items-start justify-between rounded-t-xl bg-gradient-to-r from-primary-500 to-accent-light p-5 sm:items-center sm:p-6">
          <div className="flex items-center space-x-3">
            <div className="rounded-xl bg-dark-DEFAULT/10 p-2">
              <Building2 className="h-8 w-8 text-dark-DEFAULT" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-dark-DEFAULT">{isEditing ? 'Editar Empresa' : 'Nueva Empresa'}</h2>
              <p className="text-sm font-semibold text-dark-DEFAULT/70">
                {isEditing ? 'Actualiza los datos y su identidad visual' : 'Completa el formulario de la empresa'}
              </p>
            </div>
          </div>
          <button
            onClick={() => !blockInteraction && onClose()}
            disabled={blockInteraction}
            className="rounded-lg p-2 text-dark-DEFAULT transition hover:bg-dark-DEFAULT/10 disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 overflow-y-auto p-5 sm:p-6">
          <div className="rounded-2xl border-2 border-primary-500/20 bg-secondary-50 p-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-primary-500 bg-white shadow-lg">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo de empresa" className="h-full w-full object-cover" />
                  ) : (
                    <Building2 className="h-11 w-11 text-dark-light" />
                  )}
                </div>

                <label
                  className={`absolute -bottom-2 -right-2 rounded-full bg-primary-500 p-2 text-dark-DEFAULT shadow-lg transition ${blockInteraction ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-primary-600'}`}
                >
                  <Camera className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoChange}
                    disabled={blockInteraction}
                  />
                </label>

                {uploadingLogo && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/30">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left">
                <p className="text-xs font-black uppercase tracking-[0.18em] text-primary-700">Identidad visual</p>
                <h3 className="mt-2 inline-flex items-center gap-1.5 text-lg font-bold text-dark-DEFAULT">
                  <span>Logo de la empresa</span>
                  <FieldHelpIcon help={FIELD_HELP.companyLogo} />
                </h3>
                <p className="mt-1 text-sm text-dark-light">
                  Se mostrara en el listado de empresas, en las facturas PDF y en los reportes PDF.
                </p>
                <p className="mt-2 text-xs font-semibold text-dark-light">
                  Formatos: PNG, JPG, JPEG, GIF o WEBP. Tamano maximo: 5MB.
                </p>
              </div>
            </div>

            <input type="hidden" {...register('logo_url')} />
            {errors.logo_url && <p className="mt-3 text-sm font-semibold text-red-600">{errors.logo_url.message}</p>}
          </div>

          <div>
            <FieldLabel help={FIELD_HELP.rnc} className="mb-2 block text-sm font-bold text-dark-DEFAULT">
              RNC * {!isEditing && <span className="text-xs font-normal text-dark-light">(Formato: 000-00000-0)</span>}
            </FieldLabel>
              <input
                type="text"
                {...register('rnc')}
                inputMode="numeric"
                className={`w-full rounded-xl border-2 px-4 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.rnc ? 'border-red-500' : 'border-secondary-300'} ${isEditing ? 'cursor-not-allowed bg-secondary-100' : ''}`}
                placeholder="131-12345-6"
                maxLength={11}
                disabled={isEditing || blockInteraction}
            />
            {isEditing && <p className="mt-1 text-xs text-dark-light">El RNC no se puede modificar</p>}
            {errors.rnc && <p className="mt-1 text-sm font-semibold text-red-600">{errors.rnc.message}</p>}
          </div>

          <div>
            <FieldLabel help={FIELD_HELP.legalName} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Razon Social *</FieldLabel>
            <input
              type="text"
              {...register('legal_name')}
              className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.legal_name ? 'border-red-500' : 'border-secondary-300'}`}
              placeholder="Ej: Comercial Santo Domingo S.R.L."
              disabled={blockInteraction}
            />
            {errors.legal_name && <p className="mt-1 text-sm font-semibold text-red-600">{errors.legal_name.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <FieldLabel help={FIELD_HELP.tradeName} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Nombre Comercial</FieldLabel>
              <input
                type="text"
                {...register('trade_name')}
                className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Ej: CSD"
                disabled={blockInteraction}
              />
            </div>

            <div>
              <FieldLabel help={FIELD_HELP.taxRegime} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Regimen Fiscal *</FieldLabel>
              <select
                {...register('tax_regime')}
                disabled={blockInteraction}
                className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="Normal">Normal</option>
                <option value="Simplificado">Simplificado</option>
              </select>
            </div>
          </div>

          <div>
            <FieldLabel help={FIELD_HELP.address} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Direccion</FieldLabel>
            <textarea
              {...register('address')}
              rows={3}
              disabled={blockInteraction}
              className="w-full resize-none rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Ej: Av. Winston Churchill, Santo Domingo"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <FieldLabel help={FIELD_HELP.phone} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Telefono</FieldLabel>
              <input
                type="tel"
                {...register('phone')}
                inputMode="numeric"
                maxLength={12}
                onChange={handlePhoneChange}
                disabled={blockInteraction}
                className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="809-555-1234"
              />
            </div>

            <div>
              <FieldLabel help={FIELD_HELP.email} className="mb-2 block text-sm font-bold text-dark-DEFAULT">Email</FieldLabel>
              <input
                type="text"
                {...register('email')}
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="email"
                spellCheck={false}
                disabled={blockInteraction}
                className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.email ? 'border-red-500' : 'border-secondary-300'}`}
                placeholder="info@empresa.com"
              />
              {errors.email && <p className="mt-1 text-sm font-semibold text-red-600">{errors.email.message}</p>}
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 border-t-2 border-primary-500/20 pt-4 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={blockInteraction}
              className="w-full rounded-xl border-2 border-secondary-300 px-6 py-3 font-semibold text-dark-DEFAULT transition hover:bg-secondary-100 disabled:opacity-50 sm:flex-1"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={blockInteraction}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT shadow-lg transition hover:scale-105 hover:bg-primary-600 disabled:transform-none disabled:opacity-50 sm:flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Save className="h-5 w-5" />
                  <span>{isEditing ? 'Actualizar' : 'Crear Empresa'}</span>
                </>
              )}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  )
}
