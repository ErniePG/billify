import { 
  TrendingUp, 
  Users, 
  FileText, 
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Clock
} from 'lucide-react'

export default function DashboardPage() {
  const stats = [
    {
      name: 'Facturas del Mes',
      value: '152',
      change: '+12.5%',
      changeType: 'increase',
      icon: FileText,
      bgColor: 'bg-primary-500',
      iconColor: 'text-dark-DEFAULT',
    },
    {
      name: 'Ingresos Totales',
      value: 'RD$ 2,458,450',
      change: '+8.2%',
      changeType: 'increase',
      icon: DollarSign,
      bgColor: 'bg-accent-light',
      iconColor: 'text-dark-DEFAULT',
    },
    {
      name: 'Clientes Activos',
      value: '87',
      change: '+3',
      changeType: 'increase',
      icon: Users,
      bgColor: 'bg-dark-light',
      iconColor: 'text-white',
    },
    {
      name: 'Tasa de Crecimiento',
      value: '24.8%',
      change: '-2.1%',
      changeType: 'decrease',
      icon: TrendingUp,
      bgColor: 'bg-primary-600',
      iconColor: 'text-dark-DEFAULT',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header con barra amarilla decorativa */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Dashboard</h1>
          <p className="text-dark-light mt-2">
            Bienvenido a tu panel de control de facturación
          </p>
        </div>
      </div>

      {/* Stats Grid con colores Sunflower */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <div 
            key={stat.name} 
            className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all hover:scale-105"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-dark-light">{stat.name}</p>
                <p className="text-2xl font-bold text-dark-DEFAULT mt-2">{stat.value}</p>
                <div className="flex items-center mt-2">
                  {stat.changeType === 'increase' ? (
                    <ArrowUpRight className="h-4 w-4 text-green-600" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-red-600" />
                  )}
                  <span
                    className={`text-sm font-medium ml-1 ${
                      stat.changeType === 'increase'
                        ? 'text-green-600'
                        : 'text-red-600'
                    }`}
                  >
                    {stat.change}
                  </span>
                </div>
              </div>
              <div className={`${stat.bgColor} p-4 rounded-xl shadow-lg`}>
                <stat.icon className={`h-7 w-7 ${stat.iconColor}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity con diseño mejorado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Facturas Recientes */}
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-dark-DEFAULT">
              Facturas Recientes
            </h3>
            <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between p-4 bg-gradient-to-r from-primary-50 to-white rounded-lg border border-primary-200 hover:border-primary-500 transition-all"
              >
                <div>
                  <p className="font-bold text-dark-DEFAULT">Factura #{1000 + i}</p>
                  <p className="text-sm text-dark-light">Cliente {i}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-dark-DEFAULT">RD$ {(15000 * i).toLocaleString()}</p>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-300">
                    Pagada
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actividad del Sistema */}
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-dark-DEFAULT">
              Actividad del Sistema
            </h3>
            <Clock className="h-5 w-5 text-primary-500" />
          </div>
          <div className="space-y-4">
            {[
              { text: 'Nueva factura emitida', time: 1, color: 'bg-primary-500' },
              { text: 'Cliente registrado', time: 2, color: 'bg-accent-light' },
              { text: 'Pago recibido', time: 3, color: 'bg-dark-light' }
            ].map((activity, i) => (
              <div key={i} className="flex items-start space-x-3 p-3 rounded-lg hover:bg-primary-50 transition-colors">
                <div className={`w-3 h-3 ${activity.color} rounded-full mt-1.5 shadow-lg`}></div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-dark-DEFAULT">{activity.text}</p>
                  <p className="text-xs text-dark-light mt-1">Hace {activity.time} hora(s)</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}