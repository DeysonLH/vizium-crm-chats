# VIZIUM CRM de chats

Todos los chats de un negocio en un solo embudo, con una IA que responde en segundos usando la información del propio negocio.

[English version](README.md)

![Embudo de clientes con datos de ejemplo](docs/panel.webp)

**El problema:** los clientes escriben por WhatsApp, Instagram, Messenger o Telegram, nadie contesta a tiempo y la venta se pierde.
**La solución:** cada mensaje entra a un solo panel, la IA contesta, llena la ficha y mueve al cliente de etapa. Cuando no sabe algo, avisa a una persona.

> Proyecto en crecimiento de VIZIUM Software. El negocio y los clientes que aparecen son de ejemplo.

## Estado

- **Funciona hoy:** panel, flujo de n8n y respuestas de IA, probados con clientes simulados.
- **Pagos con Yape:** probado con avisos y capturas de ejemplo.
- **Preparado, sin probar con cuentas reales:** los nodos de Telegram, WhatsApp, Instagram y Messenger, que esperan las credenciales de cada cliente, y el paso a Supabase.

## Cómo está armado

| Parte | Dónde | Qué hace |
| --- | --- | --- |
| Panel web | Netlify, `public/` | HTML, CSS y JavaScript sin frameworks |
| API privada | Netlify Functions, `netlify/functions/` | Sesión, reglas del embudo y puerta para n8n |
| Automatización | n8n, `n8n/vizium-crm-chats.json` | Un flujo: recibe, consulta a la IA, responde y registra |
| Pagos (opcional) | n8n, `n8n/vizium-pagos-yape.json` | Revisa si el Yape llegó de verdad. Se enciende en el panel: [guía](docs/PAGOS.md) |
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
- La IA avanza etapas, pero nunca marca una venta como cerrada. Solo la cierra una persona o el módulo de pagos, cuando el dinero ya llegó.
- Hay un tope diario de respuestas de IA (40 por chat y 300 en total) para evitar gastos sorpresa.
- Un mensaje repetido por el canal no se responde dos veces.

## Probarlo en tu computadora

Necesitas Node 22 o superior.

```bash
npm install
cp .env.example .env     # completa el correo, la contraseña y el texto secreto
SIMULAR_N8N=1 npm run dev
```

Abre http://localhost:8888. Con `SIMULAR_N8N=1` un simulador contesta en lugar de n8n. En Windows (PowerShell): `$env:SIMULAR_N8N=1; npm run dev`.

`npm test` revisa el acceso, los permisos, los duplicados, los topes de IA y los dos almacenes de datos.

## Entregarlo a un cliente

El cliente solo pone sus datos. Todo lo demás ya está armado.

1. **Panel.** Pulsa el botón y llena los 4 datos que pide: correo, contraseña, un texto secreto inventado y la dirección de n8n.

   [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/DeysonLH/vizium-crm-chats)

2. **n8n.** Importa los tres archivos de `n8n/`. Abre **VIZIUM | Instalador**, ejecútalo y escribe la dirección del panel y el mismo texto secreto. Crea las tablas y avisa si quedó conectado.
3. **Credenciales.** Pon la de Anthropic en **Claude Haiku** y en **IA lee la captura**, y la de cada canal que use el cliente (activa sus nodos). En el panel, **Conexiones**, el botón **Conectar** de cada canal muestra los pasos. En **Módulo de pagos** elige **VIZIUM | Pagos Yape**. Publica los dos flujos.
4. **Contenido.** En **Negocio**, pega la información desde una hoja de cálculo. En **Conexiones**, enciende los pagos si los contrató y borra los clientes de prueba.

Con un cliente real, usa Supabase: ejecuta `supabase/esquema.sql` y agrega `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` en Netlify.

## Seguridad

- No hay claves en el repositorio: viven en Netlify y en n8n.
- La contraseña se guarda como hash `scrypt` y la sesión es una cookie firmada `HttpOnly`. Al cambiar la contraseña se cierran las demás sesiones.
- n8n y la API se reconocen con un token compartido. El celular usa otra llave, que se cambia desde el panel.
- Antes de usarlo con datos reales, revisa las obligaciones de la Ley 29733 de protección de datos personales.
