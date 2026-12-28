# Pagos con Yape

El cliente manda la captura de su pago y el CRM la compara con el aviso de Yape que llega al celular del dueño. **La captura sola nunca confirma un pago**: tiene que haber llegado el dinero.

| Resultado | Cuándo | Qué pasa |
| --- | --- | --- |
| Confirmado | Coinciden monto y código, y ese dinero no se usó antes | El cliente recibe su confirmación y pasa a **Cerrado** |
| No llegó | No hay aviso de ese dinero tras esperar 40 segundos | Pasa a una persona. Si el dinero llega después, se confirma solo |
| Repetido | Ese comprobante ya confirmó otro pago | Pasa a una persona |
| Dudoso | Hay un pago del mismo monto, pero el código falta o es otro | Pasa a una persona |
| Monto distinto | El dinero llegó, pero el pedido es por otro monto | Pasa a una persona |

## Encenderlo

En el panel, abre **Conexiones** y enciende **Pagos con Yape**. **Conectar mi celular** muestra los pasos para Android o iPhone y copia los textos. Con **Pruébalo ahora** lo ves funcionar sin celular ni dinero.

## Venderlo solo, sin el CRM

Instala solo `n8n/vizium-pagos-yape.json` y las tablas del instalador. En `vizium_config` agrega la fila `pagos_token` con un texto largo distinto por cliente. El celular apunta directo al nodo **Aviso del celular** y manda ese texto en el campo `token`, en vez de `llave`. El cliente final usa la página del nodo **Página para subir el comprobante** o el bot de Telegram.

Si agregas la fila `pagos_dueno_chat` con el chat de Telegram del dueño, le llegan los avisos y decide los casos dudosos con un botón.

## Límites

- No es una integración oficial de Yape. Si cambia el texto de la notificación, se ajusta el nodo **Leer aviso de Yape**.
- Un pago desde Plin u otro banco puede llegar sin código: lo revisa una persona.
- El celular que recibe los Yapes debe estar prendido y con internet. Sirve un Android con MacroDroid o un iPhone con iOS 27 y Atajos.
- En iPhone falta probarlo con un Yape real: hay que confirmar que corre con la pantalla bloqueada y que el texto del aviso es igual al de Android.

La captura que usan los botones de prueba:

![Comprobante de ejemplo](captura-ejemplo.jpg)
