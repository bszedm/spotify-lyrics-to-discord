using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Text.RegularExpressions;
using System.Net.NetworkInformation;
using System.Linq;
class Watcher {
 static bool Running(string name){
   bool found=false;
   foreach(var p in Process.GetProcessesByName(name))using(p){
     try{if(p.SessionId==session)found=true;}catch(InvalidOperationException){}
   }
   return found;
 }
 static int session=Process.GetCurrentProcess().SessionId;
 static void Main(){
   Directory.SetCurrentDirectory(AppDomain.CurrentDomain.BaseDirectory);
   bool first;
   using(var gate=new Mutex(true,@"Local\Sorjel.AutoStart",out first)){
     if(!first)return;
     Process child=null;
     string node=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"node.exe");
     if(!File.Exists(node))node=Environment.ExpandEnvironmentVariables(@"%ProgramFiles%\nodejs\node.exe");
     if(!File.Exists(node))return;
     for(;;Thread.Sleep(3000)){
       try{
         bool enabled=File.Exists("application-id.txt") && File.Exists("pair.txt") && !File.Exists("auto.off");
         bool active=enabled && Running("Spotify") && (Running("Discord")||Running("DiscordPTB")||Running("DiscordCanary"));
         if(child!=null && child.HasExited){child.Dispose();child=null;Thread.Sleep(3000);continue;}
         if(!active){
           if(child!=null){child.Kill();child.Dispose();child=null;}
           if(!enabled)return;
           continue;
         }
         if(child!=null || IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners().Any(x=>x.Port==38764))continue;
         string id=File.ReadAllText("application-id.txt").Trim();
         if(!Regex.IsMatch(id,@"^[0-9]{17,20}$"))return;
         child=Process.Start(new ProcessStartInfo(node,"bridge.cjs "+id){UseShellExecute=false,CreateNoWindow=true});
       }catch(Exception){Thread.Sleep(5000);}
     }
   }
 }
}
