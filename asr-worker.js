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
const LANGS={de:'german',en:'english',fr:'french',es:'spanish',it:'italian',nl:'dutch'};
async function detect(audio){const t=await lib();const inp=await pipe.processor(audio);const tk=pipe.tokenizer,id=x=>{const v=tk.model&&tk.model.tokens_to_ids&&tk.model.tokens_to_ids.get(x);return v==null?null:Number(v)};
  const sot=id('<|startoftranscript|>');if(sot==null)throw new Error('Starttoken fehlt');
  const out=await pipe.model({input_features:inp.input_features,decoder_input_ids:new t.Tensor('int64',BigInt64Array.from([BigInt(sot)]),[1,1])});
  const L=out.logits,V=L.dims[L.dims.length-1],d=L.data,o=d.length-V;let best=null,bv=-Infinity;const sc={};
  for(const c in LANGS){const i=id('<|'+c+'|>');if(i==null)continue;const v=Number(d[o+i]);sc[c]=+v.toFixed(2);if(v>bv){bv=v;best=c}}
  return{lang:best,scores:sc}}
let LANG='de',SEG=null,VAD=null,EMB=null;
async function embRun(clips){const t=await lib();
  if(!EMB){const id='Xenova/wavlm-base-plus-sv',pc=p=>{if(p&&p.file&&(p.status==='progress'||p.status==='done'))postMessage({type:'dl',file:'stimme/'+p.file,loaded:p.loaded||0,total:p.total||0,status:p.status})};
    note('info','Lade Stimm-Analyse (WavLM-Base-Plus-SV) …');const proc=await t.AutoProcessor.from_pretrained(id,{progress_callback:pc});let model;
    try{model=await t.AutoModel.from_pretrained(id,{device:'wasm',dtype:'q8',progress_callback:pc})}catch(_){model=await t.AutoModel.from_pretrained(id,{device:'wasm',dtype:'fp32',progress_callback:pc})}
    EMB={proc,model};note('ok','Stimm-Analyse geladen')}
  const out=[];for(let i=0;i<clips.length;i++){const r=await EMB.model(await EMB.proc(clips[i]));const e=r.embeddings.data;let n=0;for(let k=0;k<e.length;k++)n+=e[k]*e[k];n=Math.sqrt(n)||1;out.push(Float32Array.from(e,v=>v/n));if(i%4===0)postMessage({type:'embp',f:(i+1)/clips.length})}
  return out}
async function vadRun(audio){const t=await lib();
  if(!VAD){note('info','Lade Sprach-Erkennung (Silero VAD) …');VAD=await t.AutoModel.from_pretrained('onnx-community/silero-vad',{config:{model_type:'custom'},dtype:'fp32',progress_callback:p=>{if(p&&p.file&&(p.status==='progress'||p.status==='done'))postMessage({type:'dl',file:'vad/'+p.file,loaded:p.loaded||0,total:p.total||0,status:p.status})}});note('ok','Silero VAD geladen')}
  const W=512,n=Math.floor(audio.length/W),prob=new Float32Array(n),sr=new t.Tensor('int64',BigInt64Array.from([16000n]),[]);let state=new t.Tensor('float32',new Float32Array(256),[2,1,128]);
  for(let i=0;i<n;i++){const r=await VAD({input:new t.Tensor('float32',audio.slice(i*W,i*W+W),[1,W]),sr,state});state=r.stateN;prob[i]=r.output.data[0];if(i%1500===0)postMessage({type:'vadp',f:i/n})}
  return prob}
async function diar(audio){const t=await lib();
  if(!SEG){const id='onnx-community/pyannote-segmentation-3.0',pc=p=>{if(p&&p.file&&(p.status==='progress'||p.status==='done'))postMessage({type:'dl',file:'spk/'+p.file,loaded:p.loaded||0,total:p.total||0,status:p.status})};
    note('info','Lade Sprechererkennung (pyannote-segmentation-3.0) …');
    const proc=await t.AutoProcessor.from_pretrained(id,{progress_callback:pc});
    const model=await t.AutoModelForAudioFrameClassification.from_pretrained(id,{device:'wasm',dtype:'fp32',progress_callback:pc});
    SEG={proc,model};note('ok','Sprechererkennung geladen')}
  const inputs=await SEG.proc(audio);const out=await SEG.model(inputs);
  const pp=SEG.proc.post_process_speaker_diarization?SEG.proc.post_process_speaker_diarization.bind(SEG.proc):SEG.proc.feature_extractor.post_process_speaker_diarization.bind(SEG.proc.feature_extractor);
  const res=pp(out.logits,audio.length)[0]||[],lab=(SEG.model.config&&SEG.model.config.id2label)||{};
  return res.map(x=>({s:+(+x.start).toFixed(2),e:+(+x.end).toFixed(2),l:String(lab[x.id]!=null?lab[x.id]:x.id),c:+(+x.confidence||0).toFixed(2)}))}
async function run(audio,ts){const o=await pipe(audio,Object.assign({language:LANGS[LANG]||'german',task:'transcribe',chunk_length_s:30,stride_length_s:5},ts?{return_timestamps:true}:{}));return{text:((o&&o.text)||'').trim(),chunks:ts&&o&&Array.isArray(o.chunks)?o.chunks.map(c=>({s:c.timestamp?c.timestamp[0]:null,e:c.timestamp?c.timestamp[1]:null,t:c.text})):null}}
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
  if(m.type==='emb'){let r=null;try{r=await embRun(m.clips)}catch(x){note('warn','Stimm-Analyse (WavLM) fehlgeschlagen: '+String((x&&x.message)||x).slice(0,200))}postMessage({type:'emb',embs:r},r?r.map(e=>e.buffer):[]);return}
  if(m.type==='vad'){let r=null;try{r=await vadRun(m.audio)}catch(x){note('warn','Sprach-Erkennung (Silero VAD) fehlgeschlagen: '+String((x&&x.message)||x).slice(0,200))}postMessage({type:'vad',prob:r},r?[r.buffer]:[]);return}
  if(m.type==='diar'){let r=null;try{r=await diar(m.audio)}catch(x){note('warn','Sprechererkennung fehlgeschlagen: '+String((x&&x.message)||x).slice(0,200))}postMessage({type:'diar',segs:r});return}
  if(m.type==='detect'){let r={lang:null,scores:null};try{r=await detect(m.audio)}catch(x){note('warn','Automatische Spracherkennung fehlgeschlagen: '+String((x&&x.message)||x).slice(0,200))}postMessage({type:'lang',lang:r.lang,scores:r.scores});return}
  if(m.type==='run'){
    if(m.lang)LANG=m.lang;
    let r;
    try{r=await runTS(m.audio)}
    catch(x){if(dev!=='webgpu')throw x;await load(m.model,'wasm');dev='wasm';r=await runTS(m.audio)}
    postMessage({type:'text',text:r.text,chunks:r.chunks,dev});
  }
}catch(x){postMessage({type:'error',msg:String((x&&x.message)||x)})}};