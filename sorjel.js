(() => {
  const isHu=window.navigator?.language?.startsWith('hu');
  if (window.__sorjel) return;
  window.__sorjel = true;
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
  let savedUri='',rows=[],checked=0;
  let forecast=null;
  function background(id,pos){
    forecast=null;
    if(!id||!Number.isFinite(pos))return '';
    try{
      const store=window.localStorage;
      if(!store)return '';
      if(savedUri!==id||Date.now()-checked>5000){
        checked=Date.now();savedUri=id;rows=[];
        const song=JSON.parse(store.getItem('lyrics-plus:local-lyrics')||'{}')?.[id];
        const list=song?.synced?.length?song.synced:song?.karaoke;
        if(Array.isArray(list))rows=list.filter(r=>Number.isFinite(r?.startTime)).sort((a,b)=>a.startTime-b.startTime);
      }
      const at=pos+(Number(store.getItem('lyrics-plus:visual:global-delay'))||0)+(Number(store.getItem('lyrics-delay:'+id))||0);
      let a=0,b=rows.length;
      while(a<b){const mid=(a+b)>>1;if(rows[mid].startTime<=at)a=mid+1;else b=mid}
      const row=rows[a-1];
      const read=r=>typeof r?.text==='string'?r.text.trim():Array.isArray(r?.text)?r.text.map(w=>w?.word||'').join('').trim():'';
      const next=rows[a];
      if(next&&next.startTime-at<=20200){
        const [line,tail]=wrap(read(next));
        forecast={line,tail,starts:rows.slice(a,a+32).map(r=>Math.round(r.startTime-at)).filter(t=>t>0&&t<=20200)};
      }
      if(!row||(row.endTime>row.startTime&&at>=row.endTime))return '';
      return read(row);
    }catch{return ''}
  }
  function current(){
    const lines=[...document.querySelectorAll(selector)].filter(x=>x.getClientRects().length);
    return lines.length===1 ? lines[0].innerText.trim().split('\n')[0] : '';
  }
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
        window.localStorage?.removeItem('sorjel.paused');composer=input.value.trim();uri=item.uri;btn.textContent=(isHu?'Sorjel · Leállítás':'Sorjel · Stop');
      }
      Spicetify.PopupModal.hide();
    };
    box.append(label,input,ok);Spicetify.PopupModal.display({title:'Sorjel · Discord',content:box});
  };
  setInterval(async()=>{
    if(pending||(!uri&&!clear))return;
    const p=window.Spicetify?.Player, item=p?.data?.item;
    const track=/^spotify:track:[A-Za-z0-9]{22}$/.test(item?.uri);
    const changed=uri&&track&&item.uri!==uri;
    if(changed){uri=item.uri;composer=typeof item.metadata?.composer==='string'?item.metadata.composer:'';}
    let data=null;
    if(uri&&track&&p.isPlaying()){
      const m=item.metadata||{};
      const position=p.getProgress?.();
      const [line,tail]=wrap(background(item.uri,position+1000)||(!changed?current():''));
      data={title:m.title||item.name,artist:m.artist_name||item.artists?.map(a=>a.name).join(', '),
        album:m.album_title||item.album?.name,cover:m.image_url||m.image_xlarge_url||item.album?.images?.[0]?.url,
        composer,line,tail,position,forecast,duration:p.getDuration?.()??item.duration?.milliseconds};
    }
    const body=JSON.stringify(data);
    const signature=JSON.stringify(data&&{...data,position:undefined,forecast:forecast&&[forecast.line,forecast.tail,Math.round(data.position+forecast.starts[0])]});
    if(!clear&&signature===last&&Date.now()-since<1200)return;
    pending=true;clear=false;
    try{
      const res=await fetch('http://127.0.0.1:38764/'+ '__PAIR__',{
        method:'POST',body,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(2000)});
      if(!res.ok)throw Error();
      last=signature;since=Date.now();
    }catch{clear=false;await new Promise(resolve=>setTimeout(resolve,3000))}
    finally{pending=false}
  },100);
})();

