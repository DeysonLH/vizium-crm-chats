# VIZIUM CRM de chats

Todos los chats de un negocio en un solo embudo, con una IA que responde en segundos usando la información del propio negocio.

[English version](README.md)

![Embudo de clientes con datos de ejemplo](docs/panel.webp)

**El problema:** los clientes escriben por WhatsApp, Instagram, Messenger o Telegram, nadie contesta a tiempo y la venta se pierde.
**La solución:** cada mensaje entra a un solo panel, la IA contesta, llena la ficha y mueve al cliente de etapa. Cuando no sabe algo, avisa a una persona.

> Proyecto en crecimiento de VIZIUM Software. El negocio y los clientes que aparecen son de ejemplo.

## Estado

- **Funciona hoy:** panel, flujo de n8n y respuestas de IA, probados con clientes simulados.
- **Preparado, sin probar con cuentas reales:** los nodos de Telegram, WhatsApp, Instagram y Messenger, que esperan las credenciales de cada cliente, y el paso a Supabase.

## Cómo está armado

| Parte | Dónde | Qué hace |
| --- | --- | --- |
| Panel web | Netlify, `public/` | HTML, CSS y JavaScript sin frameworks |
| API privada | Netlify Functions, `netlify/functions/` | Sesión, reglas del embudo y puerta para n8n |
| Automatización | n8n, `n8n/vizium-crm-chats.json` | Un solo flujo: recibe, consulta a la IA, responde y registra |
| Datos | Netlify Blobs en pruebas; Supabase con un cliente real | Documentos JSON con control de versiones |

```
Cliente ──> Telegram / WhatsApp / Instagram / Messenger
                         │
                        n8n ──> IA (Claude Haiku)
                         │
        API del CRM <────┘────> respuesta al cliente
             │
        Panel del asesor
```

## Reglas que cuidan al negocio

- La IA solo usa la información cargada en **Negocio**. Si falta el dato, pasa el chat a una persona.
- La IA avanza etapas, pero nunca marca una venta como cerrada: el pago lo confirma alguien.
- Hay un tope diario de respuestas de IA (40 por chat y 300 en total) para evitar gastos sorpresa.
- Un mensaje repetido por el canal no se responde dos veces.

## Probarlo en tu computadora

Necesitas Node 22 o superior.

```bash
npm install
cp .env.example .env     # completa el correo; el hash se crea con: npm run clave
SIMULAR_N8N=1 npm run dev
```

Abre http://localhost:8888. Con `SIMULAR_N8N=1` un simulador contesta en lugar de n8n. En Windows (PowerShell): `$env:SIMULAR_N8N=1; npm run dev`.

`npm test` revisa el acceso, los permisos, los duplicados, los topes de IA y los dos almacenes de datos.

## Entregarlo a un cliente

1. **Base de datos.** Crea un proyecto en Supabase, ejecuta `supabase/esquema.sql` y agrega `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` en Netlify.
2. **Netlify.** Crea el sitio desde este repositorio y agrega las variables de `.env.example`.
3. **n8n.** Importa `n8n/vizium-crm-chats.json`. Crea la tabla `vizium_config` con las columnas `clave` y `valor`, y dos filas: `crm_url` (la dirección del panel) y `crm_token` (igual a `CRM_TOKEN`).
4. **Canales.** Agrega las credenciales del cliente en los nodos de cada canal, actívalos y publica el flujo.
5. **Contenido.** Entra al panel, abre **Negocio** y pega la información desde una hoja de cálculo.
6. **Limpieza.** En **Conexiones**, borra los clientes de prueba.

## Seguridad

- No hay claves en el repositorio: viven en Netlify y en n8n.
- La contraseña se guarda como hash `scrypt` y la sesión es una cookie firmada `HttpOnly`. Al cambiar la contraseña se cierran las demás sesiones.
- n8n y la API se reconocen con un token compartido.
- Antes de usarlo con datos reales, revisa las obligaciones de la Ley 29733 de protección de datos personales.
