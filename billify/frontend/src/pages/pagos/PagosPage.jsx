import { useState } from 'react'
import { 
  Plus, 
  Search, 
  CreditCard, 
  DollarSign, 
  TrendingUp,
  Calendar,
  Filter,
  Download,
  CheckCircle,
  Clock,
  Banknote
} from 'lucide-react'

export default function PagosPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterMetodo, setFilterMetodo] = useState('all')

  // Datos de ejemplo
  const pagos = [
    { 
      id: 1, 
      factura: 'B0100000001',
      cliente: 'Empresa ABC',
      fecha: '2025-02-24',
      monto: 125000,
      metodo: 'Transferencia',
      referencia: 'TRF-20250224-001',
      estado: 'completado'
    },
    { 
      id: 2, 
      factura: 'B0100000003',
      cliente: 'Distribuidora 123',
      fecha: '2025-02-23',
      monto: 256000,
      metodo: 'Tarjeta',
      referencia: 'CARD-****1234',
      estado: 'completado'
    },
    { 
      id: 3, 
      factura: 'B0100000005',
      cliente: 'Inversiones RD',
      fecha: '2025-02-22',
      monto: 89000,
      metodo: 'Efectivo',
      referencia: 'EFE-20250222-003',
      estado: 'completado'
    },
    { 
      id: 4, 
      factura: 'B0100000002',
      cliente: 'Comercial XYZ',
      fecha: '2025-02-21',
      monto: 45000,
      metodo: 'Cheque',
      referencia: 'CHQ-789456',
      estado: 'pendiente'
    },
  ]

  const stats = [
    { label: 'Total Recaudado', value: 'RD$ 515,000', color: 'bg-primary-500', icon: DollarSign },
    { label: 'Pagos Hoy', value: '12', color: 'bg-accent-light', icon: TrendingUp },
    { label: 'Pendientes', value: 'RD$ 89,500', color: 'bg-yellow-500', icon: Clock },
    { label: 'Completados', value: '156', color: 'bg-green-500', icon: CheckCircle },
  ]

  const metodosPago = [
    { nombre: 'Efectivo', total: 'RD$ 125,000', porcentaje: '24%', color: 'bg-green-500' },
    { nombre: 'Transferencia', total: 'RD$ 280,000', porcentaje: '54%', color: 'bg-primary-500' },
    { nombre: 'Tarjeta', total: 'RD$ 95,000', porcentaje: '18%', color: 'bg-accent-light' },
    { nombre: 'Cheque', total: 'RD$ 15,000', porcentaje: '4%', color: 'bg-dark-light' },
  ]

  const getMetodoIcon = (metodo) => {
    switch(metodo) {
      case 'Efectivo': return <Banknote className="h-5 w-5" />
      case 'Tarjeta': return <CreditCard className="h-5 w-5" />
      case 'Transferencia': return <TrendingUp className="h-5 w-5" />
      case 'Cheque': return <Calendar className="h-5 w-5" />
      default: return <DollarSign className="h-5 w-5" />
    }
  }

  const getEstadoBadge = (estado) => {
    if (estado === 'completado') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border-2 border-green-300">
          <CheckCircle className="h-3 w-3 mr-1" />
          Completado
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 border-2 border-yellow-300">
        <Clock className="h-3 w-3 mr-1" />
        Pendiente
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Pagos</h1>
            <p className="text-dark-light mt-2">Gestiona los pagos recibidos</p>
          </div>
          <button className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg">
            <Plus className="h-5 w-5" />
            <span>Registrar Pago</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
            <div className={`${stat.color} p-3 rounded-xl`}>
              <stat.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-dark-light">{stat.label}</p>
              <p className="text-xl font-bold text-dark-DEFAULT">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Métodos de pago - Gráfico */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <h3 className="text-lg font-bold text-dark-DEFAULT mb-4">Distribución por Método de Pago</h3>
        <div className="space-y-4">
          {metodosPago.map((metodo, idx) => (
            <div key={idx} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className={`${metodo.color} p-2 rounded-lg text-white`}>
                    {getMetodoIcon(metodo.nombre)}
                  </div>
                  <span className="font-semibold text-dark-DEFAULT">{metodo.nombre}</span>
                </div>
                <div className="text-right">
                  <p className="font-bold text-dark-DEFAULT">{metodo.total}</p>
                  <p className="text-sm text-dark-light">{metodo.porcentaje}</p>
                </div>
              </div>
              <div className="w-full bg-secondary-200 rounded-full h-3 overflow-hidden">
                <div 
                  className={`${metodo.color} h-full rounded-full transition-all`}
                  style={{ width: metodo.porcentaje }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filtros y búsqueda */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
            <input
              type="text"
              placeholder="Buscar por factura, cliente o referencia..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          <select
            value={filterMetodo}
            onChange={(e) => setFilterMetodo(e.target.value)}
            className="px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent font-semibold text-dark-DEFAULT"
          >
            <option value="all">Todos los métodos</option>
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="cheque">Cheque</option>
          </select>

          <button className="bg-dark-light hover:bg-dark-DEFAULT text-white font-semibold py-3 px-6 rounded-xl flex items-center space-x-2 transition">
            <Filter className="h-5 w-5" />
            <span>Filtros</span>
          </button>
        </div>
      </div>

      {/* Tabla de pagos */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y-2 divide-primary-500/20">
            <thead className="bg-gradient-to-r from-primary-500 to-accent-light">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Factura
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Fecha
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Monto
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Método
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Referencia
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-dark-DEFAULT uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-secondary-200">
              {pagos.map((pago) => (
                <tr key={pago.id} className="hover:bg-primary-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-bold text-dark-DEFAULT">{pago.factura}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-semibold text-dark-DEFAULT">{pago.cliente}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-dark-light">{pago.fecha}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-bold text-dark-DEFAULT">
                      RD$ {pago.monto.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <div className="p-1 bg-primary-500 rounded text-dark-DEFAULT">
                        {getMetodoIcon(pago.metodo)}
                      </div>
                      <span className="text-sm font-semibold text-dark-DEFAULT">{pago.metodo}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-xs font-mono text-dark-light">{pago.referencia}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getEstadoBadge(pago.estado)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button className="p-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT rounded-lg transition">
                      <Download className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="bg-primary-50 px-6 py-4 flex items-center justify-between border-t-2 border-primary-500/20">
          <div className="text-sm text-dark-light">
            Mostrando <span className="font-bold text-dark-DEFAULT">1-4</span> de{' '}
            <span className="font-bold text-dark-DEFAULT">156</span> pagos
          </div>
          <div className="flex space-x-2">
            <button className="px-4 py-2 bg-white border-2 border-primary-500 text-dark-DEFAULT font-semibold rounded-lg hover:bg-primary-500 transition">
              Anterior
            </button>
            <button className="px-4 py-2 bg-primary-500 text-dark-DEFAULT font-bold rounded-lg">
              1
            </button>
            <button className="px-4 py-2 bg-white border-2 border-primary-500 text-dark-DEFAULT font-semibold rounded-lg hover:bg-primary-500 transition">
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}