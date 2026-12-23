'use client';
import {SafeImg} from '@/components/safe-img';
import {useEffect,useRef,useState} from 'react';
import {useInfiniteQuery,useQueryClient} from '@tanstack/react-query';
import Link from 'next/link';
import {Heart,MessageCircle,Repeat2,Send,Bookmark,Play,ChevronLeft,ChevronRight} from 'lucide-react';
import {VolumeControl} from '../volume-control';
import {retryNativeVideo,playWithSound} from '@/lib/client/play-with-sound';
import {Avatar} from '../avatar';
import {PostActions} from '../post-actions';
import {ChatShareSheet} from '../chat/chat-share-sheet';
import {useShellUid} from '../shell-session';
import {userKey} from '@/lib/queries';
import {feedMediaFrame,formatCount,relativeTime} from '@/lib/core/feed-presentation';
type Media={mediaId:string;url?:string|null;alt?:string;contentType?:string;width?:number|null;height?:number|null};
type Post={id:string;caption:string;authorUid:string;authorHandle:string;avatarUrl:string|null;media?:Media[];mediaId:string|null;mediaUrl:string|null;type?:string;createdAt:number;isMine:boolean;verified?:boolean;followStatus:string;liked:boolean;saved:boolean;reposted?:boolean;likes:number;comments:number;reposts:number;shares:number;hideLikeCount?:boolean;commentsOff?:boolean;pinned?:boolean;location?:string|null;width?:number|null;height?:number|null};
type Page={posts:Post[];nextCursor:string|null};
async function json<T>(url:string,signal?:AbortSignal,body?:object,method='POST'):Promise<T>{const r=await fetch(url,{cache:'no-store',...(signal?{signal}:{}),...(body?{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d as T}
function FeedMedia({post,onLike,header}:{post:Post;onLike:()=>void;header:React.ReactNode}){
 const [index,setIndex]=useState(0),[size,setSize]=useState<{w:number;h:number}|null>(null),[volume,setVolume]=useState(1),[playing,setPlaying]=useState(false);
 const manualStop=useRef<(()=>void)|null>(null);
 const player=useRef<HTMLVideoElement>(null),frame=useRef<HTMLDivElement>(null),backdrop=useRef<HTMLCanvasElement>(null),start=useRef<number|null>(null);
 const items=post.media?.length?post.media:post.mediaId?[{mediaId:post.mediaId,url:post.mediaUrl,contentType:post.type==='reel'?'video/mp4':'',width:post.width??null,height:post.height??null}]:[];
 const item=items[index],video=Boolean(item?.contentType?.startsWith('video/')),src=item?.url||(item?'/api/media?id='+encodeURIComponent(item.mediaId):'');
 const presentation=feedMediaFrame(size?.w??item?.width??1,size?.h??item?.height??1),ratio=presentation.ratio;
 useEffect(()=>{setSize(null)},[src]);
 useEffect(()=>{if(!video||presentation.mode!=='blur-contain')return;let token=0;const paint=()=>{const v=player.current,c=backdrop.current;if(v&&c&&v.readyState>=2&&!v.paused)c.getContext('2d')?.drawImage(v,0,0,c.width,c.height);token=requestAnimationFrame(paint)};token=requestAnimationFrame(paint);return()=>cancelAnimationFrame(token)},[video,src,presentation.mode]);
 useEffect(()=>{const v=player.current;if(!v)return;let visible=false;let stop:(()=>void)|undefined;const update=()=>{stop?.();manualStop.current?.();manualStop.current=null;stop=undefined;if(visible&&!document.hidden)stop=playWithSound(v,volume);else v.pause()};const observer=new IntersectionObserver(es=>{visible=(es[0]?.intersectionRatio??0)>=.6;update()},{threshold:[0,.6,1]});observer.observe(v);document.addEventListener('visibilitychange',update);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);stop?.();manualStop.current?.();manualStop.current=null;v.pause()}},[src,volume]);
 return <>{!video&&header}{item&&<div className="cc-feed-media" ref={frame} style={{aspectRatio:ratio}} tabIndex={0} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setIndex(i=>Math.max(0,Math.min(items.length-1,i+(e.key==='ArrowLeft'?-1:1))))}}} onPointerDown={e=>{if(e.pointerType==='touch')start.current=e.clientX}} onPointerCancel={()=>{start.current=null}} onPointerUp={e=>{const x=start.current;start.current=null;if(x!==null&&Math.abs(e.clientX-x)>45)setIndex(i=>Math.max(0,Math.min(items.length-1,i+(e.clientX<x?1:-1))))}} onDoubleClick={onLike}>{video&&<div className="cc-feed-video-header">{header}</div>}{video?<>{presentation.mode==='blur-contain'&&<canvas className="cc-feed-blurred-backdrop" ref={backdrop} width={96} height={96} aria-hidden="true"/>}<video crossOrigin="anonymous" onError={e=>{retryNativeVideo(e.currentTarget)}} key={src} ref={player} src={src} playsInline loop preload="metadata" onLoadedMetadata={e=>setSize({w:e.currentTarget.videoWidth,h:e.currentTarget.videoHeight})} onPlay={()=>{document.querySelectorAll<HTMLVideoElement>('.cc-feed-media video').forEach(v=>{if(v!==player.current)v.pause()});setPlaying(true)}} onPause={()=>setPlaying(false)} onClick={()=>{const v=player.current;if(v){if(v.paused){manualStop.current?.();manualStop.current=playWithSound(v,volume)}else{manualStop.current?.();v.pause()}}}}/>{!playing&&<button className="cc-feed-play" aria-label="Play video" onClick={()=>{const v=player.current;if(v){manualStop.current?.();manualStop.current=playWithSound(v,volume)}}}><Play/></button>}<VolumeControl volume={volume} onChange={setVolume}/></>:/* signed URLs cannot use Next image optimization */ <SafeImg src={src} alt={item.alt||'Campus post'} loading="lazy" decoding="async" onLoad={e=>setSize({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}/>}
 {index>0&&<button className="cc-feed-prev" aria-label="Previous media" onClick={()=>setIndex(i=>i-1)}><ChevronLeft size={18}/></button>}{index<items.length-1&&<button className="cc-feed-next" aria-label="Next media" onClick={()=>setIndex(i=>i+1)}><ChevronRight size={18}/></button>}</div>}{items.length>1&&<div className="cc-feed-dots">{items.map((m,i)=><button key={m.mediaId} aria-label={'Media '+(i+1)} aria-current={i===index} onClick={()=>setIndex(i)}/>)}</div>}</>
}
function FeedPost({post:p,changed}:{post:Post;changed:()=>void}){
 const [post,setPost]=useState(p),[busy,setBusy]=useState(false),[error,setError]=useState(''),[share,setShare]=useState(false),[expanded,setExpanded]=useState(false),[text,setText]=useState('');
 useEffect(()=>setPost(p),[p]);
 async function act(kind:'like'|'save'|'repost'|'follow'|'comment'){if(busy)return;const old=post;setBusy(true);setError('');const id=encodeURIComponent(post.id);try{
 if(kind==='like'){setPost(v=>({...v,liked:!v.liked,likes:Math.max(0,v.likes+(v.liked?-1:1))}));await json('/api/posts/'+id+'/likes',undefined,{})}
 if(kind==='save'){setPost(v=>({...v,saved:!v.saved}));await json('/api/saves',undefined,{postId:post.id},post.saved?'DELETE':'POST')}
 if(kind==='repost'){setPost(v=>({...v,reposted:!v.reposted,reposts:Math.max(0,v.reposts+(v.reposted?-1:1))}));await json('/api/reposts',undefined,{postId:post.id})}
 if(kind==='follow'){setPost(v=>({...v,followStatus:'active'}));const r=await json<{status:string}>('/api/follow',undefined,{handle:post.authorHandle});setPost(v=>({...v,followStatus:r.status}))}
 if(kind==='comment'){setPost(v=>({...v,comments:v.comments+1}));await json('/api/posts/'+id+'/comments',undefined,{text:text.trim()});setText('')}
 }catch(e){setPost(old);setError(e instanceof Error?e.message:'Update failed')}finally{setBusy(false)}}
 const href='/posts/'+encodeURIComponent(post.id);
 const header=<header className="cc-feed-header"><Link href={'/profile/'+encodeURIComponent(post.authorHandle)}><Avatar user={{handle:post.authorHandle,avatarUrl:post.avatarUrl}} size={32}/></Link><div className="cc-feed-author"><Link href={'/profile/'+encodeURIComponent(post.authorHandle)}><b>{post.authorHandle}</b>{post.verified&&<span className="cc-feed-verified" aria-label="Verified"> ✓</span>}</Link> <small>· {relativeTime(post.createdAt)}</small><small className="cc-feed-subline">{post.location||(post.type==='reel'?'Original audio':!post.isMine&&post.followStatus==='none'?'Suggested for you':'')}</small></div>{!post.isMine&&post.followStatus==='none'&&<button className="cc-feed-follow" disabled={busy} onClick={()=>void act('follow')}>Follow</button>}<PostActions id={post.id} caption={post.caption} isMine={post.isMine} hideLikeCount={post.hideLikeCount??false} commentsOff={post.commentsOff??false} pinned={post.pinned??false} onChanged={changed}/></header>;
 return <article className="cc-feed-post"><FeedMedia post={post} header={header} onLike={()=>{if(!post.liked)void act('like')}}/><div className="cc-feed-actions"><button aria-label="Like" aria-pressed={post.liked} className={post.liked?'cc-feed-liked':''} disabled={busy} onClick={()=>void act('like')}><Heart fill={post.liked?'currentColor':'none'}/>{!post.hideLikeCount&&formatCount(post.likes)}</button><Link href={href} scroll={false} aria-label="Comments"><MessageCircle/>{formatCount(post.comments)}</Link><button aria-label="Repost" aria-pressed={Boolean(post.reposted)} disabled={busy} onClick={()=>void act('repost')}><Repeat2/>{formatCount(post.reposts)}</button><button aria-label="Share" onClick={()=>setShare(true)}><Send/>{formatCount(post.shares)}</button><button className="cc-feed-bookmark" aria-label="Save" aria-pressed={post.saved} disabled={busy} onClick={()=>void act('save')}><Bookmark fill={post.saved?'currentColor':'none'}/></button></div><div className="cc-feed-caption"><b>{post.authorHandle}</b> {(expanded?post.caption:post.caption.slice(0,110)).split(/([#@][\w.]+)/g).map((s,i)=>s.startsWith('#')?<Link key={i} href={'/explore/tags/'+encodeURIComponent(s.slice(1))}>{s}</Link>:s.startsWith('@')?<Link key={i} href={'/profile/'+encodeURIComponent(s.slice(1))}>{s}</Link>:s)}{post.caption.length>110&&<button onClick={()=>setExpanded(v=>!v)}>{expanded?' less':'… more'}</button>}</div>{post.comments>0&&<Link className="cc-feed-comment-link" href={href} scroll={false}>View all {post.comments} comments</Link>}{post.commentsOff?<small>Comments are turned off</small>:<form className="cc-feed-comment-box" onSubmit={e=>{e.preventDefault();if(text.trim())void act('comment')}}><input aria-label="Add a comment" placeholder="Add a comment…" value={text} maxLength={1000} onChange={e=>setText(e.target.value)}/>{text.trim()&&<button disabled={busy}>Post</button>}</form>}{error&&<p role="alert">{error}</p>}{share&&<ChatShareSheet postId={post.id} onClose={()=>setShare(false)} onShared={n=>setPost(v=>({...v,shares:v.shares+n}))}/>}</article>
}
export function FeedList({epoch=0}:{epoch?:number}){
 const uid=useShellUid();
 const [hasUpdates,setUpdates]=useState(false);
 const query=useInfiniteQuery({queryKey:userKey(uid,'home-feed',epoch),enabled:Boolean(uid),initialPageParam:'',queryFn:({pageParam,signal})=>json<Page>('/api/posts?limit=10'+(pageParam?'&cursor='+encodeURIComponent(pageParam):''),signal),getNextPageParam:last=>last.nextCursor||undefined});
 const end=useRef<HTMLDivElement>(null),client=useQueryClient(),{hasNextPage,isFetchingNextPage,fetchNextPage}=query;
 useEffect(()=>{const node=end.current;if(!node||!hasNextPage)return;const observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&!isFetchingNextPage)void fetchNextPage()},{rootMargin:'600px'});observer.observe(node);return()=>observer.disconnect()},[hasNextPage,isFetchingNextPage,fetchNextPage]);
 useEffect(()=>{
  const refresh=()=>{
   if(document.hidden||!navigator.onLine)return;
   // Do not jump to the top or reset an in-progress comment while someone is reading.
   if(window.scrollY>120||document.querySelector('.cc-feed-comment-box input:focus')||(client.getQueryData<{pages:Page[]}>(userKey(uid,'home-feed',epoch))?.pages.length??0)>1){
    setUpdates(true);
   }else void client.invalidateQueries({queryKey:userKey(uid,'home-feed',epoch)});
  };
  window.addEventListener('cc-feed-updated',refresh);
  window.addEventListener('online',refresh);
  return()=>{window.removeEventListener('cc-feed-updated',refresh);window.removeEventListener('online',refresh)};
 },[uid,client,epoch]);
 const posts=[...new Map((query.data?.pages.flatMap(p=>p.posts)||[]).map(p=>[p.id,p])).values()];
 return <div>{hasUpdates&&<button type="button" className="primary-button" style={{position:'sticky',top:68,zIndex:4,display:'block',margin:'8px auto'}} onClick={()=>{setUpdates(false);window.scrollTo({top:0});void client.resetQueries({queryKey:userKey(uid,'home-feed',epoch)})}}>Refresh feed</button>}{query.isPending&&<div className="cc-feed-skeleton" aria-label="Loading posts"/>}{query.isError&&<p role="alert">Feed unavailable <button onClick={()=>{void query.refetch()}}>Retry</button></p>}{posts.map(post=><FeedPost key={post.id} post={post} changed={()=>void client.invalidateQueries({queryKey:userKey(uid,'home-feed',epoch)})}/>)}<div ref={end} className="cc-feed-end">{isFetchingNextPage?'Loading more…':!hasNextPage&&posts.length?"You're all caught up":!query.isPending&&!posts.length?'No posts yet.':''}</div></div>
}
