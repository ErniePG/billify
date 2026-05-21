import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Plus, Search, Package, Edit, Trash2,
  DollarSign, TrendingUp, Tag, Upload,
  X, Loader2, Building2, Save, Shield
} from 'lucide-react'
import toast from 'react-hot-toast'
import FieldLabel, { FieldHelpIcon } from '../../components/ui/FieldLabel'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { productosApi } from '../../hooks/useApi'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { invalidateProductWorkspace, useProductsWorkspaceQuery } from '../../hooks/useWorkspaceQueries'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { extractImageFileFromInput } from '../../utils/fileUploads'
import { sanitizeApiErrorMessage } from '../../utils/apiErrors'
import { formatBranchName, formatCurrency } from '../../utils/formatters'
import { getMoneyValidationMessage, MAX_MONEY_VALUE } from '../../utils/validators'
import { ITBIS_RATE_OPTIONS, normalizeItbisRate } from '../../utils/taxOptions'

const EMPTY_PRODUCTS = []
const EMPTY_CATEGORIES = []
const EMPTY_UNITS = []
const EMPTY_BRANCHES = []
const EMPTY_PRODUCT_STATS = {
  total: 0,
  productos: 0,
  servicios: 0,
  valor_total: 0,
  stock_bajo: 0,
}
const EMPTY_CATEGORY_FORM = {
  name: '',
  description: '',
}
const EMPTY_UNIT_FORM = {
  name: '',
  description: '',
}

const buildEmptyForm = (defaultTaxRate = 18) => ({
  branch_id: '',
  code: '', name: '', description: '', category_id: '',
  type: 'producto', price: '', cost: '',
  has_tax: true, tax_rate: normalizeItbisRate(defaultTaxRate),
  unit_of_measure: 'unidad',
  stock: 0, min_stock: 0, track_stock: false, image_url: ''
})

export default function ProductosPage() {
  const queryClient = useQueryClient()
  const {
    activeCompany: empresaActiva,
    activeCompanyId: empresaSeleccionada,
    can,
  } = useCompanyScope()
  const [searchTerm, setSearchTerm] = useState('')
  const [filterTipo, setFilterTipo] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [productoEditando, setProductoEditando] = useState(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [submittingProduct, setSubmittingProduct] = useState(false)
  const [selectedBranchId, setSelectedBranchId] = useState('')
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM)
  const [categoryEditing, setCategoryEditing] = useState(null)
  const [submittingCategory, setSubmittingCategory] = useState(false)
  const [unitForm, setUnitForm] = useState(EMPTY_UNIT_FORM)
  const [unitEditing, setUnitEditing] = useState(null)
  const [submittingUnit, setSubmittingUnit] = useState(false)

  // FormData con los nuevos nombres de columna
  const { companySettings } = useCompanySettings(empresaSeleccionada)
  const currency = companySettings.currency
  const defaultTaxRate = normalizeItbisRate(companySettings.tax_rate || 18)
  const [formData, setFormData] = useState(buildEmptyForm())
  const canManageProducts = can('manage_products')
  const {
    data: productsWorkspace,
    isLoading,
    isFetching,
    error,
  } = useProductsWorkspaceQuery(empresaSeleccionada)
  const productos = productsWorkspace?.products ?? EMPTY_PRODUCTS
  const categorias = productsWorkspace?.categories ?? EMPTY_CATEGORIES
  const unidades = productsWorkspace?.units ?? EMPTY_UNITS
  const sucursales = productsWorkspace?.branches ?? EMPTY_BRANCHES
  const predefinedCategories = useMemo(
    () => categorias.filter((categoria) => !categoria.company_id),
    [categorias]
  )
  const customCategories = useMemo(
    () => categorias.filter((categoria) => categoria.company_id),
    [categorias]
  )
  const predefinedUnits = useMemo(
    () => unidades.filter((unit) => !unit.company_id),
    [unidades]
  )
  const customUnits = useMemo(
    () => unidades.filter((unit) => unit.company_id),
    [unidades]
  )
  const unitOptions = useMemo(() => {
    const options = unidades.map((unit) => ({
      value: unit.code,
      label: unit.name,
    }))
    if (formData.unit_of_measure && !options.some((option) => option.value === formData.unit_of_measure)) {
      options.push({
        value: formData.unit_of_measure,
        label: formData.unit_of_measure,
      })
    }
    return options
  }, [formData.unit_of_measure, unidades])

  useEffect(() => {
    if (!error) return

    toast.error(error.message || 'Error al cargar productos')
  }, [error])

  useEffect(() => {
    if (!sucursales.length) {
      setSelectedBranchId('')
      return
    }

    setSelectedBranchId((current) => {
      if (current && sucursales.some((sucursal) => String(sucursal.id) === String(current))) {
        return current
      }

      const principal = sucursales.find((sucursal) => sucursal.is_main)
      return String((principal || sucursales[0]).id)
    })
  }, [sucursales])

  useEffect(() => {
    resetCategoryForm()
    resetUnitForm()
  }, [empresaSeleccionada])

  const abrirModal = (producto = null) => {
    if (!empresaSeleccionada) { toast.error('Selecciona una empresa primero'); return }
    if (!canManageProducts) { toast.error('Tu rol actual no puede gestionar productos en esta empresa'); return }
    if (producto) {
      setProductoEditando(producto)
      // Mapear desde los nuevos nombres de columna del backend
      setFormData({
        branch_id: producto.branch_id ? String(producto.branch_id) : '',
        code: producto.code || '',
        name: producto.name || '',
        description: producto.description || '',
        category_id: producto.category_id || '',
        type: producto.type || 'producto',
        price: producto.price || '',
        cost: producto.cost || '',
        has_tax: producto.has_tax !== false,
        tax_rate: normalizeItbisRate(producto.tax_rate || defaultTaxRate, defaultTaxRate),
        unit_of_measure: producto.unit_of_measure || 'unidad',
        stock: producto.stock || 0,
        min_stock: producto.min_stock || 0,
        track_stock: producto.track_stock || false,
        image_url: producto.image_url || ''
      })
    } else {
      setProductoEditando(null)
      setFormData({
        ...buildEmptyForm(defaultTaxRate),
        branch_id: selectedBranchId ? String(selectedBranchId) : '',
      })
    }
    setIsModalOpen(true)
  }

  const cerrarModal = (force = false) => {
    if (!force && (uploadingImage || submittingProduct)) {
      return
    }

    setIsModalOpen(false)
    setProductoEditando(null)
    setFormData(buildEmptyForm(defaultTaxRate))
  }

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const resetCategoryForm = () => {
    setCategoryForm(EMPTY_CATEGORY_FORM)
    setCategoryEditing(null)
  }

  const handleCategoryFormChange = (event) => {
    const { name, value } = event.target
    setCategoryForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSubmitCategory = async (event) => {
    event.preventDefault()
    if (!empresaSeleccionada) {
      toast.error('Selecciona una empresa primero')
      return
    }
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede gestionar categorias en esta empresa')
      return
    }
    if (!categoryForm.name.trim()) {
      toast.error('Escribe el nombre de la categoria')
      return
    }

    setSubmittingCategory(true)
    try {
      const payload = {
        company_id: empresaSeleccionada,
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim(),
      }
      const result = categoryEditing
        ? await productosApi.updateCategory(categoryEditing.id, payload)
        : await productosApi.createCategory(payload)

      if (!result.success) throw new Error(result.error)

      toast.success(categoryEditing ? 'Categoria actualizada' : 'Categoria creada')
      resetCategoryForm()
      await invalidateProductWorkspace(queryClient, empresaSeleccionada)
    } catch (error) {
      toast.error(sanitizeApiErrorMessage(error.message) || 'Error al guardar categoria')
    } finally {
      setSubmittingCategory(false)
    }
  }

  const handleEditCategory = (category) => {
    setCategoryEditing(category)
    setCategoryForm({
      name: category.name || '',
      description: category.description || '',
    })
  }

  const handleDeleteCategory = async (category) => {
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede eliminar categorias en esta empresa')
      return
    }
    if (!confirm('Seguro de eliminar esta categoria?')) return

    setSubmittingCategory(true)
    try {
      const result = await productosApi.deleteCategory(category.id)
      if (!result.success) throw new Error(result.error)

      if (categoryEditing?.id === category.id) resetCategoryForm()
      toast.success('Categoria eliminada')
      await invalidateProductWorkspace(queryClient, empresaSeleccionada)
    } catch (error) {
      toast.error(sanitizeApiErrorMessage(error.message) || 'Error al eliminar categoria')
    } finally {
      setSubmittingCategory(false)
    }
  }

  const resetUnitForm = () => {
    setUnitForm(EMPTY_UNIT_FORM)
    setUnitEditing(null)
  }

  const handleUnitFormChange = (event) => {
    const { name, value } = event.target
    setUnitForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSubmitUnit = async (event) => {
    event.preventDefault()
    if (!empresaSeleccionada) {
      toast.error('Selecciona una empresa primero')
      return
    }
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede gestionar unidades en esta empresa')
      return
    }
    if (!unitForm.name.trim()) {
      toast.error('Escribe el nombre de la unidad')
      return
    }

    setSubmittingUnit(true)
    try {
      const payload = {
        company_id: empresaSeleccionada,
        name: unitForm.name.trim(),
        description: unitForm.description.trim(),
      }
      const result = unitEditing
        ? await productosApi.updateUnit(unitEditing.id, payload)
        : await productosApi.createUnit(payload)

      if (!result.success) throw new Error(result.error)

      toast.success(unitEditing ? 'Unidad actualizada' : 'Unidad creada')
      resetUnitForm()
      await invalidateProductWorkspace(queryClient, empresaSeleccionada)
    } catch (error) {
      toast.error(sanitizeApiErrorMessage(error.message) || 'Error al guardar unidad')
    } finally {
      setSubmittingUnit(false)
    }
  }

  const handleEditUnit = (unit) => {
    setUnitEditing(unit)
    setUnitForm({
      name: unit.name || '',
      description: unit.description || '',
    })
  }

  const handleDeleteUnit = async (unit) => {
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede eliminar unidades en esta empresa')
      return
    }
    if (!confirm('Seguro de eliminar esta unidad?')) return

    setSubmittingUnit(true)
    try {
      const result = await productosApi.deleteUnit(unit.id)
      if (!result.success) throw new Error(result.error)

      if (unitEditing?.id === unit.id) resetUnitForm()
      toast.success('Unidad eliminada')
      await invalidateProductWorkspace(queryClient, empresaSeleccionada)
    } catch (error) {
      toast.error(sanitizeApiErrorMessage(error.message) || 'Error al eliminar unidad')
    } finally {
      setSubmittingUnit(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede gestionar productos en esta empresa')
      return
    }
    if (!formData.branch_id) {
      toast.error('Selecciona una sucursal para este producto')
      return
    }

    const priceError = getMoneyValidationMessage(formData.price, {
      label: 'El precio',
      required: true,
      allowEmpty: false,
    })
    if (priceError) {
      toast.error(priceError)
      return
    }

    const costError = getMoneyValidationMessage(formData.cost, {
      label: 'El costo',
      required: false,
      allowEmpty: true,
    })
    if (costError) {
      toast.error(costError)
      return
    }

    const priceValue = Number(formData.price || 0)
    const costValue = Number(formData.cost || 0)
    if (costValue > priceValue) {
      toast.error('No puedes registrar un producto con costo mayor que el precio')
      return
    }

    const stockActual = Number(formData.stock || 0)
    const stockMinimo = Number(formData.min_stock || 0)

    if (!Number.isFinite(stockActual) || !Number.isFinite(stockMinimo)) {
      toast.error('El stock debe ser un numero valido')
      return
    }

    if (stockActual < 0 || stockMinimo < 0) {
      toast.error('El stock no puede ser negativo')
      return
    }

    setSubmittingProduct(true)
    try {
      const body = {
        ...formData,
        company_id: empresaSeleccionada,
        branch_id: Number(formData.branch_id),
        tax_rate: formData.has_tax ? normalizeItbisRate(formData.tax_rate, defaultTaxRate) : defaultTaxRate,
      }
      const result = productoEditando
        ? await productosApi.update(productoEditando.id, body)
        : await productosApi.create(body)
      if (result.success) {
        toast.success(productoEditando ? 'Producto actualizado' : 'Producto creado')
        cerrarModal(true)
        await invalidateProductWorkspace(queryClient, empresaSeleccionada)
      } else throw new Error(result.error)
    } catch (error) {
      toast.error(sanitizeApiErrorMessage(error.message) || 'Error al guardar producto')
    } finally {
      setSubmittingProduct(false)
    }
  }

  const handleDelete = async (id) => {
    if (!canManageProducts) {
      toast.error('Tu rol actual no puede eliminar productos en esta empresa')
      return
    }
    if (!confirm('¿Seguro de eliminar este producto?')) return
    try {
      const result = await productosApi.delete(id)
      if (result.success) {
        toast.success('Producto eliminado')
        await invalidateProductWorkspace(queryClient, empresaSeleccionada)
      }
      else throw new Error(result.error)
    } catch (error) { toast.error(error.message) }
  }

  const handleImageUpload = async (e) => {
    const { file, error } = extractImageFileFromInput(e, {
      maxSizeMb: 5,
      tooLargeMessage: 'La imagen no debe superar 5MB',
    })

    if (error) {
      toast.error(error)
      return
    }

    if (!file) return

    setUploadingImage(true)
    try {
      const result = await productosApi.uploadImage(file)
      if (result.success) {
        setFormData(prev => ({ ...prev, image_url: result.data.url }))
        toast.success('Imagen subida')
      } else throw new Error(result.error)
    } catch (error) {
      toast.error(error.message || 'Error al subir imagen')
    } finally {
      setUploadingImage(false)
    }
  }

  const blockProductModal = uploadingImage || submittingProduct

  const getStockBadge = (producto) => {
    if (!producto.track_stock) return null
    const lowStockThreshold = Math.max(Number(producto.min_stock || 0), 0)
    if (producto.stock === 0) return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border-2 border-red-300">Agotado</span>
    if (lowStockThreshold > 0 && Number(producto.stock || 0) <= lowStockThreshold) {
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 border-2 border-yellow-300">Stock Bajo</span>
    }
    return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border-2 border-green-300">Disponible</span>
  }

  const productosSucursal = useMemo(
    () => productos.filter((producto) => String(producto.branch_id || '') === String(selectedBranchId || '')),
    [productos, selectedBranchId]
  )

  const stats = useMemo(() => {
    const total = productosSucursal.length
    const servicios = productosSucursal.filter((producto) => producto.type === 'servicio').length
    const productosFisicos = total - servicios
    const valorTotal = productosSucursal.reduce((sum, producto) => (
      producto.type === 'producto' ? sum + (Number(producto.price || 0) * Number(producto.stock || 0)) : sum
    ), 0)
    const stockBajo = productosSucursal.filter((producto) => (
      producto.type === 'producto' &&
      producto.track_stock &&
      Number(producto.min_stock || 0) > 0 &&
      Number(producto.stock || 0) <= Number(producto.min_stock || 0)
    )).length

    return {
      ...EMPTY_PRODUCT_STATS,
      total,
      productos: productosFisicos,
      servicios,
      valor_total: valorTotal,
      stock_bajo: stockBajo,
    }
  }, [productosSucursal])

  // Filtrar usando los nuevos nombres: name, code
  const productosFiltrados = useMemo(
    () =>
      productosSucursal.filter((producto) => {
        const normalizedSearch = searchTerm.trim().toLowerCase()
        const matchSearch =
          !normalizedSearch ||
          producto.name?.toLowerCase().includes(normalizedSearch) ||
          producto.code?.toLowerCase().includes(normalizedSearch)
        const matchTipo = filterTipo === 'all' || producto.type === filterTipo
        return matchSearch && matchTipo
      }),
    [filterTipo, productosSucursal, searchTerm]
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Productos y Servicios</h1>
            <p className="text-dark-light mt-2">Administra tu catálogo</p>
          </div>
          <button
            onClick={() => abrirModal()}
            disabled={!empresaSeleccionada || !canManageProducts || !selectedBranchId}
            className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <Plus className="h-5 w-5" /><span>Nuevo Producto</span>
          </button>
        </div>
      </div>

      <div className="bg-primary-50/80 rounded-xl shadow-sm border border-primary-500/15 p-4">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Contexto activo</p>
        <p className="mt-2 text-lg font-bold text-dark-DEFAULT">
          {empresaActiva?.trade_name || empresaActiva?.legal_name || 'Sin empresa'}
        </p>
        <p className="mt-1 text-sm text-dark-light">
          Todo el catálogo se carga para esta empresa. Si necesitas cambiar de contexto, usa el selector global del encabezado o del menú lateral.
        </p>
      </div>

      {empresaSeleccionada ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Sucursal de trabajo</p>
              <p className="mt-2 text-sm text-dark-light">
                Todo lo que ves y editas debajo pertenece a la sucursal seleccionada.
              </p>
            </div>
            <select
              value={selectedBranchId}
              onChange={(event) => setSelectedBranchId(event.target.value)}
              className="px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-dark-DEFAULT"
            >
              {sucursales.map((sucursal) => (
                <option key={sucursal.id} value={sucursal.id}>
                  {formatBranchName(sucursal)}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {empresaSeleccionada && !canManageProducts ? (
        <div className="rounded-xl border border-primary-500/20 bg-primary-50 px-4 py-3 text-sm text-dark-light">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 text-primary-700" />
            <div>
              <p className="font-bold text-dark-DEFAULT">Acceso de lectura</p>
              <p className="mt-1">
                En <span className="font-semibold">{empresaActiva?.legal_name || 'esta empresa'}</span> tu rol actual puede consultar el catálogo, pero solo owner o admin pueden crear, editar o eliminar productos.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {empresaSeleccionada ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Categorias de productos</p>
              <h2 className="mt-2 text-xl font-bold text-dark-DEFAULT">Catalogo propio</h2>
              <p className="mt-2 text-sm leading-6 text-dark-light">
                Las categorias predefinidas siguen disponibles, y Aqui puedes crear las categorias particulares de esta empresa.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {predefinedCategories.slice(0, 6).map((category) => (
                  <span key={category.id} className="rounded-full border border-secondary-300 bg-secondary-50 px-3 py-1 text-xs font-bold text-dark-light">
                    {category.name}
                  </span>
                ))}
                {predefinedCategories.length > 6 ? (
                  <span className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-bold text-dark-light">
                    +{predefinedCategories.length - 6}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-primary-500/15 bg-primary-50/60 p-4">
              <form onSubmit={handleSubmitCategory} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <input
                  type="text"
                  name="name"
                  value={categoryForm.name}
                  onChange={handleCategoryFormChange}
                  placeholder="Nombre de categoria"
                  disabled={!canManageProducts || submittingCategory}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100"
                />
                <input
                  type="text"
                  name="description"
                  value={categoryForm.description}
                  onChange={handleCategoryFormChange}
                  placeholder="Descripcion"
                  disabled={!canManageProducts || submittingCategory}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100"
                />
                <div className="flex gap-2">
                  {categoryEditing ? (
                    <button
                      type="button"
                      onClick={resetCategoryForm}
                      disabled={submittingCategory}
                      className="inline-flex h-12 w-12 items-center justify-center rounded-xl border-2 border-secondary-300 text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT disabled:cursor-not-allowed disabled:opacity-50"
                      title="Cancelar edicion"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    disabled={!canManageProducts || submittingCategory}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary-500 px-4 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingCategory ? <Loader2 className="h-5 w-5 animate-spin" /> : categoryEditing ? <Save className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                    <span>{categoryEditing ? 'Guardar' : 'Agregar'}</span>
                  </button>
                </div>
              </form>

              <div className="mt-4 space-y-2">
                {customCategories.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-primary-500/25 bg-white px-4 py-3 text-sm font-semibold text-dark-light">
                    Esta empresa todavia no tiene categorias propias.
                  </p>
                ) : (
                  customCategories.map((category) => (
                    <div key={category.id} className="flex flex-col gap-3 rounded-xl border border-primary-500/15 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-dark-DEFAULT">{category.name}</p>
                        {category.description ? <p className="text-sm text-dark-light">{category.description}</p> : null}
                      </div>
                      {canManageProducts ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditCategory(category)}
                            disabled={submittingCategory}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-light text-dark-DEFAULT transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
                            title="Editar categoria"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(category)}
                            disabled={submittingCategory}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-red-500 text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                            title="Eliminar categoria"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Unidades de medida</p>
              <h2 className="mt-2 text-xl font-bold text-dark-DEFAULT">Medidas del catalogo</h2>
              <p className="mt-2 text-sm leading-6 text-dark-light">
                Puedes mantener las unidades base y agregar las que use esta empresa para vender productos o servicios.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {predefinedUnits.slice(0, 6).map((unit) => (
                  <span key={unit.id} className="rounded-full border border-secondary-300 bg-secondary-50 px-3 py-1 text-xs font-bold text-dark-light">
                    {unit.name}
                  </span>
                ))}
                {predefinedUnits.length > 6 ? (
                  <span className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-bold text-dark-light">
                    +{predefinedUnits.length - 6}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-primary-500/15 bg-primary-50/60 p-4">
              <form onSubmit={handleSubmitUnit} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <input
                  type="text"
                  name="name"
                  value={unitForm.name}
                  onChange={handleUnitFormChange}
                  placeholder="Nombre de unidad"
                  disabled={!canManageProducts || submittingUnit}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100"
                />
                <input
                  type="text"
                  name="description"
                  value={unitForm.description}
                  onChange={handleUnitFormChange}
                  placeholder="Descripcion"
                  disabled={!canManageProducts || submittingUnit}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100"
                />
                <div className="flex gap-2">
                  {unitEditing ? (
                    <button
                      type="button"
                      onClick={resetUnitForm}
                      disabled={submittingUnit}
                      className="inline-flex h-12 w-12 items-center justify-center rounded-xl border-2 border-secondary-300 text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT disabled:cursor-not-allowed disabled:opacity-50"
                      title="Cancelar edicion"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    disabled={!canManageProducts || submittingUnit}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary-500 px-4 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingUnit ? <Loader2 className="h-5 w-5 animate-spin" /> : unitEditing ? <Save className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                    <span>{unitEditing ? 'Guardar' : 'Agregar'}</span>
                  </button>
                </div>
              </form>

              <div className="mt-4 space-y-2">
                {customUnits.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-primary-500/25 bg-white px-4 py-3 text-sm font-semibold text-dark-light">
                    Esta empresa todavia no tiene unidades propias.
                  </p>
                ) : (
                  customUnits.map((unit) => (
                    <div key={unit.id} className="flex flex-col gap-3 rounded-xl border border-primary-500/15 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-dark-DEFAULT">{unit.name}</p>
                        {unit.description ? <p className="text-sm text-dark-light">{unit.description}</p> : null}
                      </div>
                      {canManageProducts ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditUnit(unit)}
                            disabled={submittingUnit}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-light text-dark-DEFAULT transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
                            title="Editar unidad"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUnit(unit)}
                            disabled={submittingUnit}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-red-500 text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                            title="Eliminar unidad"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total || 0, color: 'bg-primary-500', icon: Package },
          { label: 'Servicios', value: stats.servicios || 0, color: 'bg-accent-light', icon: Tag },
          { label: 'Valor Inventario', value: formatCurrency(stats.valor_total || 0, currency), color: 'bg-dark-light', icon: DollarSign },
          { label: 'Stock Bajo', value: stats.stock_bajo || 0, color: 'bg-red-500', icon: TrendingUp },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
            <div className={`${s.color} p-3 rounded-xl`}><s.icon className="h-6 w-6 text-white" /></div>
            <div><p className="text-sm font-semibold text-dark-light">{s.label}</p><p className="text-xl font-bold text-dark-DEFAULT">{s.value}</p></div>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
            <input type="text" placeholder="Buscar por código o nombre..." value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent" />
          </div>
          <select value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)}
            className="px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-dark-DEFAULT">
            <option value="all">Todos</option>
            <option value="producto">Productos</option>
            <option value="servicio">Servicios</option>
          </select>
        </div>
      </div>

      {/* Grid de productos */}
      {!empresaSeleccionada ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Building2 className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-lg font-semibold text-dark-DEFAULT">Selecciona una empresa para ver o crear productos</p>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 text-primary-500 animate-spin" /></div>
      ) : !selectedBranchId ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Building2 className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-dark-light text-lg">Selecciona una sucursal para cargar su catálogo</p>
        </div>
      ) : productosFiltrados.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Package className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-dark-light text-lg">No hay productos disponibles en esta sucursal</p>
          <button
            onClick={() => abrirModal()}
            disabled={!empresaSeleccionada || !canManageProducts || !selectedBranchId}
            className="mt-4 text-primary-600 hover:text-primary-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Crear primer producto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {productosFiltrados.map((producto) => (
            <div key={producto.id} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all hover:scale-105">
              {/* image_url en lugar de imagen_url */}
              {producto.image_url && (
                <img src={producto.image_url} alt={producto.name} className="w-full h-40 object-cover rounded-lg mb-4" />
              )}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  {/* type en lugar de tipo */}
                  <div className={`w-12 h-12 ${producto.type === 'producto' ? 'bg-primary-500' : 'bg-accent-light'} rounded-xl flex items-center justify-center`}>
                    {producto.type === 'producto' ? <Package className="h-6 w-6 text-dark-DEFAULT" /> : <Tag className="h-6 w-6 text-dark-DEFAULT" />}
                  </div>
                  <div>
                    {/* code en lugar de codigo */}
                    <p className="text-xs font-semibold text-dark-light">{producto.code}</p>
                    {/* name en lugar de nombre */}
                    <h3 className="font-bold text-dark-DEFAULT">{producto.name}</h3>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-primary-50 to-white rounded-lg p-4 mb-4 border-2 border-primary-200">
                <p className="text-xs font-semibold text-dark-light mb-1">Precio</p>
                <div className="flex items-baseline space-x-2">
                  {/* price en lugar de precio */}
                  <p className="text-2xl font-bold text-dark-DEFAULT">{formatCurrency(producto.price, currency)}</p>
                  {/* has_tax en lugar de itbis */}
                  {producto.has_tax && <span className="text-xs font-semibold text-primary-600">+ITBIS</span>}
                </div>
              </div>

              {/* track_stock en lugar de controla_stock */}
              {producto.type === 'producto' && producto.track_stock && (
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold text-dark-light">Stock:</span>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-bold text-dark-DEFAULT">{producto.stock}</span>
                    {getStockBadge(producto)}
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-2 pt-4 border-t-2 border-primary-500/20">
                {canManageProducts ? (
                  <>
                    <button onClick={() => abrirModal(producto)} className="flex-1 p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1">
                      <Edit className="h-4 w-4" /><span className="text-sm">Editar</span>
                    </button>
                    <button onClick={() => handleDelete(producto.id)} className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <div className="flex-1 rounded-lg border border-secondary-300 bg-secondary-100 px-3 py-2 text-center text-sm font-semibold text-dark-light">
                    Solo lectura
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isFetching && !isLoading ? (
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-500/20 bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Actualizando catálogo...</span>
          </div>
        </div>
      ) : null}

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border-4 border-primary-500 my-8">
            <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-dark-DEFAULT">
                  {productoEditando ? 'Editar Producto' : 'Nuevo Producto'}
                </h2>
                <button onClick={() => cerrarModal()} disabled={blockProductModal} className="text-dark-DEFAULT hover:bg-dark-DEFAULT/10 p-2 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-50">
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <FieldLabel help={FIELD_HELP.productBranch} className="block text-sm font-semibold text-dark-light mb-2">Sucursal *</FieldLabel>
                <select
                  name="branch_id"
                  value={formData.branch_id}
                  onChange={onChange}
                  className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Selecciona una sucursal</option>
                  {sucursales.map((sucursal) => (
                    <option key={sucursal.id} value={sucursal.id}>
                      {formatBranchName(sucursal)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <FieldLabel help={FIELD_HELP.productType} className="block text-sm font-semibold text-dark-light mb-2">Tipo *</FieldLabel>
                  {/* type en lugar de tipo */}
                  <select name="type" value={formData.type} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="producto">Producto</option>
                    <option value="servicio">Servicio</option>
                  </select>
                </div>
                <div>
                  <FieldLabel help={FIELD_HELP.productCode} className="block text-sm font-semibold text-dark-light mb-2">Código *</FieldLabel>
                  {/* code en lugar de codigo */}
                  <input type="text" name="code" value={formData.code} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                    required disabled={!!productoEditando} />
                </div>
              </div>

              <div>
                <FieldLabel help={FIELD_HELP.productName} className="block text-sm font-semibold text-dark-light mb-2">Nombre *</FieldLabel>
                {/* name en lugar de nombre */}
                <input type="text" name="name" value={formData.name} onChange={onChange}
                  className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" required />
              </div>

              <div>
                <FieldLabel help={FIELD_HELP.productDescription} className="block text-sm font-semibold text-dark-light mb-2">Descripción</FieldLabel>
                {/* description en lugar de descripcion */}
                <textarea name="description" value={formData.description} onChange={onChange} rows={3}
                  className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <FieldLabel help={FIELD_HELP.productCategory} className="block text-sm font-semibold text-dark-light mb-2">Categoría</FieldLabel>
                  {/* category_id en lugar de categoria_id */}
                  <select name="category_id" value={formData.category_id} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Sin categoría</option>
                    {/* categories usan .name en lugar de .nombre */}
                    {categorias.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                  </select>
                </div>
                <div>
                  <FieldLabel help={FIELD_HELP.unitOfMeasure} className="block text-sm font-semibold text-dark-light mb-2">Unidad de Medida</FieldLabel>
                  {/* unit_of_measure en lugar de unidad_medida */}
                  <select name="unit_of_measure" value={formData.unit_of_measure} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    {unitOptions.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <FieldLabel help={FIELD_HELP.cost} className="block text-sm font-semibold text-dark-light mb-2">Costo ({currency})</FieldLabel>
                  {/* cost en lugar de costo */}
                  <input type="number" name="cost" value={formData.cost} onChange={onChange}
                    step="0.01" min="0" max={MAX_MONEY_VALUE}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <FieldLabel help={FIELD_HELP.price} className="block text-sm font-semibold text-dark-light mb-2">Precio ({currency}) *</FieldLabel>
                  {/* price en lugar de precio */}
                  <input type="number" name="price" value={formData.price} onChange={onChange}
                    step="0.01" min="0" max={MAX_MONEY_VALUE} required
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
              <p className="text-xs text-dark-light">
                Monto maximo permitido por producto: {formatCurrency(MAX_MONEY_VALUE, currency)}.
              </p>

              {/* ITBIS — has_tax en lugar de itbis, tax_rate en lugar de tasa_itbis */}
              <div className="flex items-center space-x-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" name="has_tax" checked={formData.has_tax} onChange={onChange}
                    className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                  <span className="text-sm font-semibold text-dark-light">
                    Aplica ITBIS
                    <span className="ml-1.5 inline-flex align-middle">
                      <FieldHelpIcon help={FIELD_HELP.appliesTax} />
                    </span>
                  </span>
                </label>
                {formData.has_tax && (
                  <div className="flex items-center space-x-2">
                    <FieldLabel help={FIELD_HELP.taxRate} className="text-sm font-semibold text-dark-light">Tasa:</FieldLabel>
                    <select
                      name="tax_rate"
                      value={normalizeItbisRate(formData.tax_rate, defaultTaxRate)}
                      onChange={onChange}
                      className="w-24 px-2 py-1 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 text-center"
                    >
                      {ITBIS_RATE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Stock — track_stock en lugar de controla_stock, min_stock en lugar de stock_minimo */}
              <div>
                <label className="flex items-center space-x-2 cursor-pointer mb-3">
                  <input type="checkbox" name="track_stock" checked={formData.track_stock} onChange={onChange}
                    className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                  <span className="text-sm font-semibold text-dark-light">
                    Controlar inventario
                    <span className="ml-1.5 inline-flex align-middle">
                      <FieldHelpIcon help={FIELD_HELP.trackStock} />
                    </span>
                  </span>
                </label>
                {formData.track_stock && (
                  <div className="grid grid-cols-2 gap-4 pl-7">
                    <div>
                      <FieldLabel help={FIELD_HELP.stock} className="block text-sm font-semibold text-dark-light mb-2">Stock Actual</FieldLabel>
                      <input type="number" name="stock" value={formData.stock} onChange={onChange} min="0" step="1"
                        className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                    <div>
                      <FieldLabel help={FIELD_HELP.minStock} className="block text-sm font-semibold text-dark-light mb-2">Stock Mínimo</FieldLabel>
                      <input type="number" name="min_stock" value={formData.min_stock} onChange={onChange} min="0" step="1"
                        className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                  </div>
                )}
              </div>

              {/* Imagen — image_url en lugar de imagen_url */}
              <div>
                <FieldLabel help={FIELD_HELP.image} className="block text-sm font-semibold text-dark-light mb-2">Imagen</FieldLabel>
                {formData.image_url && (
                  <img src={formData.image_url} alt="Preview" className="w-full h-40 object-cover rounded-lg mb-2" />
                )}
                <label className={`flex items-center justify-center w-full px-4 py-3 border-2 border-dashed border-primary-500 rounded-xl transition ${blockProductModal ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-primary-50'}`}>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" disabled={blockProductModal} />
                  {uploadingImage
                    ? <><Loader2 className="h-5 w-5 mr-2 animate-spin text-primary-500" /><span className="font-semibold text-primary-600">Subiendo...</span></>
                    : <><Upload className="h-5 w-5 mr-2 text-primary-500" /><span className="font-semibold text-primary-600">Subir Imagen</span></>
                  }
                </label>
              </div>

              <div className="flex space-x-4 pt-4">
                <button type="button" onClick={() => cerrarModal()} disabled={blockProductModal} className="flex-1 px-6 py-3 border-2 border-secondary-300 text-dark-DEFAULT font-bold rounded-xl hover:bg-secondary-100 transition disabled:cursor-not-allowed disabled:opacity-50">
                  Cancelar
                </button>
                <button type="submit" disabled={blockProductModal} className="flex-1 px-6 py-3 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold rounded-xl transition flex items-center justify-center space-x-2 disabled:cursor-not-allowed disabled:opacity-50">
                  <Save className="h-5 w-5" /><span>{submittingProduct ? 'Guardando...' : productoEditando ? 'Actualizar' : 'Crear'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
