import { useState } from 'react'
import { 
  FileText, 
  Download, 
  Calendar,
  TrendingUp,
  DollarSign,
  FileSpreadsheet,
  Filter,
  BarChart3,
  PieChart,
  Users
} from 'lucide-react'

export default function ReportesPage() {
  const [periodo, setPeriodo] = useState('mes')

  const reportes = [
    {
      id: 1,
      nombre: 'Reporte 606 - Compras',
      descripcion: 'Reporte de compras para la DGII',
      icono: FileSpreadsheet,
      color: 'bg-primary-500',
      formato: ['Excel', 'TXT'],
      periodo: 'mensual'
    },
    {
      id: 2,
      nombre: 'Reporte 607 - Ventas',
      descripcion: 'Reporte de ventas para la DGII',
      icono: FileText,
      color: 'bg-accent-light',
      formato: ['Excel', 'TXT'],
      periodo: 'mensual'
    },
    {
      id: 3,
      nombre: 'Reporte de Ventas',
      descripcion: 'Análisis detallado de ventas por período',
      icono: TrendingUp,
      color: 'bg-dark-light',
      formato: ['PDF', 'Excel'],
      periodo: 'flexible'
    },
    {
      id: 4,
      nombre: 'Reporte de ITBIS',
      descripcion: 'Resumen de impuestos cobrados y retenciones',
      icono: DollarSign,
      color: 'bg-green-500',
      formato: ['PDF', 'Excel'],
      periodo: 'flexible'
    },
    {
      id: 5,
      nombre: 'Reporte de Clientes',
      descripcion: 'Estadísticas y análisis de clientes',
      icono: Users,
      color: 'bg-purple-500',
      formato: ['PDF', 'Excel'],
      periodo: 'flexible'
    },
    {
      id: 6,
      nombre: 'Reporte de Inventario',
      descripcion: 'Estado actual del inventario y movimientos',
      icono: BarChart3,
      color: 'bg-blue-500',
      formato: ['PDF', 'Excel'],
      periodo: 'actual'
    },
  ]

  const estadisticas = [
    { label: 'Reportes Generados', value: '156', color: 'bg-primary-500', icon: FileText },
    { label: 'Este Mes', value: '24', color: 'bg-accent-light', icon: Calendar },
    { label: 'Ventas Totales', value: 'RD$ 2.4M', color: 'bg-dark-light', icon: DollarSign },
    { label: 'ITBIS Cobrado', value: 'RD$ 432K', color: 'bg-green-500', icon: TrendingUp },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Reportes</h1>
          <p className="text-dark-light mt-2">Genera reportes fiscales y de gestión</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {estadisticas.map((stat, idx) => (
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

      {/* Filtros de período */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-dark-DEFAULT flex items-center">
            <Calendar className="h-5 w-5 mr-2 text-primary-500" />
            Período de Reporte
          </h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button 
            onClick={() => setPeriodo('hoy')}
            className={`p-4 rounded-xl border-2 font-semibold transition ${
              periodo === 'hoy' 
                ? 'bg-primary-500 border-primary-600 text-dark-DEFAULT' 
                : 'border-secondary-300 text-dark-light hover:border-primary-500'
            }`}
          >
            Hoy
          </button>
          <button 
            onClick={() => setPeriodo('semana')}
            className={`p-4 rounded-xl border-2 font-semibold transition ${
              periodo === 'semana' 
                ? 'bg-primary-500 border-primary-600 text-dark-DEFAULT' 
                : 'border-secondary-300 text-dark-light hover:border-primary-500'
            }`}
          >
            Esta Semana
          </button>
          <button 
            onClick={() => setPeriodo('mes')}
            className={`p-4 rounded-xl border-2 font-semibold transition ${
              periodo === 'mes' 
                ? 'bg-primary-500 border-primary-600 text-dark-DEFAULT' 
                : 'border-secondary-300 text-dark-light hover:border-primary-500'
            }`}
          >
            Este Mes
          </button>
          <button 
            onClick={() => setPeriodo('personalizado')}
            className={`p-4 rounded-xl border-2 font-semibold transition ${
              periodo === 'personalizado' 
                ? 'bg-primary-500 border-primary-600 text-dark-DEFAULT' 
                : 'border-secondary-300 text-dark-light hover:border-primary-500'
            }`}
          >
            <Filter className="inline h-4 w-4 mr-1" />
            Personalizado
          </button>
        </div>

        {periodo === 'personalizado' && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-dark-light mb-2">Fecha Inicio</label>
              <input 
                type="date" 
                className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-dark-light mb-2">Fecha Fin</label>
              <input 
                type="date" 
                className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Grid de reportes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reportes.map((reporte) => (
          <div 
            key={reporte.id} 
            className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all hover:scale-105"
          >
            {/* Icono */}
            <div className={`${reporte.color} w-14 h-14 rounded-xl flex items-center justify-center mb-4`}>
              <reporte.icono className="h-7 w-7 text-white" />
            </div>

            {/* Título y descripción */}
            <h3 className="text-lg font-bold text-dark-DEFAULT mb-2">{reporte.nombre}</h3>
            <p className="text-sm text-dark-light mb-4">{reporte.descripcion}</p>

            {/* Período */}
            <div className="flex items-center space-x-2 mb-4">
              <Calendar className="h-4 w-4 text-primary-500" />
              <span className="text-xs font-semibold text-dark-light uppercase">
                {reporte.periodo}
              </span>
            </div>

            {/* Formatos disponibles */}
            <div className="flex items-center space-x-2 mb-4">
              <span className="text-xs font-semibold text-dark-light">Formatos:</span>
              {reporte.formato.map((formato, idx) => (
                <span 
                  key={idx}
                  className="px-2 py-1 bg-primary-100 text-dark-DEFAULT text-xs font-bold rounded border border-primary-500"
                >
                  {formato}
                </span>
              ))}
            </div>

            {/* Botón de descarga */}
            <button className="w-full bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-4 rounded-xl flex items-center justify-center space-x-2 transition transform hover:scale-105">
              <Download className="h-5 w-5" />
              <span>Generar Reporte</span>
            </button>
          </div>
        ))}
      </div>

      {/* Reportes recientes */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <h3 className="text-lg font-bold text-dark-DEFAULT mb-4">Reportes Generados Recientemente</h3>
        <div className="space-y-3">
          {[
            { nombre: 'Reporte 607 - Febrero 2025', fecha: '2025-02-24 10:30 AM', tamano: '245 KB' },
            { nombre: 'Ventas Semanales', fecha: '2025-02-23 03:15 PM', tamano: '1.2 MB' },
            { nombre: 'ITBIS - Enero 2025', fecha: '2025-02-01 09:00 AM', tamano: '892 KB' },
          ].map((archivo, idx) => (
            <div 
              key={idx} 
              className="flex items-center justify-between p-4 bg-gradient-to-r from-primary-50 to-white rounded-lg border-2 border-primary-200 hover:border-primary-500 transition"
            >
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-primary-500 rounded-lg">
                  <FileText className="h-5 w-5 text-dark-DEFAULT" />
                </div>
                <div>
                  <p className="font-semibold text-dark-DEFAULT">{archivo.nombre}</p>
                  <p className="text-sm text-dark-light">{archivo.fecha} • {archivo.tamano}</p>
                </div>
              </div>
              <button className="p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT rounded-lg transition">
                <Download className="h-5 w-5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}