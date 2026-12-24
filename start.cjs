'use strict';
const isHu=Intl.DateTimeFormat().resolvedOptions().locale.startsWith('hu');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
process.chdir(__dirname);
const target=path.join(process.env.APPDATA,'spicetify','Extensions','sorjel.js');
const cli=path.join(process.env.LOCALAPPDATA,'spicetify','spicetify.exe');
function run(file,...args){
  const result=spawnSync(file,args,{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error((isHu?'A folyamat leállt. Ellenőrizd a fenti üzenetet.':'Process stopped. Check the message above.'));
}
async function main(){
  console.log((isHu?'SORJEL  /  Lyrics Plus + Discord\n1  Telepítés vagy frissítés (Spotify újraindítás)\n2  Helyi előnézet\n3  Discord megosztás\n4  Eltávolítás (Spotify újraindítás)\n0  Kilépés':'SORJEL  /  Lyrics Plus + Discord\n1  Install or update (restarts Spotify)\n2  Local preview\n3  Share on Discord\n4  Uninstall (restarts Spotify)\n0  Exit'));
  let mode=(await rl.question((isHu?'Válassz: ':'Select: '))).trim();
  if(mode==='0')return;
  if(!/^[1-4]$/.test(mode))throw Error((isHu?'Válassz 0 és 4 között.':'Select 0 to 4.'));
  if(mode==='1'||mode==='4'){
    rl.close();
    if(!fs.existsSync(cli))throw Error((isHu?'Nem található: ':'Missing: ')+cli);
    const installed=fs.existsSync(target);
    if(installed&&!fs.readFileSync(target,'utf8').includes('window.__sorjel'))throw Error((isHu?'Másik sorjel.js van telepítve.':'Another sorjel.js is installed.'));
    if(mode==='4'){
      const link=path.join(process.env.APPDATA,'Microsoft/Windows/Start Menu/Programs/Startup/Sorjel Auto.lnk');
      if(fs.existsSync(link))fs.unlinkSync(link);
      fs.writeFileSync('auto.off','');
      if(!installed)throw Error((isHu?'Nincs telepítve.':'Not installed.'));
      run(cli,'config','extensions','sorjel.js-');
      run(cli,'apply');
      fs.unlinkSync(target);
      if(fs.existsSync('pair.txt'))fs.unlinkSync('pair.txt');
      return;
    }
    const key=require('node:crypto').randomBytes(32).toString('hex');
    const script=fs.readFileSync('sorjel.js','utf8').replace('__PAIR__',key);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync('pair.txt',key);
    fs.writeFileSync(target,script);
    run(cli,'config','extensions','sorjel.js');
    run(cli,'apply');
    mode='2';
  }
  if(!fs.existsSync('pair.txt'))throw Error((isHu?'Először telepítsd az 1-es ponttal.':'Install with option 1 first.'));
  const saved=fs.existsSync('application-id.txt')?fs.readFileSync('application-id.txt','utf8').trim():'';
  const id=mode==='3'?(saved||(await rl.question((isHu?'Saját Discord Application ID: ':'Your Discord Application ID: '))).trim()):'0';
  rl.close();
  if(mode==='3'&&!/^\d{17,20}$/.test(id))throw Error((isHu?'Hibás Application ID.':'Invalid Application ID.'));
  if(mode==='3'){
    if(!saved)fs.writeFileSync('application-id.txt',id);
    if(fs.existsSync('SorjelAuto.exe')&&!fs.existsSync('auto.off')){
      const child=require('node:child_process').spawn(path.resolve('SorjelAuto.exe'),[],{detached:true,stdio:'ignore',windowsHide:true});
      child.unref();console.log((isHu?'Automatikus mód. Indítsd el a Spotifyt és a Discordot.':'Automatic mode. Open Spotify and Discord.'));return;
    }
  }
  run(process.execPath,'bridge.cjs',id);
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>rl.close());
