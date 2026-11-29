# FitLife — Backend y arquitectura en AWS

Proyecto desarrollado para **Programación Backend, Evaluación 4**. FitLife es una plataforma para administrar socios, membresías, pagos, clases y control de acceso de un centro deportivo. Incluye una aplicación Django, una API REST y un panel React integrado con servicios de AWS.

**Estudiante:** Constanza Gajardo  
**Docente:** Marcelo Alvarado Aravena

## Funcionalidades

- Gestión de socios, planes, membresías y pagos, con permisos según el rol.
- Control de acceso y aforo del gimnasio.
- Gestión de clases, reservas y lista de espera.
- API REST con autenticación JWT y permisos para el personal.
- Consulta y carga de recursos en Amazon S3 desde el panel de la API.

## Arquitectura en AWS

```text
Navegador
    │
    ├── HTTPS ──> EC2 frontend (Nginx y panel React)
    │                   │
    │                   └── API Gateway (HTTP API) ──> EC2 backend
    │                                                   │
    └── Sitio web / proxy ──────────────────────────────┤
                                                        ├── Django + Gunicorn/Nginx
                                                        ├── RDS PostgreSQL
                                                        └── S3 (rol IAM)

CloudWatch ──> SNS                    EventBridge ──> Lambda ──> snapshot de RDS
```

- **EC2 frontend:** aloja el panel React y utiliza Nginx como servidor web y proxy.
- **EC2 backend:** ejecuta Django y Django REST Framework mediante Gunicorn y Nginx.
- **API Gateway:** HTTP API que enruta las solicitudes del panel hacia el backend. Se configuró una tasa de prueba de 2 solicitudes por segundo y una ráfaga de 5; estos valores son límites de mejor esfuerzo.
- **RDS PostgreSQL:** base de datos administrada, separada del servidor de aplicación.
- **Amazon S3:** almacena recursos y archivos estáticos. El acceso de la aplicación utiliza un rol IAM y cifrado SSE-S3; se configuró el bloqueo del acceso público al bucket.
- **CloudWatch y SNS:** monitoreo de CPU y configuración de notificaciones.
- **EventBridge y Lambda:** regla programada cada 7 horas para solicitar snapshots de RDS.

El backend dispone de una dirección pública. API Gateway aporta un punto de entrada y control de tasa, pero no garantiza por sí solo que se impida el acceso directo al backend. Las direcciones y la disponibilidad del entorno de laboratorio pueden cambiar.

## API REST

Las rutas principales se encuentran bajo `/api/`:

| Ruta | Descripción |
| --- | --- |
| `/api/token/` | Obtención de tokens JWT. |
| `/api/token/refresh/` | Renovación del token de acceso. |
| `/api/socios/` | Gestión de socios. |
| `/api/planes/` | Consulta y gestión de planes según permisos. |
| `/api/membresias/` | Gestión de membresías. |
| `/api/pagos/` | Consulta de pagos. |
| `/api/clases/` | Consulta de clases. |
| `/api/reservas/` | Consulta de reservas. |
| `/api/accesos/` | Consulta de registros de acceso. |
| `/api/aforo/` | Consulta de aforo. |
| `/api/recursos-s3/` | Listado, carga y generación de enlaces temporales para recursos S3. |

Las operaciones disponibles dependen del recurso y de los permisos del usuario; no todos los recursos permiten crear, modificar o eliminar registros. Las solicitudes protegidas usan `Authorization: Bearer <token>`.

## Seguridad y análisis

- Las contraseñas se almacenan mediante el mecanismo de hash de Django. En la evidencia revisada se observó el formato `pbkdf2_sha256`.
- Se añadió `ExpectedBucketOwner` a las operaciones S3 correspondientes para comprobar el propietario esperado del bucket.
- Se probó la limitación de solicitudes de API Gateway y se observaron respuestas HTTP 429.
- **Análisis estático:** Sonar aprobó el Quality Gate del commit `9bb16c0`, con cero incidencias en código nuevo. Esto no significa que el código histórico esté libre de incidencias ni acredita cobertura de pruebas.
- **Análisis dinámico:** se realizó una exploración manual con análisis pasivo de ZAP y se generó un informe. Entre los hallazgos están cabeceras de seguridad y la versión visible de Nginx. La alerta de versión tiene confianza baja y debe contrastarse con las correcciones del paquete Ubuntu; no se acredita un escaneo activo completo.

Queda pendiente verificar y documentar, entre otros aspectos, el cifrado y las reglas vigentes de RDS, la ejecución automática de los respaldos, una prueba de restauración y el resultado de una notificación real de alarma.

## Requisitos para desarrollo local

- Python 3.12 recomendado para coincidir con la configuración de análisis del proyecto.
- PostgreSQL en ejecución y una base de datos creada para FitLife.
- Git y, para el panel React, Node.js y npm.
- Para usar S3: configuración de AWS válida y permisos apropiados. No se necesitan credenciales para instalar las dependencias.

### 1. Clonar y crear el entorno virtual

```powershell
git clone https://github.com/Constanza01gs/Evaluacion-4-Backend.git
cd Evaluacion-4-Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

En Linux o macOS, activa el entorno con `source venv/bin/activate`.

### 2. Configurar la aplicación

Copia `.env.example` a `.env` y edita los valores de conexión de PostgreSQL, `SECRET_KEY`, `DEBUG` y `ALLOWED_HOSTS` para tu entorno:

```powershell
Copy-Item .env.example .env
```

Para S3, la configuración admite las variables `AWS_S3_BUCKET_NAME` y `AWS_S3_REGION_NAME`. Utiliza credenciales locales seguras o un rol IAM apropiado. No agregues `.env`, contraseñas, tokens ni credenciales al repositorio.

### 3. Migrar y ejecutar

Una vez creada la base de datos configurada en `.env`:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Abre `http://127.0.0.1:8000/`. Opcionalmente, `python manage.py cargar_datos_demo` carga datos de demostración cuando las tablas están vacías; no crea usuarios.

### 4. Panel React

```powershell
cd frontend
npm install
npm run dev
```

Para generar la compilación de producción usa `npm run build`. El código actual del panel contiene la dirección de API Gateway configurada en `frontend/src/App.jsx`; para apuntar a otra API debe revisarse esa configuración.

## Comprobaciones

Desde la raíz del proyecto:

```powershell
python manage.py check
python manage.py test gestion
```

Estas órdenes verifican la configuración de Django y ejecutan las pruebas disponibles; requieren un entorno y una base de datos de prueba correctamente configurados. Los resultados deben volver a comprobarse después de cada cambio.

## Estructura principal

```text
fitlife_project/       Configuración y rutas principales de Django
gestion/               Modelos, vistas, API, servicios y migraciones
frontend/              Panel React con Vite
static/                Recursos estáticos
templates/             Plantillas Django
requirements.txt       Dependencias Python
.env.example           Ejemplo de configuración local
.sonarcloud.properties Configuración del análisis Sonar
prompts_ia.md          Registro de apoyo con IA
```

## Referencias

- [Django REST Framework](https://www.django-rest-framework.org/)
- [Documentación de Amazon API Gateway](https://docs.aws.amazon.com/apigateway/)
- [Documentación de Amazon S3](https://docs.aws.amazon.com/s3/)
- [OWASP ZAP: análisis pasivo](https://www.zaproxy.org/docs/desktop/start/features/pscan/)
