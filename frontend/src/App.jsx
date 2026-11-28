import { useEffect, useState } from 'react'

const API_URL = 'https://12q1tsktz1.execute-api.us-east-1.amazonaws.com'

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('fitlife_jwt') || '')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')

  const [aforo, setAforo] = useState(null)
  const [planes, setPlanes] = useState([])
  const [socios, setSocios] = useState([])
  const [archivosS3, setArchivosS3] = useState([])
  const [mensaje, setMensaje] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const [nuevoSocio, setNuevoSocio] = useState({
    rut: '',
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '+569',
  })

  const [s3Form, setS3Form] = useState({ nombre: 'aviso-fitlife.txt', contenido: 'Comunicado FitLife AWS S3' })

  const headersAuth = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  const cerrarSesion = () => {
    localStorage.removeItem('fitlife_jwt')
    setToken('')
    setSocios([])
    setPlanes([])
    setArchivosS3([])
  }

  const cargarDatos = async () => {
    if (!token) return
    try {
      const [resAforo, resPlanes, resSocios, resS3] = await Promise.all([
        fetch(`${API_URL}/api/aforo/`, { headers: headersAuth }),
        fetch(`${API_URL}/api/planes/`, { headers: headersAuth }),
        fetch(`${API_URL}/api/socios/`, { headers: headersAuth }),
        fetch(`${API_URL}/api/recursos-s3/`, { headers: headersAuth }),
      ])
      if (resAforo.status === 401) {
        cerrarSesion()
        return
      }
      if (resAforo.ok) setAforo(await resAforo.json())
      if (resPlanes.ok) {
        const d = await resPlanes.json()
        setPlanes(d.results || d)
      }
      if (resSocios.ok) {
        const d = await resSocios.json()
        setSocios(d.results || d)
      }
      if (resS3.ok) {
        const d = await resS3.json()
        setArchivosS3(d.archivos || [])
      }
    } catch {
      setErrorMsg('Error de conexión con API Gateway.')
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [token])

  const handleLogin = async (e) => {
    e.preventDefault()
    setAuthError('')
    try {
      const res = await fetch(`${API_URL}/api/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.detail || 'Credenciales inválidas.')
        return
      }
      localStorage.setItem('fitlife_jwt', data.access)
      setToken(data.access)
      setPassword('')
    } catch {
      setAuthError('No se pudo conectar con API Gateway.')
    }
  }

  const crearSocio = async (e) => {
    e.preventDefault()
    setMensaje('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_URL}/api/socios/`, {
        method: 'POST',
        headers: headersAuth,
        body: JSON.stringify(nuevoSocio),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(JSON.stringify(data))
        return
      }
      setMensaje(`Socio ${data.nombre_completo} guardado en PostgreSQL RDS (ID ${data.id}).`)
      setNuevoSocio({ rut: '', nombres: '', apellidos: '', email: '', telefono: '+569' })
      cargarDatos()
    } catch {
      setErrorMsg('Error al crear socio.')
    }
  }

  const actualizarTelefono = async (socio) => {
    const nuevoTel = prompt(`Nuevo teléfono para ${socio.nombre_completo}:`, socio.telefono)
    if (!nuevoTel) return
    const res = await fetch(`${API_URL}/api/socios/${socio.id}/`, {
      method: 'PATCH',
      headers: headersAuth,
      body: JSON.stringify({ telefono: nuevoTel }),
    })
    if (res.ok) {
      setMensaje(`Teléfono de ${socio.nombre_completo} actualizado en RDS.`)
      cargarDatos()
    }
  }

  const eliminarSocio = async (socio) => {
    if (!confirm(`¿Dar de baja lógica a ${socio.nombre_completo}?`)) return
    const res = await fetch(`${API_URL}/api/socios/${socio.id}/`, {
      method: 'DELETE',
      headers: headersAuth,
    })
    if (res.ok) {
      setMensaje(`Socio ${socio.nombre_completo} desactivado (borrado lógico en RDS).`)
      cargarDatos()
    }
  }

  const subirArchivoS3 = async (e) => {
    e.preventDefault()
    setMensaje('')
    const res = await fetch(`${API_URL}/api/recursos-s3/`, {
      method: 'POST',
      headers: headersAuth,
      body: JSON.stringify(s3Form),
    })
    const data = await res.json()
    if (res.ok) {
      setMensaje(data.mensaje)
      cargarDatos()
    }
  }

  const abrirPrefirmada = async (key) => {
    const res = await fetch(`${API_URL}/api/recursos-s3/?key=${encodeURIComponent(key)}`, {
      headers: headersAuth,
    })
    const data = await res.json()
    if (res.ok && data.presigned_url) {
      window.open(data.presigned_url, '_blank', 'noopener,noreferrer')
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <span className="h-10 w-10 rounded-xl bg-lime-400 text-slate-950 font-black flex items-center justify-center text-xl">F</span>
            <div>
              <h1 className="text-xl font-bold text-white">FitLife Cloud</h1>
              <p className="text-xs text-slate-400">Acceso API REST + JWT vía API Gateway</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1">Usuario</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-lime-400"
                placeholder="admin"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-lime-400"
              />
            </div>
            {authError && <p className="text-sm text-rose-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold transition"
            >
              Iniciar sesión con JWT
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-lime-400 text-slate-950 font-black flex items-center justify-center text-xl">F</span>
            <div>
              <h1 className="text-xl font-bold">FitLife · Panel API REST AWS</h1>
              <p className="text-xs text-slate-400">Conectado a API Gateway → EC2 Backend → RDS PostgreSQL & S3</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs px-3 py-1 rounded-full bg-lime-400/10 text-lime-300 border border-lime-400/30">
              JWT Activo
            </span>
            <button
              onClick={cerrarSesion}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium"
            >
              Cerrar sesión
            </button>
          </div>
        </header>

        {mensaje && <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm">{mensaje}</div>}
        {errorMsg && <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm">{errorMsg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Aforo Actual (RDS)</p>
            <p className="text-3xl font-bold text-lime-400 mt-2">
              {aforo ? `${aforo.personas_dentro} / ${aforo.capacidad_maxima}` : '...'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {aforo ? `${aforo.porcentaje_ocupacion}% ocupación` : 'Cargando'}
            </p>
          </div>

          <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-3">Planes Vigentes (PostgreSQL RDS)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {planes.map((p) => (
                <div key={p.id} className="bg-slate-800/70 rounded-xl p-3 border border-slate-700/60">
                  <p className="font-semibold text-sm text-white truncate">{p.nombre}</p>
                  <p className="text-lime-400 font-bold text-sm mt-1">${Number(p.precio).toLocaleString('es-CL')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h2 className="text-lg font-semibold mb-4">Registrar Nuevo Socio (POST)</h2>
            <form onSubmit={crearSocio} className="space-y-3">
              <input
                required
                placeholder="RUT (ej. 21.345.678-9)"
                value={nuevoSocio.rut}
                onChange={(e) => setNuevoSocio({ ...nuevoSocio, rut: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                required
                placeholder="Nombres"
                value={nuevoSocio.nombres}
                onChange={(e) => setNuevoSocio({ ...nuevoSocio, nombres: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                required
                placeholder="Apellidos"
                value={nuevoSocio.apellidos}
                onChange={(e) => setNuevoSocio({ ...nuevoSocio, apellidos: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Correo electrónico"
                value={nuevoSocio.email}
                onChange={(e) => setNuevoSocio({ ...nuevoSocio, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <input
                required
                placeholder="Teléfono (+569...)"
                value={nuevoSocio.telefono}
                onChange={(e) => setNuevoSocio({ ...nuevoSocio, telefono: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-sm transition"
              >
                Guardar en PostgreSQL RDS
              </button>
            </form>
          </section>

          <section className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-lg font-semibold mb-4">Socios Registrados ({socios.length})</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-2">Nombre</th>
                  <th className="pb-2">RUT</th>
                  <th className="pb-2">Teléfono</th>
                  <th className="pb-2 text-right">Acciones CRUD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {socios.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 font-medium">{s.nombre_completo}</td>
                    <td className="py-2.5 text-slate-400">{s.rut}</td>
                    <td className="py-2.5 text-slate-400">{s.telefono}</td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        onClick={() => actualizarTelefono(s)}
                        className="px-2.5 py-1 rounded bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 text-xs"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => eliminarSocio(s)}
                        className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs"
                      >
                        Baja
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-lg font-semibold mb-3">Recursos en Amazon S3 (Cifrado SSE-S3 + URL Prefirmada)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form onSubmit={subirArchivoS3} className="space-y-3">
              <input
                required
                value={s3Form.nombre}
                onChange={(e) => setS3Form({ ...s3Form, nombre: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                placeholder="nombre-archivo.txt"
              />
              <input
                required
                value={s3Form.contenido}
                onChange={(e) => setS3Form({ ...s3Form, contenido: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                placeholder="Contenido del recurso"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm"
              >
                Subir a S3 (SSE-S3)
              </button>
            </form>
            <div className="space-y-2">
              <p className="text-xs text-slate-400">Archivos privados en el bucket (clic para abrir con URL prefirmada):</p>
              {archivosS3.map((f) => (
                <div key={f.key} className="flex items-center justify-between bg-slate-800/70 px-3 py-2 rounded-lg">
                  <span className="text-sm">{f.key}</span>
                  <button
                    onClick={() => abrirPrefirmada(f.key)}
                    className="text-xs px-3 py-1 rounded bg-lime-400/20 text-lime-300 hover:bg-lime-400/30"
                  >
                    Abrir URL Prefirmada
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}