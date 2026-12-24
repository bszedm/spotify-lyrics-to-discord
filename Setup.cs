using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Reflection;
using System.Drawing;
using System.Net;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Linq;

class Setup : Form {
 static bool hu=CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="hu";
 static string L(string en,string magyar){return hu?magyar:en;}
 static string Join(params string[] p){return Path.Combine(p);}
 static string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static string roaming=Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
 static string startup=Environment.GetFolderPath(Environment.SpecialFolder.Startup);
 static string home=Join(local,"Sorjel");
 static string cfg=Join(roaming,"spicetify");
 static string spice=Join(local,"spicetify");
 static string link=Join(startup,"Sorjel Auto.lnk");
 static string idFile=Join(home,"application-id.txt");
 static string node="node-v24.24.0-win-x64";
 const string nodeHash="97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc";
 const string spiceHash="c5a723d31eae529ba13f6922a7a027124238c7f3da7edd182a73eab03c447e9e";
 TextBox id=new TextBox(), log=new TextBox();
 Button install=new Button();
 CheckBox auto=new CheckBox();
 bool busy;
 static dynamic Shortcut(){dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));return shell.CreateShortcut(link);}
 Setup(){
   Text="Sorjel  •  Spotify Lyrics to Discord";ClientSize=new Size(570,475);
   Font=new Font("Segoe UI",10);AutoScaleMode=AutoScaleMode.Dpi;BackColor=Color.FromArgb(21,27,34);ForeColor=Color.White;
   FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
   Controls.Add(new Label{Text="Sorjel",Font=new Font("Segoe UI",23,FontStyle.Bold),ForeColor=Color.Aquamarine,Left=24,Top=15,Width=500,Height=50});
   Controls.Add(new Label{Text=L("Setup enables Lyrics Plus and Sorjel, restarts Spotify and shares tracks and lyrics on Discord. Missing desktop clients are installed via WinGet. Use only content you may share.","A telepítő engedélyezi a Lyrics Plust és a Sorjelt, újraindítja a Spotifyt, majd megosztja a zenét és a szöveget Discordon. A hiányzó klienseket a WinGet telepíti. Csak megosztható tartalmat használj."),Left=28,Top=72,Width=514,Height=84});
   var portal=new LinkLabel{Text=L("Get your Discord Application ID ↗","Saját Discord Application ID létrehozása ↗"),Left=28,Top=160,Width=510,Height=26,LinkColor=Color.Aquamarine};
   portal.Click+=(s,e)=>Process.Start("https://discord.com/developers/applications");Controls.Add(portal);
   id.SetBounds(30,189,505,32);id.MaxLength=20;Controls.Add(id);
   auto.SetBounds(29,226,510,32);auto.Text=L("Start with Windows and follow Spotify","Induljon a Windowszal, és kövesse a Spotifyt");auto.Checked=true;Controls.Add(auto);
   install.SetBounds(30,268,505,44);install.Text=L("Install / Update","Telepítés / frissítés");install.BackColor=Color.Aquamarine;install.ForeColor=Color.Black;install.FlatStyle=FlatStyle.Flat;Controls.Add(install);
   log.SetBounds(30,329,505,120);log.Multiline=true;log.ReadOnly=true;log.ScrollBars=ScrollBars.Vertical;log.BackColor=BackColor;log.ForeColor=ForeColor;Controls.Add(log);
   string saved=idFile;
   if(!File.Exists(saved)&&File.Exists(link))saved=Join(Path.GetDirectoryName((string)Shortcut().TargetPath),"application-id.txt");
   if(File.Exists(saved)&&new FileInfo(saved).Length<64){
     string value=File.ReadAllText(saved).Trim();if(Regex.IsMatch(value,"^[0-9]{17,20}$"))id.Text=value;
   }
   log.Text=L("Enter your numeric Application ID. Lyrics Plus auto-save is enabled by default.","Csak az Application ID számsora kell. A Lyrics Plus automatikus mentése alapból be van kapcsolva.");
   FormClosing+=(s,e)=>e.Cancel=busy;
   install.Click+=async(s,e)=>{
     string key=id.Text.Trim();bool run=auto.Checked;
     if(!Regex.IsMatch(key,"^[0-9]{17,20}$")){MessageBox.Show(L("Enter a 17–20 digit Application ID.","17–20 számjegyű Application ID szükséges."));return;}
     busy=true;install.Enabled=auto.Enabled=id.Enabled=false;log.Clear();
     try{await Task.Run(()=>Install(key,run));Report(L("Done. Select Stop in Spotify to pause sharing.","Elkészült. A Spotify Leállítás gombja szünetelteti a megosztást."));}
     catch(Exception ex){Report(ex.Message);MessageBox.Show(ex.Message,"Sorjel",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
     finally{busy=false;install.Enabled=auto.Enabled=id.Enabled=true;}
   };
 }
 void Report(string message){
   if(InvokeRequired){Invoke(new Action<string>(Report),message);return;}
   log.AppendText(message+Environment.NewLine);
 }
 static void Unpack(string file,string hash,string folder,bool runtime){
   using(var stream=File.OpenRead(file))using(var sha=SHA256.Create()){
     if(BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant()!=hash)
       throw new IOException(L("Download failed integrity check.","Hibás letöltés, az ellenőrzőösszeg eltér."));
   }
   using(var zip=ZipFile.OpenRead(file))foreach(var entry in zip.Entries){
     string name=entry.FullName;
     if(runtime){
       if(name!=node+"/node.exe"&&name!=node+"/LICENSE")continue;
       name=name.EndsWith(".exe")?"node.exe":"NODE-LICENSE.txt";
     }
     if(entry.Name.Length==0)continue;
     string target=Path.GetFullPath(Join(folder,name));
     if(!target.StartsWith(Path.GetFullPath(folder)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("ZIP path");
     Directory.CreateDirectory(Path.GetDirectoryName(target));entry.ExtractToFile(target,true);
   }
 }
 static void Fetch(string url,string hash,string dest,bool runtime){
   var tmp=Path.GetTempFileName();
   try{using(var wc=new WebClient()){wc.Headers["User-Agent"]="Sorjel-Setup";wc.DownloadFile(url,tmp);}Unpack(tmp,hash,dest,runtime);}
   finally{File.Delete(tmp);}
 }
 static void WritePayload(string dir){
   Directory.CreateDirectory(dir);
   Directory.CreateDirectory(Join(dir,"Lyrics"));
   foreach(string f in new[]{"SorjelAuto.exe","bridge.cjs","sorjel.js","start.cjs","Start.cmd","README.md","README.hu.md"}){
     using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream(f))
     using(var output=File.Create(Join(dir,f)))data.CopyTo(output);
   }
 }
 static void Run(string program,string args){
   var info=new ProcessStartInfo(program,args){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
   if(Path.GetFileName(program)=="spicetify.exe")info.EnvironmentVariables["SPICETIFY_CONFIG"]=cfg;
   using(var p=Process.Start(info)){
     var stdout=p.StandardOutput.ReadToEndAsync();var stderr=p.StandardError.ReadToEndAsync();
     if(!p.WaitForExit(600000))throw new IOException("Timeout: "+program);
     string output=stdout.Result+stderr.Result;
     if(p.ExitCode!=0||Regex.IsMatch(output,@"(?im)^\s*(error|fatal)\s"))
       throw new IOException(Path.GetFileName(program)+" "+args+Environment.NewLine+output.Substring(Math.Max(0,output.Length-650)));
   }
 }
 void Client(string name){
   Report("WinGet • "+name);
   string winget=Join(local,"Microsoft","WindowsApps","winget.exe");
   if(!File.Exists(winget))throw new IOException(L("Install the desktop client and retry: ","Telepítsd az asztali klienst, majd próbáld újra: ")+name);
   Run(winget,"install -e --id "+name+" --source winget --silent --disable-interactivity");
 }
 void Install(string key,bool automatic){
   if(!Environment.Is64BitOperatingSystem)throw new IOException("Windows x64 required");
   if(!File.Exists(Join(roaming,"Spotify","Spotify.exe"))&&!Process.GetProcessesByName("Spotify").Any())Client("Spotify.Spotify");
   if(!File.Exists(Join(roaming,"Spotify","prefs"))){
     if(File.Exists(Join(roaming,"Spotify","Spotify.exe")))Process.Start(Join(roaming,"Spotify","Spotify.exe"));
     Invoke(new Action(()=>MessageBox.Show(this,L("Sign in to Spotify and close it once, then press OK.","Jelentkezz be a Spotifyba, majd zárd be és nyomj OK-t."))));
     if(!File.Exists(Join(roaming,"Spotify","prefs")))throw new IOException(L("Open Spotify and sign in first.","Először jelentkezz be a Spotifyba."));
   }
   if(!File.Exists(Join(local,"Discord","Update.exe"))&&!Process.GetProcessesByName("Discord").Any())Client("Discord.Discord");
   string cli=Join(spice,"spicetify.exe");
   if(!File.Exists(cli)){
     Report("Spicetify 2.46.7");
     Fetch("https://github.com/spicetify/cli/releases/download/v2.46.7/spicetify-2.46.7-windows-x64.zip",spiceHash,spice,false);
   }
   if(!File.Exists(Join(spice,"CustomApps","lyrics-plus","index.js"))&&!File.Exists(Join(cfg,"CustomApps","lyrics-plus","index.js")))
     throw new IOException(L("Update Spicetify to a build with Lyrics Plus.","Frissítsd a Spicetifyt Lyrics Plust tartalmazó verzióra."));
   string ext=Join(cfg,"Extensions","sorjel.js"),ini=Join(cfg,"config-xpui.ini");
   if(File.Exists(ext)&&!File.ReadAllText(ext).Contains("window.__sorjel"))throw new IOException("Another extension uses "+ext);
   string watcher=Join(home,"SorjelAuto.exe");
   if(File.Exists(link)&&!String.Equals((string)Shortcut().TargetPath,watcher,StringComparison.OrdinalIgnoreCase)){
     if(Process.GetProcessesByName("SorjelAuto").Length>0)throw new IOException(L("Exit the previous SorjelAuto.exe in Task Manager, then retry.","Zárd be a régi SorjelAuto.exe folyamatot a Feladatkezelőben, majd próbáld újra."));
     if((string)Invoke(new Func<string>(()=>MessageBox.Show(this,L("Replace the previous Sorjel startup shortcut and extension?","Lecserélhetjük a régi Sorjel indítóparancsikonját és bővítményét?"),"Sorjel",MessageBoxButtons.YesNo).ToString()))!="Yes")throw new OperationCanceledException();
   }
   Directory.CreateDirectory(home);
   var off=Join(home,"auto.off");
   if(File.Exists(watcher)){
     File.WriteAllText(off,"");
     System.Threading.Thread.Sleep(6500);
   }
   try{
     Report("Node.js 24.24.0 • SHA-256");
     Fetch("https://nodejs.org/dist/v24.24.0/"+node+".zip",nodeHash,home,true);
     WritePayload(home);
     Directory.CreateDirectory(Path.GetDirectoryName(ext));
     var bytes=new byte[32];using(var rng=RandomNumberGenerator.Create())rng.GetBytes(bytes);
     string pair=BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();
     var oldExt=File.Exists(ext)?File.ReadAllBytes(ext):null;
     var oldIni=File.Exists(ini)?File.ReadAllBytes(ini):null;
     try{
       Report("Spicetify • Lyrics Plus + Sorjel");
       File.WriteAllText(ext,File.ReadAllText(Join(home,"sorjel.js")).Replace("__PAIR__",pair));
       Run(cli,"config custom_apps lyrics-plus");
       if(!File.Exists(Join(cfg,"Backup","xpui.spa")))Run(cli,"backup");
       Run(cli,"config extensions sorjel.js");
       Run(cli,"apply");
       string configured=File.ReadAllText(ini);
       if(!Regex.IsMatch(configured,@"(?m)^custom_apps\s*=.*\blyrics-plus\b")||!Regex.IsMatch(configured,@"(?m)^extensions\s*=.*\bsorjel\.js\b"))
         throw new IOException("Spicetify config: "+ini);
     }catch{
       if(oldExt!=null)File.WriteAllBytes(ext,oldExt);else File.Delete(ext);
       if(oldIni!=null)File.WriteAllBytes(ini,oldIni);
       throw;
     }
     File.WriteAllText(Join(home,"pair.txt"),pair);
     File.WriteAllText(idFile,key);
     Invoke(new Action(()=>{
       if(automatic){
         Directory.CreateDirectory(startup);
         dynamic shortcut=Shortcut();shortcut.TargetPath=watcher;shortcut.WorkingDirectory=home;shortcut.Save();
       }else if(File.Exists(link))File.Delete(link);
     }));
   }finally{if(File.Exists(off))File.Delete(off);}
   Process.Start(watcher);
   Report(home);
 }
 [STAThread] static int Main(string[] args){
   ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
   try{
     if(args.Length==3&&args[0]=="--verify"){
       string dir=Join(Path.GetTempPath(),"SorjelTest-"+Guid.NewGuid().ToString("N"));
       WritePayload(dir);Unpack(args[1],nodeHash,dir,true);Unpack(args[2],spiceHash,Join(dir,"cli"),false);
       Run(Join(dir,"node.exe"),"--check \""+Join(dir,"bridge.cjs")+"\"");
       Run(Join(dir,"node.exe"),"--check \""+Join(dir,"sorjel.js")+"\"");
       return File.Exists(Join(dir,"cli","CustomApps","lyrics-plus","index.js"))?0:2;
     }
     Application.EnableVisualStyles();Application.Run(new Setup());return 0;
   }catch(Exception e){if(args.Length==0)MessageBox.Show(e.Message,"Sorjel");return 1;}
 }
}
