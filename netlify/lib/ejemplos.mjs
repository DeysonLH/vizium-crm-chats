// Negocio y clientes ficticios para mostrar el sistema con contenido.
export const NEGOCIO = {
  nombre: 'Academia Cóndor FC',
  filas: [
    ['Negocio', 'Qué es', 'Academia de fútbol para niños y jóvenes en Lima'],
    ['Negocio', 'Ubicación', 'Los Olivos, a dos cuadras del parque principal. Cancha de grass sintético techada'],
    ['Horarios', 'Sub 8 (5 a 8 años)', 'Lunes, miércoles y viernes de 4:00 a 5:00 pm'],
    ['Horarios', 'Sub 12 (9 a 12 años)', 'Lunes, miércoles y viernes de 5:00 a 6:30 pm'],
    ['Horarios', 'Sub 16 (13 a 16 años)', 'Martes y jueves de 6:00 a 8:00 pm'],
    ['Horarios', 'Sábados', 'Partidos amistosos de 9:00 a 11:00 am, incluidos en la mensualidad'],
    ['Precios', 'Matrícula', 'S/ 60, pago único. Incluye camiseta de entrenamiento'],
    ['Precios', 'Mensualidad 3 veces por semana', 'S/ 180 al mes'],
    ['Precios', 'Mensualidad 2 veces por semana', 'S/ 140 al mes'],
    ['Promociones', 'Hermanos', '20 % de descuento en la mensualidad del segundo hermano'],
    ['Promociones', 'Clase de prueba', 'Gratis, una por alumno. Se reserva con nombre y edad del alumno'],
    ['Pagos', 'Medios de pago', 'Yape, Plin, transferencia o efectivo en la academia'],
    ['Reglas', 'Tono', 'Amable, breve y peruano. Tutea. Máximo 3 oraciones por mensaje'],
    ['Reglas', 'Objetivo', 'Conseguir que reserve la clase de prueba gratis'],
  ],
};
const C = [
  ['whatsapp', 'Kevin Salas', 4, { interes: 'Sub 12, 3 veces por semana', nombre: 'Mateo', detalle: '11 años', monto: 240 }, [['cliente', 'A Mateo le encantó la clase. ¿Cómo pago la inscripción?', 190], ['ia', '¡Qué alegría, Kevin! Son S/ 180 de mensualidad más S/ 60 de matrícula con camiseta. Puedes pagar por Yape, Plin, transferencia o efectivo.', 190], ['cliente', 'Ya, te yapeo en la noche', 185]]],
  ['messenger', 'Jorge Paredes', 2, { interes: 'Sub 16 y factura a empresa', detalle: '14 años' }, [['cliente', 'Mi hija tiene 14. ¿Emiten factura a nombre de empresa?', 64], ['ia', 'Hola, Jorge. Le toca la sub 16: martes y jueves de 6:00 a 8:00 pm. Lo de la factura te lo confirma un asesor; ya le pasé tu consulta.', 64], ['nota', 'La IA no tiene este dato y pasó el chat a un asesor.', 64]], { ia: false, asesor: true, sinLeer: 1 }],
  ['whatsapp', 'Rosa Medina', 2, { interes: 'Sub 8, 3 veces por semana', detalle: '8 años', monto: 240 }, [['cliente', 'Buenas tardes, ¿cuánto está la mensualidad para mi hijo de 8 años?', 41], ['ia', '¡Hola, Rosa! Es S/ 180 al mes por 3 veces a la semana, más S/ 60 de matrícula única. Entraría a la sub 8: lunes, miércoles y viernes de 4:00 a 5:00 pm. ¿Le reservamos una clase de prueba gratis?', 41]]],
  ['instagram', 'Carla Quispe', 3, { interes: 'Hermanos, sub 12', nombre: 'Bruno y Adrián', detalle: '9 y 12 años', monto: 444 }, [['cliente', '¿Hay descuento si inscribo a mis dos hijos? Tienen 9 y 12', 300], ['ia', '¡Sí, Carla! El segundo hermano tiene 20 % de descuento en la mensualidad. ¿Me das sus nombres para la clase de prueba gratis?', 300], ['cliente', 'Bruno y Adrián', 292], ['ia', 'Listo, Bruno y Adrián quedaron anotados. Un asesor te confirma el día.', 292]]],
  ['telegram', 'Andrea Soto', 4, { interes: 'Sub 16, 2 veces por semana', nombre: 'Luana', detalle: '13 años', monto: 200 }, [['cliente', 'Quiero inscribir a Luana, 13 años, dos veces por semana', 2900], ['ia', '¡Perfecto, Andrea! Son S/ 140 al mes más S/ 60 de matrícula con camiseta. ¿Prefieres Yape, Plin o transferencia?', 2900]]],
  ['telegram', 'Lucho Rivas', 1, {}, [['cliente', '¿Dónde queda la academia?', 130], ['ia', '¡Hola, Lucho! Estamos en Los Olivos, a dos cuadras del parque principal, con cancha techada. ¿El entrenamiento es para ti o para tu hijo?', 130]]],
  ['instagram', 'Elena Ruiz', 0, {}, [['cliente', 'Hola, info por favor', 12], ['ia', '¡Hola, Elena! Somos una academia de fútbol para niños y jóvenes en Los Olivos. ¿Qué edad tiene el alumno? Así te paso su horario.', 12]]],
  ['whatsapp', 'Patricia León', 5, { interes: 'Sub 8, 3 veces por semana', nombre: 'Gael', detalle: '7 años', monto: 240 }, [['cliente', 'Listo, ya hice el Yape', 4300], ['asesor', '¡Recibido, Patricia! Gael ya está inscrito. Nos vemos el lunes.', 4300]], { ia: false }],
  ['messenger', 'Nadia Campos', 5, { interes: 'Sub 12, 3 veces por semana', nombre: 'Valeria', detalle: '10 años', monto: 240 }, [['cliente', 'Pagado por transferencia', 7200], ['asesor', '¡Gracias, Nadia! Valeria queda inscrita en la sub 12.', 7200]], { ia: false }],
];
export function contactosEjemplo(ahora = Date.now()) {
  return C.map(([canal, nombre, etapa, lead, m, extra = {}], i) => {
    const en = k => ahora - k * 6e4;
    return {
      id: `${canal}-ejemplo${i + 1}`, canal, chatId: `ejemplo${i + 1}`, nombre, etapa, ia: true, asesor: false,
      simulado: true, ejemplo: true, sinLeer: 0, lead, usadas: [], notas: [],
      msgs: m.map(([de, t, k], j) => ({ id: `e${i}-${j}`, de, t, en: en(k) + j * 4000, ...(de === 'cliente' && { atendido: true }), ...(['ia', 'asesor'].includes(de) && { envio: 'simulado' }) })),
      registro: [{ t: `Escribió por ${canal}`, en: en(m[0][2]) }], usoIa: { dia: '', n: 0 },
      creado: en(m[0][2]), actualizado: en(m.at(-1)[2]), ...extra,
    };
  });
}
