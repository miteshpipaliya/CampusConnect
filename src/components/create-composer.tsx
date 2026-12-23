'use client';
import {SafeImg} from '@/components/safe-img';
import {useEffect,useRef,useState} from 'react';
import {uploadFile,readVideoDuration,readVideoSize,captureVideoPoster} from '@/lib/upload';
import {validateFileForPurpose,canPublish} from '@/lib/core/content-rules';
type Kind='post'|'story'|'reel';
type Item={file:File;key:string;id?:string;thumbMediaId?:string;progress:number;error?:string;alt:string;url:string};
export function CreateComposer({onClose,onPublished,initialKind,initialTag}:{initialTag?:string;onClose:()=>void;onPublished:()=>void;initialKind?:Kind}){
 const [overlayText,setOverlayText]=useState(''),[overlayColor,setOverlayColor]=useState('#ffffff'),[pollQuestion,setPollQuestion]=useState(''),[pollA,setPollA]=useState(''),[pollB,setPollB]=useState('');
 const [location,setLocation]=useState(''),[hideLikeCount,setHideLikeCount]=useState(false),[commentsOff,setCommentsOff]=useState(false);
 const [kind,setKind]=useState<Kind|null>(initialKind??null),[items,setItems]=useState<Item[]>([]),[caption,setCaption]=useState(initialTag?'#'+initialTag+' ':''),[audience,setAudience]=useState<'all'|'close'>('all'),[ratio,setRatio]=useState('1 / 1'),[filter,setFilter]=useState('none'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const abort=useRef<AbortController|null>(null);
 const itemsRef=useRef<Item[]>([]);
 itemsRef.current=items;
 useEffect(()=>()=>{abort.current?.abort();itemsRef.current.forEach(item=>URL.revokeObjectURL(item.url))},[]);
 function close(){if(busy)return;if((items.length||caption.trim()!==(initialTag?'#'+initialTag:''))&&!window.confirm('Discard your unsaved creation?'))return;items.forEach(i=>URL.revokeObjectURL(i.url));onClose()}
 function addFiles(files:FileList|null){if(!files||!kind)return;const incoming=Array.from(files);if(items.length+incoming.length>(kind==='post'?10:1)){setError(kind==='post'?'Maximum 10 files':'Select one file');return}
  const allowed=incoming.filter(f=>{const result=validateFileForPurpose({type:f.type,size:f.size,...(f.type.startsWith('video/')&&(kind==='story'||kind==='reel')?{durationSec:1}:{})},kind);return result.ok&&(kind!=='reel'||f.type.startsWith('video/'))});
  if(allowed.length!==incoming.length){setError('Unsupported file type');return}
  setItems(old=>[...old,...allowed.map(file=>({file,key:crypto.randomUUID(),progress:0,alt:'',url:URL.createObjectURL(file)}))]);setError('');
 }
 async function publish(){if(!kind||!items.length||items.some(i=>i.error)||busy)return;setBusy(true);setError('');const controller=new AbortController();abort.current=controller;
  try{
   const uploaded:Item[]=[];
   for(const item of items){let id=item.id;
    if(!id){const durationSec=item.file.type.startsWith('video/')?await readVideoDuration(item.file):undefined;if(durationSec&&((kind==='story'&&durationSec>60)||(kind==='reel'&&durationSec>90)))throw Error(kind==='story'?'Stories must be 60 seconds or shorter':'Reels must be 90 seconds or shorter');const dimensions=item.file.type.startsWith('video/')?await readVideoSize(item.file):{};id=await uploadFile({file:item.file,purpose:kind,...dimensions,...(durationSec?{durationSec}:{}),onProgress:p=>setItems(old=>old.map(i=>i.key===item.key?{...i,progress:p}:i)),signal:controller.signal});}
    setItems(old=>old.map(i=>i.key===item.key?{...i,id,progress:1}:i));
    let thumbMediaId=item.thumbMediaId;
    if(!thumbMediaId&&kind!=='story'&&item.file.type.startsWith('video/')){
     try{const blob=await captureVideoPoster(item.file);if(controller.signal.aborted)throw Error('Upload cancelled');const posterId=await uploadFile({file:new File([blob],'video-preview.jpg',{type:'image/jpeg'}),purpose:'post',maxRetries:0,signal:controller.signal});thumbMediaId=posterId;setItems(old=>old.map(i=>i.key===item.key?{...i,thumbMediaId:posterId}:i))}
     catch{if(controller.signal.aborted)throw Error('Upload cancelled');/* The video can still be published when a browser cannot decode a poster. */}
    }
    uploaded.push({...item,id,progress:1,...(thumbMediaId?{thumbMediaId}:{})});
   }
   const endpoint=kind==='story'?'/api/stories':'/api/posts';
   const payload=kind==='story'?{mediaId:uploaded[0]!.id,caption:caption.slice(0,250),audience,...(overlayText.trim()?{overlay:{text:overlayText,color:overlayColor,x:0.5,y:0.5}}:{}),...(pollQuestion.trim()&&pollA.trim()&&pollB.trim()?{poll:{question:pollQuestion,options:[pollA,pollB]}}:{})}:{type:kind,caption,mediaId:uploaded[0]!.id,media:uploaded.map(i=>({mediaId:i.id,alt:i.alt,...(i.thumbMediaId?{thumbMediaId:i.thumbMediaId}:{})})),...(kind==='post'?{cropRatio:ratio,filter}:{}),location,hideLikeCount,commentsOff};
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await response.json();
   if(!response.ok)throw Error(data.error||'Publish failed');items.forEach(i=>URL.revokeObjectURL(i.url));onPublished();onClose();if(kind==='reel'){window.dispatchEvent(new Event('campusconnect:reel-published'));window.location.assign('/reels?reel='+encodeURIComponent(String(data.id||'')))}
  }catch(e){setError(e instanceof Error?e.message:'Publish failed')}finally{setBusy(false);abort.current=null}
 }
 function move(index:number,delta:number){setItems(old=>{const next=[...old],target=index+delta;if(target<0||target>=next.length)return old;[next[index],next[target]]=[next[target]!,next[index]!];return next})}
 return <div className="cc-modal-backdrop" role="presentation"><section className="cc-dialog" role="dialog" aria-modal="true" aria-label="Create content" style={{maxWidth:680,maxHeight:'90vh',overflow:'auto'}}>
 <header><h2>{kind?'Create '+kind:'Create'}</h2><button onClick={close} disabled={busy} aria-label="Close composer">✕</button></header>
 {!kind?<div style={{display:'flex',gap:16,justifyContent:'center',padding:32}}>{(['post','story','reel'] as const).map(k=><button key={k} onClick={()=>setKind(k)}>{k==='post'?'Post':k==='story'?'Story':'Reel'}</button>)}</div>:<>
 <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addFiles(e.dataTransfer.files)}} style={{padding:16,border:'1px dashed #777',borderRadius:12}}>
  <label>Drag files here or choose files<input type="file" multiple={kind==='post'} accept={kind==='reel'?'video/mp4,video/webm,video/quicktime':'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'} onChange={e=>{addFiles(e.target.files);e.target.value=''}}/></label>
  <small>{kind==='post'?'Up to 10 photos/videos':kind==='story'?'One photo or video, maximum 60 seconds':'One video up to 90 seconds. Original landscape or portrait ratio is preserved'}</small>
 </div>
 {kind==='post'&&<div style={{display:'flex',gap:12}}><label>Crop ratio <select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="1 / 1">Square 1:1</option><option value="4 / 5">Portrait 4:5</option><option value="16 / 9">Landscape 16:9</option></select></label><label>Filter <select value={filter} onChange={e=>setFilter(e.target.value)}>{['none','grayscale','sepia','contrast','saturate','brightness'].map(x=><option key={x}>{x}</option>)}</select></label></div>}
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(130px,1fr))',gap:12}}>
 {items.map((item,index)=><div key={item.key}><div style={{aspectRatio:kind==='post'?ratio:'auto',overflow:'hidden'}}>{item.file.type.startsWith('video/')?<video src={item.url} playsInline muted preload="metadata" disablePictureInPicture disableRemotePlayback controlsList="nodownload nofullscreen noremoteplayback" style={{width:'100%',height:'auto',maxHeight:260,objectFit:'contain'}}/>:<SafeImg src={item.url} alt="Selected preview" style={{width:'100%',height:'100%',objectFit:'cover',filter:filter==='none'?'none':filter==='grayscale'?'grayscale(1)':filter==='sepia'?'sepia(1)':filter==='contrast'?'contrast(1.5)':filter==='saturate'?'saturate(1.8)':'brightness(1.3)'}}/>}</div>
  {kind==='post'&&<><input aria-label="Alt text" placeholder="Alt text" value={item.alt} maxLength={250} onChange={e=>setItems(old=>old.map((v,i)=>i===index?{...v,alt:e.target.value}:v))}/><button onClick={()=>move(index,-1)} disabled={index===0||busy}>←</button><button onClick={()=>move(index,1)} disabled={index===items.length-1||busy}>→</button></>}
  <button disabled={busy} onClick={()=>{URL.revokeObjectURL(item.url);setItems(old=>old.filter((_,i)=>i!==index))}}>Remove</button><progress value={item.progress} max={1}/></div>)}
 </div>
 <label>Caption<textarea value={caption} maxLength={kind==='story'?250:2200} onChange={e=>setCaption(e.target.value)} placeholder="Write a caption with #hashtags and @mentions"/></label>
 <small>{caption.length}/{kind==='story'?250:2200}</small>
 {kind!=='story'&&<div style={{display:'grid',gap:8}}><label>Location<input value={location} maxLength={80} onChange={e=>setLocation(e.target.value)}/></label><label><input type="checkbox" checked={hideLikeCount} onChange={e=>setHideLikeCount(e.target.checked)}/> Hide like count</label><label><input type="checkbox" checked={commentsOff} onChange={e=>setCommentsOff(e.target.checked)}/> Turn off comments</label></div>}
 {kind==='story'&&<div style={{display:'grid',gap:8}}><label>Story text<input maxLength={150} value={overlayText} onChange={e=>setOverlayText(e.target.value)}/></label><label>Text color<input type="color" value={overlayColor} onChange={e=>setOverlayColor(e.target.value)}/></label><label>Poll question<input maxLength={100} value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)}/></label><input aria-label="Poll option 1" maxLength={50} placeholder="Option 1" value={pollA} onChange={e=>setPollA(e.target.value)}/><input aria-label="Poll option 2" maxLength={50} placeholder="Option 2" value={pollB} onChange={e=>setPollB(e.target.value)}/></div>}
 {kind==='story'&&<label>Audience <select value={audience} onChange={e=>setAudience(e.target.value as 'all'|'close')}><option value="all">Everyone</option><option value="close">Close friends</option></select></label>}
 {error&&<p role="alert">{error}</p>}
 <div style={{display:'flex',gap:12}}><button onClick={()=>{if(!busy){items.forEach(i=>URL.revokeObjectURL(i.url));setKind(null);setItems([])}}}>Back</button><button className="cc-primary" disabled={busy||!canPublish({kind:kind!,items:items.map(i=>({type:i.file.type,status:i.error?'error':'done'})),caption})} onClick={()=>void publish()}>{busy?'Uploading and publishing…':'Share '+kind}</button>{busy&&<button onClick={()=>abort.current?.abort()}>Cancel upload</button>}</div>
 </>}
 </section></div>
}
