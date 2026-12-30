(() => {
  const isHu=window.navigator?.language?.startsWith('hu');
  if (window.__sorjel) return;
  window.__sorjel = true;
  const defaultActivity=2;
  const modes=[
    [0,isHu?'Playing · Játszik':'Playing'],
    [2,isHu?'Listening · Hallgatja':'Listening'],
    [3,isHu?'Watching · Nézi':'Watching']
  ];
  let activityType=defaultActivity,modeMenu=null;
  try{
    const saved=window.localStorage?.getItem('sorjel.activityType');
    if(['0','2','3'].includes(saved))activityType=Number(saved);
  }catch{}
  let offset=0;
  try{offset=Math.max(-5000,Math.min(5000,Number(window.localStorage?.getItem('sorjel.offset'))||0))}catch{}
  function editOffset(){
    const box=document.createElement('div'),input=document.createElement('input'),ok=document.createElement('button');
    box.textContent=isHu?'Eltolás ms-ban (−5000 … 5000). Pozitív érték késleltet. ':'Offset in ms (−5000 … 5000). Positive delays lyrics. ';
    input.type='number';input.min='-5000';input.max='5000';input.value=String(offset);
    input.style.cssText='background:white;color:black;padding:8px;width:110px';
    ok.textContent=isHu?'Mentés':'Save';ok.style.cssText='margin:10px;padding:8px;cursor:pointer';
    ok.onclick=()=>{
      if(!input.value||!input.reportValidity())return;
      offset=Number(input.value);last='';
      try{window.localStorage.setItem('sorjel.offset',String(offset))}
      catch{Spicetify.showNotification(isHu?'Csak erre a munkamenetre érvényes.':'Applied for this session only.',true)}
      Spicetify.PopupModal.hide();
    };
    box.append(input,ok);
    Spicetify.PopupModal.display({title:isHu?'Sorjel · Szinkroneltolás':'Sorjel · Sync offset',content:box});
  }
  function registerModes(){
    const menu=window.Spicetify?.Menu;
    if(modeMenu||!menu?.Item||!menu?.SubMenu)return;
    const items=modes.map(([type,label])=>new menu.Item(label,activityType===type,()=>{
      activityType=type;
      try{window.localStorage?.setItem('sorjel.activityType',String(type))}catch{}
      items.forEach((entry,i)=>entry.setState(modes[i][0]===type));
      last='';
      Spicetify.showNotification?.('Sorjel · '+label);
    }));
    modeMenu=new menu.SubMenu(isHu?'Sorjel · Aktivitás típusa':'Sorjel · Activity type',items);
    modeMenu.register();
    new menu.Item(isHu?'Sorjel · Szinkroneltolás':'Sorjel · Sync offset',false,editOffset).register();
  }
  let uri='', composer='', pending=false, clear=false, last='', since=0;
  const btn=document.createElement('button');
  const ctx=document.createElement('canvas').getContext?.('2d');
  if(ctx)ctx.font='14px "Segoe UI", sans-serif';
  function wrap(text){
    const chars=[...text];
    let n=0,space=0,head='';
    for(const c of chars){
      if((ctx?ctx.measureText(head+c).width:(n+1)*7)>205)break;
      if(c===' ')space=n;
      head+=c;n++;
    }
    if(n===chars.length)return [text,''];
    const cut=space||n;
    return [chars.slice(0,cut).join('').trim(),chars.slice(cut).join('').trim()];
  }
  btn.style.cssText='position:fixed;right:24px;bottom:104px;z-index:9999;background:#112629;color:#88f5cb;border:1px solid #358f74;border-radius:22px;padding:9px 16px;font:600 13px Segoe UI;cursor:pointer';
  function stop(){
    if(uri) clear=true;
    uri=''; composer=''; btn.textContent=(isHu?'Sorjel · Megosztás':'Sorjel · Share');
  }
  stop();
  if(window.localStorage?.getItem('sorjel.paused')!=='yes'){uri='waiting';btn.textContent=(isHu?'Sorjel · Leállítás':'Sorjel · Stop')}
  document.body.appendChild(btn);
  const selector='.lyrics-lyricsContainer-SyncedLyricsPage .lyrics-lyricsContainer-LyricsLine-active:not(.lyrics-lyricsContainer-LyricsLine-hidden) p:first-of-type';
  let legacyRaw='',legacyData=null;
  let savedUri='',rows=[],checked=0;
  let forecast=null,sheet=[],revision=0,uploaded=-1,delay=0,anchor;
  const read=r=>typeof r?.text==='string'?r.text.trim():Array.isArray(r?.text)?r.text.map(w=>w?.word||'').join('').trim():'';
  function background(id,pos){
    forecast=null;
    if(!id||!Number.isFinite(pos))return '';
    try{
      const store=window.localStorage;
      if(!store)return '';
      if(savedUri!==id||Date.now()-checked>5000){
        checked=Date.now();savedUri=id;rows=[];
        const raw=store.getItem('lyrics-plus:local-lyrics')||'{}';
        if(raw!==legacyRaw){legacyData=JSON.parse(raw);legacyRaw=raw}
        const song=legacyData?.[id];
        const list=song?.synced?.length?song.synced:song?.karaoke;
        if(Array.isArray(list))rows=list.filter(r=>Number.isFinite(r?.startTime)).sort((a,b)=>a.startTime-b.startTime);
        const fresh=rows.map(r=>[r.startTime,read(r).slice(0,250),r.endTime]);
        if(JSON.stringify(fresh)!==JSON.stringify(sheet)){sheet=fresh;revision++}
      }
      delay=(Number(store.getItem('lyrics-plus:visual:global-delay'))||0)+(Number(store.getItem('lyrics-delay:'+id))||0);
      const at=pos+delay;
      let a=0,b=rows.length;
      while(a<b){const mid=(a+b)>>1;if(rows[mid].startTime<=at)a=mid+1;else b=mid}
      const row=rows[a-1];
      const next=rows[a];
      if(next&&next.startTime-at<=20200){
        const [line,tail]=wrap(read(next));
        forecast={line,tail,starts:rows.slice(a,a+32).map(r=>Math.round(r.startTime-at)).filter(t=>t>0&&t<=20200)};
      }
      if(!row||(row.endTime>row.startTime&&at>=row.endTime))return '';
      return read(row);
    }catch{if(sheet.length){sheet=[];revision++}return ''}
  }
  // Only inspect a rendered active line. Spotify may change its CSS classes.
  const nativeSelector='.SOT5gG00YqnGQ4uR7PwQ > .lyrics-lyricsContent-text, [data-testid="lyrics-line"][aria-current="true"] .lyrics-lyricsContent-text, .lyrics-lyricsContent-active > .lyrics-lyricsContent-text';
  let prev='',blocked='';
  function current(changed){
    if(changed){blocked=prev;prev=''}
    try{
      for(const query of [selector,nativeSelector]){
        const lines=[...document.querySelectorAll(query)].filter(x=>x.getClientRects().length);
        if(lines.length!==1)continue;
        const text=(lines[0].innerText||'').trim().split('\n')[0];
        if(!text||text===blocked||/^[♪♫🎵\s]+$/u.test(text))continue;
        if(changed)return '';
        blocked='';prev=text;return text;
      }
    }catch{}
    return '';
  }
  function readNumber(fn,fallback){
    try{const value=fn();if(Number.isFinite(value))return value}catch{}
    return Number.isFinite(Number(fallback))?Number(fallback):undefined;
  }
  let meta={};
  btn.onclick=()=>{
    if(uri){stop();window.localStorage?.setItem('sorjel.paused','yes');return}
    const item=window.Spicetify?.Player?.data?.item;
    if(!/^spotify:track:[A-Za-z0-9]{22}$/.test(item?.uri)){
      Spicetify.showNotification((isHu?'Indíts el egy Spotify-zeneszámot.':'Play a Spotify track.'));return;
    }
    const box=document.createElement('div'), label=document.createElement('p'), input=document.createElement('input'), ok=document.createElement('button');
    label.textContent=(isHu?'A mostani és a következő dalok címe, előadója, borítója, ideje és aktuális sora is megjelenik leállításig. A megadott szerző csak erre a dalra érvényes.':'Share the title, artist, artwork, playback time and current line for this and following tracks until stopped. Composer applies to this track only.');
    input.placeholder=(isHu?'Zeneszerző (opcionális)':'Composer (optional)');input.maxLength=80;
    input.value=typeof item.metadata?.composer==='string'?item.metadata.composer:'';
    input.style.cssText='width:100%;padding:10px;color:#121212;background:white;border-radius:6px;margin:12px 0';
    ok.textContent=(isHu?'Folyamatos megosztás':'Share continuously');ok.style.cssText=btn.style.cssText+';position:static';
    ok.onclick=()=>{
      if(Spicetify.Player.data?.item?.uri===item.uri){
        window.localStorage?.removeItem('sorjel.paused');meta={};composer=input.value.trim();uri=item.uri;btn.textContent=(isHu?'Sorjel · Leállítás':'Sorjel · Stop');
      }
      Spicetify.PopupModal.hide();
    };
    box.append(label,input,ok);Spicetify.PopupModal.display({title:'Sorjel · Discord',content:box});
  };
  // Send only lyrics to the paired loopback bridge; leave Lyrics Plus storage intact.
  const endpoint='http://127.0.0.1:38764/'+'__PAIR__';
  async function cacheRequest(action,id,song,summary){
    const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(10000),body:JSON.stringify({disk:action,id:id?.slice(14),song,...summary})});
    if(res.status===507)throw Error('full');
    if(!res.ok)throw Error('cache');
    return res.json();
  }
  let migration=null,cacheBusy=false;
  let importing=false,retryImport=0;
  async function migrate(store){
    if(importing||Date.now()<retryImport)return;
    importing=true;
    try{
      if(!migration){
        legacyRaw=store.getItem('lyrics-plus:local-lyrics')||'{}';
        legacyData=JSON.parse(legacyRaw);
        const entries=Object.entries(legacyData);
        migration={entries,index:0,verified:0};
      }
      const m=migration;
      while(m.index<m.entries.length){
        if(store.getItem('sorjel.autoCache')==='off')return;
        if(window.crypto?.subtle&&m.index%16===0){
          const entries=await Promise.all(m.entries.slice(m.index,m.index+16).map(async ([uri,song])=>{
            const bytes=new TextEncoder().encode(JSON.stringify(song));
            const digest=await window.crypto.subtle.digest('SHA-256',bytes);
            return {id:uri.slice(14),hash:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')};
          }));
          m.same=new Set((await cacheRequest('check',null,null,{entries})).same);
        }
        const [id,song]=m.entries[m.index];
        if(!/^spotify:track:[A-Za-z0-9]{22}$/.test(id)){m.index++;continue}
        const result=m.same?.has(id.slice(14))?{verified:true}:await cacheRequest('import',id,song);
        if(result.verified)m.verified++;
        m.index++;
      }
      if(m.entries.length){
        await cacheRequest('finish',null,null,{total:m.entries.length,verified:m.verified});
        if(m.verified!==m.entries.length)Spicetify.showNotification?.(
          (isHu?'Sorjel · Átmásolva: ':'Sorjel · Imported: ')+m.verified+'/'+m.entries.length,true);
      }
      migration={entries:[],index:0};
    }catch(error){
      if(!retryImport)Spicetify.showNotification?.(isHu?'Sorjel: az átmásolás szünetel, újrapróbálom.':'Sorjel: import paused, retrying.',true);
      retryImport=Date.now()+15000;
    }finally{importing=false}
  }
  async function showCache(){
    try{
      const {count,bytes,limit}=await cacheRequest('stats');
      Spicetify.showNotification((isHu?'Sorjel · Dalok: ':'Sorjel · Tracks: ')+count+' · '+(bytes/1e6).toFixed(2)+' / '+limit/1e6+' MB');
    }catch{Spicetify.showNotification(isHu?'A Sorjel nem érhető el.':'Sorjel unavailable.',true)}
  }
  let cacheTrack='',cacheDone=false,cacheNext=0,cacheMenu=null,cacheWarned=false;
  async function autoCache(id){
    if(cacheBusy)return;
    if(cacheTrack!==id){cacheTrack=id;cacheDone=false;cacheNext=0}
    if(Date.now()<cacheNext)return;
    cacheNext=Date.now()+750;
    try{
      const store=window.localStorage;
      if(!store)return;
      const enabled=store.getItem('sorjel.autoCache')!=='off';
      if(!cacheMenu&&window.Spicetify?.Menu?.Item){
        cacheMenu=new Spicetify.Menu.Item(isHu?'Sorjel · Automatikus dalszövegmentés':'Sorjel · Auto-save lyrics',enabled,self=>{
          const next=store.getItem('sorjel.autoCache')==='off';
          store.setItem('sorjel.autoCache',next?'on':'off');
          self.setState(next);
        });
        cacheMenu.register();
        new Spicetify.Menu.Item(isHu?'Sorjel · Gyorsítótár mérete':'Sorjel · Cache size',false,showCache).register();
      }
      if(!enabled)return;
      cacheBusy=true;
      if(!migration||migration.entries.length)void migrate(store);
      if(cacheDone||!/^spotify:track:[A-Za-z0-9]{22}$/.test(id))return;
      for(const root of document.querySelectorAll('.lyrics-lyricsContainer-LyricsContainer')){
        const key=Object.keys(root).find(k=>k.startsWith('__reactFiber$')||k.startsWith('__reactInternalInstance$'));
        let fiber=key&&root[key];
        for(let i=0;fiber&&i<64;i++,fiber=fiber.return){
          const owner=fiber.stateNode;
          if(typeof owner?.saveLocalLyrics!=='function'||typeof owner.lyricsSaved!=='function')continue;
          const state=owner.state;
          if(owner.currentTrackUri!==id||state?.uri!==id||state.loading||state.isLoading)break;
          if(state.isCached||owner.lyricsSaved(id)){cacheDone=true;return}
          const {synced,karaoke,unsynced}=state;
          const timed=list=>Array.isArray(list)&&list.some(r=>Number.isFinite(r?.startTime)&&read(r));
          if(!timed(synced)&&!timed(karaoke))break;
          if(Spicetify.Player.data?.item?.uri!==id)return;
          await cacheRequest('save',id,{synced,unsynced,karaoke});
          cacheDone=true;
          return;
        }
      }
    }catch(error){
      cacheNext=Date.now()+10000;
      if(!cacheWarned){
        cacheWarned=true;
        Spicetify.showNotification?.(error.message==='full'
          ?(isHu?'Sorjel: megtelt az 500 MB-os gyorsítótár.':'Sorjel: 500 MB cache full.')
          :(isHu?'Sorjel: a fájlmentés sikertelen, újrapróbálom.':'Sorjel: file save failed, retrying.'),true);
      }
    }finally{cacheBusy=false}
  }
  let bound=null;
  async function tick(){
    try{registerModes()}catch{}
    const p=window.Spicetify?.Player, item=p?.data?.item;
    autoCache(item?.uri);
    if(pending||(!uri&&!clear))return;
    if(p?.addEventListener&&p!==bound){
      bound=p;
      for(const event of ['songchange','onplaypause','onprogress'])p.addEventListener(event,tick);
    }
    if(uri&&!item?.uri)return;
    const track=/^spotify:track:[A-Za-z0-9]{22}$/.test(item?.uri);
    const changed=uri&&track&&item.uri!==uri;
    if(changed){uri=item.uri;meta={};savedUri='';sheet=[];revision++;delay=0;composer=typeof item.metadata?.composer==='string'?item.metadata.composer:'';}
    let data=null;
    if(uri&&track&&p.isPlaying()){
      const m=item.metadata||{};
      const position=readNumber(()=>p.getProgress());
      const duration=readNumber(()=>p.getDuration(),item.duration?.milliseconds??m.duration??item.duration);
      const cover=[m.image_url,m.image_xlarge_url,m.image_large_url,m.image_small_url,item.album?.images?.[0]?.url,item.images?.[0]?.url].find(v=>/^(spotify:image:|https:\/\/i\.scdn\.co\/image\/)[a-f0-9]{40}$/i.test(v));
      const artist=Array.isArray(item.artists)?item.artists.map(a=>a?.name).filter(Boolean).join(', '):'';
      meta={title:m.title||item.name||item.title||meta.title,artist:m.artist_name||artist||item.artist?.name||meta.artist,
        album:m.album_title||m.album_name||item.album?.name||meta.album,cover:cover||meta.cover};
      let line='',tail='';forecast=null;
      try{
        const visible=current(changed);
        const timed=background(item.uri,position+1000-offset);
        [line,tail]=wrap(timed||visible);
      }catch{forecast=null}
      data={...meta,composer,line,tail,position,forecast,duration,trackId:item.uri.slice(14),delay,offset,revision,activityType};
    }
    const signature=JSON.stringify(data&&{...data,position:undefined,forecast:forecast&&[forecast.line,forecast.tail,Math.round(data.position+forecast.starts[0])]});
    const origin=Date.now()-data?.position;
    if(!clear&&signature===last&&Date.now()-since<1200&&!(Math.abs(origin-anchor)>100))return;
    if(data&&uploaded!==revision)data.sheet=sheet;
    let body=JSON.stringify(data);
    // Keep metadata and the live line usable even for an oversized local file.
    if(data?.sheet?.length&&new Blob([body]).size>4194304){
      data.sheet=[];body=JSON.stringify(data);
    }
    pending=true;clear=false;
    try{
      const res=await fetch(endpoint,{
        method:'POST',body,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(2000)});
      if(res.status===409){uploaded=-1;last='';return}
      if(!res.ok)throw Error();
      uploaded=data?.revision??-1;anchor=origin;last=signature;since=Date.now();
    }catch{clear=false;await new Promise(resolve=>setTimeout(resolve,3000))}
    finally{pending=false}
  }
  setInterval(tick,100);
  document.addEventListener?.('visibilitychange',tick);
})();

