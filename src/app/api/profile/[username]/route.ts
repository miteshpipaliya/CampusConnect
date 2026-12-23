import {bvmMailbox,visibleTo} from '@/lib/student-email';
import {readLimit} from '@/lib/server/read-limit';
import {NextRequest,NextResponse,after} from 'next/server';
import {db} from '@/lib/server/services';
import {canViewAuthor,isBlockedEitherWay,canViewMany} from '@/lib/server/privacy';
import {isPrivateAccount} from '@/lib/core/privacy-rules';
import {hydrateAvatars} from '@/lib/server/avatar-hydration';
import {session,errorResponse,safeHeaders} from '@/lib/server/session';
import {profileContentKind} from '@/lib/core/profile-content-kind';
import {recordProfileVisit} from '@/lib/server/daily-stats';
export const runtime='nodejs';
import {routeTiming} from '@/lib/server/route-timing';
export async function GET(request:NextRequest,{params}:{params:Promise<{username:string}>}){return routeTiming('profile',()=>readRoute(request,{params}))}
async function readRoute(request:NextRequest,{params}:{params:Promise<{username:string}>}){
 const user=await session(request);if(!user)return errorResponse(401,'Sign in required');
 const limited=await readLimit(user.uid,'profile/[username]',120);if(limited)return limited;
 const {username}=await params;
 try{
  const store=db(),current=await store.collection('users').doc(user.uid).get();
  const self=username==='me'||username===current.data()?.handle;
  const target=self?current:await (async()=>{const handle=await store.collection('handles').doc(username.toLowerCase()).get();return handle.exists?store.collection('users').doc(handle.data()!.uid).get():null})();
  if(!target?.exists||target.data()?.deletedAt||await isBlockedEitherWay(user.uid,target.id))return errorResponse(404,'Profile not found');
  const d=target.data()!,allowed=await canViewAuthor(user.uid,target.id);
  if(!self)after(()=>recordProfileVisit(target.id,user.uid).catch(()=>{}));
  const {handle,name,bio='',relationshipStatus='',relationshipVisibility='me',avatarMediaId=null}=d;
  const [avatarMap,follow]=await Promise.all([
   hydrateAvatars([target.id],user.uid),
   store.collection('follows').doc(user.uid+'_'+target.id).get()
  ]);
  const avatarUrl=avatarMap[target.id]?.avatarUrl??null;
  const viewerRelation=self?'self':String(follow.data()?.status||'none');
  const stored=d.counters||{};
  // A bounded legacy fallback runs only when old counter fields are missing.
  const [fallbackPosts,fallbackFollowers,fallbackFollowing]=await Promise.all([
   Number.isFinite(Number(stored.posts))?Promise.resolve(null):store.collection('posts').where('authorUid','==',target.id).limit(1000).get(),
   Number.isFinite(Number(stored.followers))?Promise.resolve(null):store.collection('follows').where('followingUid','==',target.id).limit(1000).get(),
   Number.isFinite(Number(stored.following))?Promise.resolve(null):store.collection('follows').where('followerUid','==',target.id).limit(1000).get()
  ]);
  const counters={posts:fallbackPosts?fallbackPosts.docs.filter(x=>!x.data().deletedAt).length:Number(stored.posts||0),
   followers:fallbackFollowers?fallbackFollowers.docs.filter(x=>x.data().status==='active').length:Number(stored.followers||0),
   following:fallbackFollowing?fallbackFollowing.docs.filter(x=>x.data().status==='active').length:Number(stored.following||0),
   reposts:Number(stored.reposts||0)};
  // Email ownership is distinct from a verified person badge. Do not publish mailbox details.
  const verification=false,mailbox=self?bvmMailbox(user.email):null;
  const academics=allowed&&visibleTo(d.academicVisibility,self,viewerRelation==='active');
  const relationship=allowed&&visibleTo(relationshipVisibility,self,viewerRelation==='active');
  const profile={uid:target.id,handle,name,
   ...(academics?{branch:d.branch||mailbox?.branch||'',degree:d.degree||'',division:d.division||'',admissionYear:mailbox?.year??d.admissionYear??d.emailYear??null}:{}),
   ...(self?{bvmEmail:Boolean(mailbox)}:{}),bio:allowed?bio:'',avatarMediaId,avatarUrl,
   ...(relationship?{relationshipStatus}:{}),
   verified:verification};
  if(!allowed)return NextResponse.json({self:false,profile,verified:verification,viewerRelation,posts:[],tagged:[],reposts:[],highlights:[],private:isPrivateAccount(d),counters},{headers:safeHeaders});
  const [posts,reposts,stories,taggedDocs,closeFriend]=await Promise.all([
   store.collection('posts').where('authorUid','==',target.id).limit(80).get(),
   store.collection('reposts').where('ownerUid','==',target.id).limit(50).get(),
   store.collection('stories').where('authorUid','==',target.id).limit(30).get(),
   store.collection('posts').where('mentions','array-contains',String(handle||'').toLowerCase()).limit(40).get().catch(()=>null),
   store.collection('closeFriends').doc(target.id+'_'+user.uid).get()
  ]);
  const visiblePosts=posts.docs.filter(p=>!p.data().deletedAt&&!p.data().archived);
  const taggedCandidates=(taggedDocs?.docs||[]).filter(p=>!p.data().deletedAt&&!p.data().archived);
  const permitted=await canViewMany(user.uid,taggedCandidates.map(p=>String(p.data().authorUid||'')));
  const tagged=taggedCandidates.filter(p=>permitted.get(String(p.data().authorUid||'')));
  const allMediaIds=[...new Set([...visiblePosts,...tagged].map(p=>String(p.data().mediaId||'')).filter(Boolean))];
  const mediaDocs=allMediaIds.length?await store.getAll(...allMediaIds.map(id=>store.collection('media').doc(id))):[];
  const mediaType=new Map(mediaDocs.map(s=>[s.id,String(s.data()?.contentType||'')]));
  const describe=(p:FirebaseFirestore.QueryDocumentSnapshot)=>{
   const data=p.data(),mediaId=typeof data.mediaId==='string'?data.mediaId:null;
   return {id:p.id,type:profileContentKind(data,mediaId?mediaType.get(mediaId):undefined),views:Number(data.counters?.views||0),caption:String(data.caption||''),mediaId,contentType:mediaId?mediaType.get(mediaId)||null:null,
    authorHandle:String(data.authorHandle||''),pinned:data.pinned===true,createdAt:data.createdAt?.toMillis?.()??0};
  };
  const detailedPosts=visiblePosts.map(describe).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.createdAt-a.createdAt);
  const detailedTagged=tagged.map(describe).sort((a,b)=>b.createdAt-a.createdAt);
  const repostIds=[...new Set(reposts.docs.map(doc=>doc.data().postId).filter((id):id is string=>typeof id==='string'&&id.length>0&&!id.includes('/')))];
  const repostPosts=repostIds.length?await store.getAll(...repostIds.map(id=>store.collection('posts').doc(id))):[];
  const repostById=new Map(repostPosts.map(p=>[p.id,p]));
  const repostVisibility=await canViewMany(user.uid,repostPosts.filter(p=>p.exists&&!p.data()?.deletedAt&&!p.data()?.archived).map(p=>String(p.data()?.authorUid||'')));
  const visibleReposts=reposts.docs.map(doc=>{const p=repostById.get(String(doc.data().postId||''));return p?.exists&&!p.data()?.deletedAt&&!p.data()?.archived&&repostVisibility.get(String(p.data()?.authorUid||''))?{id:doc.id,postId:p.id,caption:String(p.data()?.caption||''),mediaId:p.data()?.mediaId||null,authorHandle:p.data()?.authorHandle||''}:null});
  const highlights=stories.docs.filter(s=>s.data().highlight&&(s.data().audience!=='close'||self||closeFriend.exists))
   .map(s=>({id:s.id,mediaId:s.data().mediaId,caption:s.data().caption||'',active:(s.data().expiresAt?.toMillis?.()||0)>Date.now()}));
  return NextResponse.json({self,profile,verified:verification,viewerRelation,counters,posts:detailedPosts,tagged:detailedTagged,
   reposts:visibleReposts.filter(Boolean),highlights},{headers:safeHeaders});
 }catch(error){console.error('Profile read failed',error instanceof Error?error.name:'unknown');return errorResponse(503,'Profile unavailable')}
}
