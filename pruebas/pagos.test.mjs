// Ejecuta el código que vive dentro del flujo de n8n, sin n8n.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import test from 'node:test';
const N=Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../n8n/vizium-pagos-yape.json', import.meta.url))).nodes.map(n=>[n.name,n.parameters.jsCode]));
const run=(name,input,nodes={},runIndex=0)=>{const it=a=>(a||[]).map(j=>j.json?j:{json:j});
 const $=n=>({isExecuted:n in nodes,first:()=>it(nodes[n])[0],all:()=>it(nodes[n])});
 return new Function('$input','$','$runIndex',N[name])({all:()=>it(input),first:()=>it(input)[0]},$,runIndex).map(x=>x.json)};
const cfg=[{clave:'crm_token',valor:'C'},{clave:'pagos_token',valor:'T'},{clave:'pagos_dueno_chat',valor:'9'}];
const aviso=(texto,token='T',titulo='')=>run('Leer aviso de Yape',cfg,{'Aviso del celular':[{headers:{},body:{token,texto,titulo}}]})[0];
const ya=(m=0)=>new Date(Date.now()-m*60000).toISOString();
test('textos reales de Yape',()=>{
 for(const [t,m,c,n] of [
  ['Nombre A. te envió un pago por S/ 2.5. El cód. de seguridad es: 000',2.5,'000','Nombre A.'],
  ['Jaime Mal* te envió un pago por S/.0.1. El cód. de seguridad es 578',0.1,'578','Jaime Mal*'],
  ['Confirmación de Pago Son Gar* te envió un pago por S/ 2.78. El cód. de seguridad es: 400',2.78,'400','Son Gar*'],
  ['Clemer Per* te envió un pago por S/ 25. El cód. de seguridad es: 805',25,'805','Clemer Per*'],
  ['Ana Q. te envió un pago por S/ 1,250.50. El cód. de seguridad es: 012',1250.5,'012','Ana Q.'],
  ['Luis P. te envió un pago por S/ 30',30,'','Luis P.']]){const a=aviso(t);assert.deepEqual([a.monto,a.codigo,a.nombre],[m,c,n])}
 assert.equal(aviso('Rosa te envió un pago por S/ 5. El cód. de seguridad es: 111','T','Confirmación de Pago').nombre,'Rosa');
 assert.equal(aviso('x te envió un pago por S/ 5','malo'),undefined);
 assert.equal(aviso('Yapeaste S/ 20 a Pedro'),undefined);assert.equal(aviso('¡Aprovecha promos!'),undefined);});
test('notificación repetida',()=>{const a={monto:5,codigo:'111',nombre:'R'};const f=x=>run('¿Es un aviso nuevo?',x,{'Leer aviso de Yape':[a]}).length;
 assert.equal(f([{}]),1);assert.equal(f([{...a,aviso_id:'1',recibido:ya(2)}]),0);assert.equal(f([{...a,aviso_id:'1',recibido:ya(30)}]),1);assert.equal(f([{...a,codigo:'222',aviso_id:'1',recibido:ya(2)}]),1)});
const cp={id:'c1',canal:'telegram',chatId:'1',leido:true,esComprobante:true,monto:80,esperado:0,codigo:'123',operacion:'555',nombre:'Ana'};
const av={aviso_id:'a1',monto:80,codigo:'123',nombre:'Ana',usado:false,recibido:ya(1)};
const cmp=(c,avs,prev,ri=1)=>run('Comparar',prev.length?prev:[{}],{'Datos del comprobante':[{...cp,...c}],'Buscar avisos':avs.length?avs:[{}]},ri)[0];
const pv={comprobante_id:'c0',canal:'telegram',chat_id:'2',codigo:'123',operacion:'555',en:ya(60)};
test('comparar',()=>{
 assert.equal(cmp({},[av],[]).resultado,'confirmado');
 assert.equal(cmp({},[],[]).resultado,'no_llego'); assert.equal(cmp({},[],[],0).esperar,true); assert.equal(cmp({},[],[],1).esperar,false);
 assert.equal(cmp({},[{...av,usado:true}],[pv]).resultado,'repetido');
 assert.equal(cmp({},[{...av,usado:true}],[{...pv,chat_id:'1'}]).resultado,'ya_registrado');
 assert.equal(cmp({operacion:''},[{...av,usado:true}],[pv]).resultado,'repetido');
 assert.equal(cmp({operacion:'777'},[av],[pv]).resultado,'confirmado');
 assert.equal(cmp({esperado:100},[av],[]).resultado,'monto_distinto');
 assert.equal(cmp({codigo:'999'},[av],[]).resultado,'dudoso'); assert.equal(cmp({codigo:''},[av],[]).resultado,'dudoso');
 assert.equal(cmp({},[{...av,recibido:ya(73*60)}],[]).resultado,'no_llego');
 assert.equal(cmp({leido:false},[],[]).resultado,'sin_leer'); assert.equal(cmp({esComprobante:false},[],[]).resultado,'no_comprobante');});
const dat=t=>run('Datos del comprobante',[t],{'Unificar comprobante':[{id:'c'}]})[0];
test('lectura de la IA',()=>{let d=dat({content:[{type:'text',text:'```json\n{"es_comprobante":true,"monto":80,"codigo":"1 2 3","operacion":"0123 45"}\n```'}]});assert.deepEqual([d.leido,d.monto,d.codigo,d.operacion],[true,80,'123','012345']);
 assert.equal(dat({error:'x'}).leido,false);assert.equal(dat({content:[{text:'{"es_comprobante":false,"monto":null}'}]}).leido,true);assert.equal(dat({content:[{text:'{"es_comprobante":true,"monto":null}'}]}).leido,false);
 assert.equal(dat({content:[{text:'{"es_comprobante":true,"monto":"S/ 1,250.50"}'}]}).monto,1250.5)});
test('decisión',()=>{const f=(r,x={},res=[{aviso_id:'a1'}])=>run('Decisión final',cfg,{'Comparar':[{...cp,resultado:r,...x}],'Marcar pago como usado':res})[0];
 assert.equal(f('confirmado').resultado,'confirmado');assert.equal(f('confirmado',{},[{}]).resultado,'repetido');assert.equal(f('dudoso').al_dueno,'preguntar');assert.equal(f('no_llego').al_dueno,'informar');assert.equal(f('ya_registrado').al_dueno,'nada');
 assert.equal(f('confirmado',{desdeCrm:true}).salida,'crm');assert.equal(f('confirmado',{canal:'formulario'}).salida,'formulario');
 for(const r of ['confirmado','ya_registrado','no_llego','dudoso','sin_leer','repetido','monto_distinto','no_comprobante','rechazado'])assert.ok(f(r).texto_cliente,r)});
test('aviso tardío',()=>{const f=x=>run('Unir con el que esperaba',[{comprobante_id:'c1',codigo:'123',monto:80,esperado:0,en:ya(5),...x}],{'Leer aviso de Yape':[{aviso_id:'a',monto:80,codigo:'123'}]});assert.equal(f({})[0].resultado,'confirmado');assert.equal(f({codigo:'9'}).length,0);assert.equal(f({esperado:90})[0].resultado,'monto_distinto')});
test('un aviso simulado nunca confirma a un cliente real',()=>{
 const s=run('Leer aviso de Yape',cfg,{'Aviso del celular':[{headers:{'x-vizium-token':'C'},body:{simulado:true,texto:'Ana te envió un pago por S/ 80. El cód. de seguridad es: 123'}}]})[0];
 assert.equal(s.nombre,'Prueba · Ana');
 const falso=run('Leer aviso de Yape',cfg,{'Aviso del celular':[{headers:{},body:{token:'T',simulado:true,texto:'Ana te envió un pago por S/ 80. El cód. de seguridad es: 123'}}]})[0];
 assert.equal(falso.nombre,'Ana');
 const a={...av,nombre:s.nombre};
 assert.equal(cmp({desdeCrm:true,chatId:'99887'},[a],[]).resultado,'no_llego');
 assert.equal(cmp({desdeCrm:true,chatId:'pruebax1'},[a],[]).resultado,'confirmado');
 assert.equal(cmp({desdeCrm:false,chatId:'pruebax1'},[a],[]).resultado,'no_llego');
 const u=id=>run('Unir con el que esperaba',[{comprobante_id:'c1',codigo:'123',monto:80,esperado:0,en:ya(5),chat_id:id}],{'Leer aviso de Yape':[{aviso_id:'a',monto:80,codigo:'123',nombre:s.nombre}]}).length;
 assert.deepEqual([u('99887'),u('pruebax1')],[0,1]);});
