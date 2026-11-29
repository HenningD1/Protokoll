// Protokoll-App – Spracherkennungs-Worker (Whisper über transformers.js). Wird aus index.html erzeugt.

let pipe=null,key='',T=null,VER='',LOCAL='';
const VERS=['3.5.1','3.0.2'];
const note=(lv,msg)=>postMessage({type:'note',lv,msg});
async function lib(){if(T)return T;let last;for(const v of VERS){try{note('info','Lade Bibliothek transformers.js '+v+' …');T=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@'+v);VER=v;note('ok','Bibliothek transformers.js '+v+' geladen');return T}catch(e){last=e;note('warn','transformers.js '+v+' nicht ladbar: '+String((e&&e.message)||e).slice(0,150))}}throw last}
async function load(model,dev){
  const t=await lib();if(LOCAL){t.env.allowLocalModels=true;t.env.localModelPath=LOCAL;t.env.allowRemoteModels=true}else t.env.allowLocalModels=false;
  let f16=false;
  if(dev==='webgpu'){note('info','Frage WebGPU-Adapter an …');const a=await navigator.gpu.requestAdapter();if(!a)throw new Error('kein WebGPU-Adapter');f16=a.features.has('shader-f16');note('ok','WebGPU-Adapter gefunden (fp16: '+(f16?'ja':'nein')+')')}
  const dtype=dev==='webgpu'?{encoder_model:f16?'fp16':'fp32',decoder_model_merged:'q4'}:'q8';
  note('info','Lade Modelldateien: '+model+' · '+dev+' · '+JSON.stringify(dtype));
  if(LOCAL)note('info','Modellquelle: eigenes Repo ('+LOCAL+')');
  pipe=await t.pipeline('automatic-speech-recognition',model,{device:dev,dtype,progress_callback:p=>{if(p&&p.file&&(p.status==='progress'||p.status==='done'))postMessage({type:'dl',file:p.file,loaded:p.loaded||0,total:p.total||0,status:p.status})}});
  key=model+'|'+dev;
}
async function run(audio,ts){const o=await pipe(audio,Object.assign({language:'german',task:'transcribe',chunk_length_s:30,stride_length_s:5},ts?{return_timestamps:true}:{}));return{text:((o&&o.text)||'').trim(),chunks:ts&&o&&Array.isArray(o.chunks)?o.chunks.map(c=>({s:c.timestamp?c.timestamp[0]:null,e:c.timestamp?c.timestamp[1]:null,t:c.text})):null}}
let tsOk=true;
async function runTS(audio){if(tsOk){try{return await run(audio,true)}catch(x){tsOk=false;note('warn','Zeitmarken nicht verfügbar – Abschrift ohne Verknüpfung: '+String((x&&x.message)||x).slice(0,150))}}return await run(audio,false)}
let dev='';
onmessage=async e=>{const m=e.data;try{
  if(m.type==='load'){if(m.local!==undefined&&m.local!==LOCAL){LOCAL=m.local;key=''}
    const devs=m.gpu?['webgpu','wasm']:['wasm'];let err;
    for(const d of devs){if(key===m.model+'|'+d){dev=d;postMessage({type:'ready',dev:d,lib:VER});return}
      try{await load(m.model,d);dev=d;postMessage({type:'ready',dev:d,lib:VER});return}catch(x){err=x;pipe=null;key='';note('warn','Laden mit '+d+' fehlgeschlagen: '+String((x&&x.message)||x).slice(0,200))}}
    throw err;
  }
  if(m.type==='run'){
    let r;
    try{r=await runTS(m.audio)}
    catch(x){if(dev!=='webgpu')throw x;await load(m.model,'wasm');dev='wasm';r=await runTS(m.audio)}
    postMessage({type:'text',text:r.text,chunks:r.chunks,dev});
  }
}catch(x){postMessage({type:'error',msg:String((x&&x.message)||x)})}};