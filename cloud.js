import {read,receive,removeQueued} from './store.js';
const cfg=window.MONEY_CONFIG;
export const configured=!!(cfg.apiKey && cfg.ownerUID && /^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(cfg.databaseURL));
const key='md-session:'+new URL('.',location.href).pathname+':'+cfg.ownerUID;
let session,stream,retry,renew,working=false,connected=false,update=()=>{};
try{session=JSON.parse(localStorage.getItem(key))}catch{}
export const signed=()=>!!session;
export let state='Somente neste aparelho';
function status(s){state=s;update()}
function remember(s){localStorage.setItem(key,JSON.stringify(s)); session=s}
async function request(url,options){
  const r=await fetch(url,options);
  if(!r.ok)throw Error(r.status===400?'Confira o e-mail e a senha.':'Confira a conexão e as regras do Firebase.');
  return r.json();
}
export async function login(email,password){
  const r=await request('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(cfg.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  if(r.localId!==cfg.ownerUID)throw Error('Use a conta pessoal configurada para esta carteira.');
  remember({token:r.idToken,refresh:r.refreshToken,until:Date.now()+Number(r.expiresIn)*1000});
  connect();
}
const base=()=>cfg.databaseURL.replace(/\/$/,'')+'/wallets/'+encodeURIComponent(cfg.ownerUID)+'/events';
let epoch=0;
function stop(){epoch++;clearTimeout(retry);clearTimeout(renew);stream?.close();stream=null;connected=false}
function later(message){stop();status(message);if(navigator.onLine)retry=setTimeout(connect,8000)}
export async function connect(){
  stop();const n=epoch;
  if(!configured||!session)return;
  if(!navigator.onLine){status('Offline · salvo no aparelho');return}
  status('Conectando…');
  try{
    if(session.until<Date.now()+90000){
      const r=await request('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(cfg.apiKey),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:session.refresh})});
      if(n!==epoch)return;
      remember({token:r.id_token,refresh:r.refresh_token,until:Date.now()+Number(r.expires_in)*1000});
    }
    const es=stream=new EventSource(base()+'.json?auth='+encodeURIComponent(session.token));
    let chain=Promise.resolve();
    function message(ev){
      chain=chain.then(async()=>{
        if(n!==epoch)return;
        const {path,data}=JSON.parse(ev.data);
        await receive(!data?[]:path==='/'?Object.values(data):[data]);
        if(n!==epoch)return;
        connected=true;update();await flush();
      }).catch(()=>{if(n===epoch)later('Falha ao receber · tentando novamente')});
    }
    es.addEventListener('put',message);es.addEventListener('patch',message);
    es.addEventListener('cancel',()=>later('Acesso negado · confira os ajustes'));
    es.addEventListener('auth_revoked',()=>{session.until=0;later('Renovando acesso…')});
    es.onerror=()=>{if(n===epoch)later('Sem conexão · tentando novamente')};
    renew=setTimeout(connect,Math.max(1000,session.until-Date.now()-60000));
  }catch{if(n===epoch)later('Falha na conexão · confira os ajustes')}
}
let again=false;
export async function flush(){
  if(!connected)return;
  if(working){again=true;return}
  working=true;
  try{
    do{
      again=false;
      const batch=await read('queue');
      if(batch.length)status('Enviando alterações…');
      for(const e of batch){
        if(!connected)return;
        await request(base()+'/'+e.stamp+'.json?auth='+encodeURIComponent(session.token),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(e)});
        await removeQueued(e.stamp);
      }
    }while(again&&connected);
    if(connected)status('Sincronizado');
  }catch{later('Envio pendente · tentando novamente')}finally{working=false;if(again&&connected)flush()}
}
export function start(fn){update=fn;addEventListener('online',connect);addEventListener('offline',connect);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&!connected)connect()});connect()}

