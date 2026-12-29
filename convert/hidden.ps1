param([string]$exe,[string]$dir,[switch]$hold,[string]$psf) # -hold: everything started here is in one job and ends with this script; no other Creo is touched. What Creo shows on its hidden screen is written to windows.txt, so a question or error there can be explained
Add-Type @'
using System;using System.Runtime.InteropServices;
public class HD{
[StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]public struct SI{public int cb;public string r;public string desk;public string title;public int x,y,xs,ys,xc,yc,fill,flags;public short show,cb2;public IntPtr r2,i,o,e;}
[StructLayout(LayoutKind.Sequential)]public struct PI{public IntPtr p,t;public int pid,tid;}
[DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]public static extern IntPtr CreateDesktop(string n,IntPtr d,IntPtr m,int f,uint a,IntPtr s);
[DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]public static extern bool CreateProcess(string a,string c,IntPtr p,IntPtr t,bool i,uint f,IntPtr e,string d,ref SI s,out PI o);
[DllImport("kernel32.dll",SetLastError=true)]public static extern IntPtr CreateJobObject(IntPtr a,string n);
[DllImport("kernel32.dll",SetLastError=true)]public static extern bool SetInformationJobObject(IntPtr j,int c,byte[] i,int l);
[DllImport("kernel32.dll",SetLastError=true)]public static extern bool AssignProcessToJobObject(IntPtr j,IntPtr p);
[DllImport("kernel32.dll")]public static extern uint ResumeThread(IntPtr t);
[DllImport("kernel32.dll")]public static extern bool TerminateProcess(IntPtr p,uint c);
public static IntPtr Job;static void Hold(PI o){Job=CreateJobObject(IntPtr.Zero,null);var b=new byte[144];BitConverter.GetBytes(0x2000).CopyTo(b,16);if(!SetInformationJobObject(Job,9,b,b.Length)||!AssignProcessToJobObject(Job,o.p)){int e=Marshal.GetLastWin32Error();TerminateProcess(o.p,1);throw new Exception("job "+e);}}
[DllImport("user32.dll")]static extern bool EnumDesktopWindows(IntPtr d,EW f,IntPtr p);[DllImport("user32.dll")]static extern bool EnumChildWindows(IntPtr w,EW f,IntPtr p);[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr w);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr w,System.Text.StringBuilder b,int n);delegate bool EW(IntPtr w,IntPtr p);static IntPtr Desk;
static string Text(IntPtr w){var b=new System.Text.StringBuilder(600);GetWindowText(w,b,600);return b.ToString().Replace("\r"," ").Replace("\n"," ").Trim();}
public static string[] Windows(){var l=new System.Collections.Generic.List<string>();EnumDesktopWindows(Desk,(w,p)=>{if(!IsWindowVisible(w))return true;var t=Text(w);if(t!="")l.Add("# "+t);EnumChildWindows(w,(c,q)=>{var u=Text(c);if(u!=""&&IsWindowVisible(c)&&!l.Contains("- "+u))l.Add("- "+u);return true;},IntPtr.Zero);return true;},IntPtr.Zero);return l.ToArray();}
public static int Run(string exe,string psf,string dir,bool hold){var h=CreateDesktop("CreoHidden",IntPtr.Zero,IntPtr.Zero,0,0x10000000,IntPtr.Zero);if(h==IntPtr.Zero)throw new Exception("desktop "+Marshal.GetLastWin32Error());Desk=h;
var s=new SI();s.cb=Marshal.SizeOf(typeof(SI));s.desk="WinSta0\\CreoHidden";PI o;if(!CreateProcess(null,"\""+exe+"\""+(string.IsNullOrEmpty(psf)?"":" \""+psf+"\""),IntPtr.Zero,IntPtr.Zero,false,0x08000004,IntPtr.Zero,dir,ref s,out o))throw new Exception("process "+Marshal.GetLastWin32Error());if(hold)Hold(o);ResumeThread(o.t);return o.pid;}}
'@
$p=[HD]::Run($exe,$psf,$dir,$hold); "started $p"
# keep the desktop alive until Creo has its own windows on it
if (!$hold) { Start-Sleep 15 }
if ($hold) { while ($true) { try { [IO.File]::WriteAllLines("$dir\windows.txt", [HD]::Windows()) } catch { }; Start-Sleep 2 } }
