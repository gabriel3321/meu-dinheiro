import {init,read,save,id,validChange,validKey,legacyChanges} from './store.js';
import * as cloud from './cloud.js';
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=c=>fmt.format(c/100);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>'<svg aria-hidden="true"><use href="#'+n+'"/></svg>';
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
let items=[],filter='all',action,noticeTimer,renderID=0;
const dialog=$('#dialog'),form=$('#form'),fields=$('#fields');
function toast(message){$('#toast').textContent=message;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function animated(el,end){
  if(el.dataset.end===String(end))return;
  el.dataset.end=end;cancelAnimationFrame(el.animation);
  const begin=Number(el.dataset.current||0),start=performance.now(),instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(t){const p=instant?1:Math.min(1,(t-start)/340),v=Math.round(begin+(end-begin)*(1-(1-p)**3));el.dataset.current=v;el.textContent=money(v);if(p<1)el.animation=requestAnimationFrame(tick)}
  el.animation=requestAnimationFrame(tick);
}
async function render(){
  const generation=++renderID,all=await read('items');if(generation!==renderID)return;
  items=all.filter(e=>!e.deleted);
  const goal=items.find(e=>e.key==='goal')?.value,month=today().slice(0,7);
  let balance=0,inc=0,exp=0;
  const rows=items.filter(e=>e.key!=='goal').sort((a,b)=>b.value.date.localeCompare(a.value.date)||b.stamp.localeCompare(a.stamp));
  for(const {value:v} of rows){const incoming=v.kind==='income';balance+=incoming?v.cents:-v.cents;if(v.date.startsWith(month)){if(incoming)inc+=v.cents;else exp+=v.cents}}
  animated($('#balance'),balance);animated($('#income'),inc);animated($('#expense'),exp);
  $('#month').textContent=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(new Date());
  $('#status').textContent='●  '+cloud.state;
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  const visible=rows.filter(e=>filter==='all'||e.value.kind===filter);
  $('#list').innerHTML=visible.map(({key,value:v})=>{
    const inc=v.kind==='income';
    return '<div class="row"><span class="badge '+(inc?'green':'red')+'">'+icon(inc?'down':'up')+'</span><div class="desc"><b>'+escape(v.name)+'</b><small>'+v.date.split('-').reverse().join('/')+'</small></div><span class="amount '+(inc?'in':'out')+'">'+(inc?'+':'−')+' '+money(v.cents)+'</span><button class="edit" data-key="'+key+'" aria-label="Editar '+escape(v.name)+'">•••</button></div>';
  }).join('')||'<p class="empty">'+(rows.length?'Nenhum lançamento neste filtro.':'Seus lançamentos aparecem aqui quando você registrar a primeira entrada ou gasto.')+'</p>';
  const area=$('#goal');
  if(!goal){area.innerHTML='<p class="empty">Para que você quer guardar dinheiro?</p><button id="setGoal">＋ Definir objetivo</button>';return}
  const saved=Math.min(goal.cents,Math.max(0,balance)),percent=Math.floor(saved/goal.cents*100);
  if(!area.querySelector('.track'))area.innerHTML='<h3></h3><div class="details"><span id="targetValue"></span><b id="percent"></b></div><div class="track" role="progressbar" aria-label="Progresso do objetivo" aria-valuemin="0" aria-valuemax="100"><i></i></div><p id="progressText"></p><button id="setGoal">Editar objetivo</button>';
  area.querySelector('h3').textContent=goal.name;$('#targetValue').textContent='Meta de '+money(goal.cents);$('#percent').textContent=percent+'%';$('.track').setAttribute('aria-valuenow',percent);$('.track i').style.width=percent+'%';$('#progressText').textContent=money(saved)+' guardados · '+(saved===goal.cents?'Objetivo alcançado!':'Faltam '+money(goal.cents-saved));
}
function modal(title,html,fn){
  $('#title').textContent=title;dialog.setAttribute('aria-labelledby','title');fields.innerHTML=html;$('#error').textContent='';action=fn;
  if(!dialog.open)dialog.showModal();
  fields.querySelector('input:not([type=file]),button')?.focus();
}
let closing=false;
function close(){if(closing)return;closing=true;dialog.classList.add('closing');setTimeout(()=>{dialog.close();dialog.classList.remove('closing');closing=false},145)}
$('#close').onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};
form.onsubmit=async e=>{e.preventDefault();if(closing||!action||form.dataset.busy)return;form.dataset.busy='1';try{await action()}catch(err){$('#error').textContent=err.message||'Falha ao salvar.'}finally{delete form.dataset.busy}};
const channel='BroadcastChannel' in window?new BroadcastChannel('md:'+new URL('.',location.href).pathname):null;
async function commit(changes){await save(changes);await render();channel?.postMessage('change');cloud.flush();close();toast('Alterações salvas')}
function ask(title,message,label,fn){modal(title,'<p>'+escape(message)+'</p><button class="positive">'+escape(label)+'</button><button type="button" id="cancel">Cancelar</button>',fn);$('#cancel').onclick=close}
function editor(kind,key){
  const old=items.find(e=>e.key===key)?.value,goal=kind==='goal',inc=kind==='income';
  modal(goal?'Meu objetivo':old?'Editar lançamento':inc?'Adicionar dinheiro':'Registrar gasto',
    '<label>'+ (goal?'Nome do objetivo':inc?'De onde veio o dinheiro?':'O que você comprou?')+'<input id="name" required maxlength="100"></label><label>'+(goal?'Valor da meta':inc?'Valor recebido':'Valor gasto')+'<input id="value" required inputmode="numeric" autocomplete="off" placeholder="R$ 0,00"></label>'+
    (goal?'':'<label>Data<input id="date" type="date" required></label>')+'<button class="'+(goal||inc?'positive':'negative')+'">Salvar '+(goal?'objetivo':'lançamento')+'</button>'+(old?'<button type="button" id="delete">Excluir '+(goal?'objetivo':'lançamento')+'</button>':''),
    async()=>{
      const value={kind,name:$('#name').value.trim(),cents:Number($('#value').value.replace(/\D/g,''))};if(!goal)value.date=$('#date').value;
      const c={key:key||(goal?'goal':id()),value};
      if(!validChange(c))throw Error('Informe uma descrição, um valor maior que zero e uma data válida.');
      if(old)ask('Salvar alterações?',value.name+' · '+money(value.cents),'Confirmar edição',()=>commit([c]));else await commit([c]);
    });
  $('#name').value=old?.name||'';$('#value').value=old?money(old.cents):'';
  $('#value').oninput=e=>{const d=e.target.value.replace(/\D/g,'').replace(/^0+/,'').slice(0,11);e.target.value=d?money(Number(d)):''};
  if(!goal)$('#date').value=old?.date||today();
  if(old)$('#delete').onclick=()=>ask('Excluir '+(goal?'objetivo':'lançamento')+'?',old.name+' · '+money(old.cents),'Confirmar exclusão',()=>commit([{key,deleted:true}]));
}
function settings(){
  modal('Ajustes','<h3>Sincronização</h3><p>'+escape(cloud.state)+'</p>'+
    (cloud.configured?'<button type="button" id="login">'+(cloud.signed()?'Reconectar carteira':'Conectar minha carteira')+'</button>':'<p class="muted">Para conectar o celular e o computador, configure o Firebase seguindo o README.md do projeto.</p>')+
    '<h3>Backup</h3><button type="button" id="export">Exportar arquivo JSON</button><button type="button" id="import">Restaurar arquivo JSON</button><input hidden id="file" type="file" accept=".json,application/json">',null);
  if($('#login'))$('#login').onclick=()=>modal('Conectar carteira','<p>Use o mesmo acesso pessoal nos dois aparelhos. Os lançamentos locais serão reunidos na carteira.</p><label>E-mail<input id="email" type="email" autocomplete="username" required></label><label>Senha<input id="password" type="password" autocomplete="current-password" required></label><button class="positive">Conectar</button>',async()=>{await cloud.login($('#email').value.trim(),$('#password').value);close();toast('Carteira conectada')});
  $('#export').onclick=async()=>{const data=(await read('items')).filter(e=>!e.deleted).map(({key,value})=>({key,value}));const url=URL.createObjectURL(new Blob([JSON.stringify({app:'meu-dinheiro',version:1,items:data},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meu-dinheiro-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)};
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{try{
    const f=e.target.files[0];if(!f)return;if(f.size>10000000)throw Error('O limite por arquivo é 10 MB.');
    let b=JSON.parse(await f.text());
    const legacy=b?.data??b;
    if(Array.isArray(legacy?.transactions))b={app:'meu-dinheiro',version:1,items:await legacyChanges(legacy)};
    if(b.app!=='meu-dinheiro'||b.version!==1||!Array.isArray(b.items)||!b.items.every(c=>c && (validKey(c.key)||c.key==='goal') && !('deleted' in c) && validChange(c))||new Set(b.items.map(c=>c.key)).size!==b.items.length)throw Error();
    const changes=b.items.map(({key,value:v})=>({key,value:{kind:v.kind,name:v.name,cents:v.cents,...(v.kind==='goal'?{}:{date:v.date})}}));
    ask('Restaurar backup?',changes.length+' item(ns). Itens com o mesmo identificador serão atualizados. Os demais serão mantidos.','Restaurar',()=>commit(changes));
  }catch(err){$('#error').textContent=err.message.includes('10 MB')?err.message:'Arquivo inválido. Selecione um backup do Meu Dinheiro.'}finally{e.target.value=''}};
}
async function boot(){
  await init();
  if(!await read('meta','legacy-v1')){
    const raw=localStorage.getItem('meu_dinheiro_pwa_v1');
    if(raw)try{await save(await legacyChanges(JSON.parse(raw)),{migration:true})}
    catch{alert('Os dados antigos continuam salvos neste aparelho. A migração automática falhou. Você pode restaurar um backup em Ajustes.')}
  }
  await render();cloud.start(render);
  $('#add').onclick=()=>editor('income');$('#spend').onclick=()=>editor('expense');$('#settings').onclick=settings;
  $('#list').onclick=e=>{const key=e.target.closest('[data-key]')?.dataset.key;if(key)editor(items.find(i=>i.key===key).value.kind,key)};
  $('#goal').onclick=e=>{if(e.target.closest('#setGoal'))editor('goal','goal')};
  $('.filters').onclick=e=>{if(e.target.dataset.filter){filter=e.target.dataset.filter;render()}};
  if(channel)channel.onmessage=()=>{render();cloud.flush()};
  addEventListener('focus',render);setInterval(()=>{if(!document.hidden)render()},60000);
}
boot().catch(()=>{$('#status').textContent='Armazenamento indisponível. Abra pelo Safari ou Chrome com dados locais permitidos.'});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Cache offline indisponível neste navegador.'));

