' ============================================================
'  Bệnh viện Đa khoa Hòa Bình 3D - One-click launcher
'
'  Opens https://bvweb.pages.dev in Google Chrome with WebGL
'  hardware acceleration explicitly allowed (--ignore-gpu-blocklist).
'  Chrome uses the Intel/AMD/NVIDIA GPU when available and only
'  falls back to software rendering if no GPU can be used.
'
'  Usage:
'    wscript launch-3d.vbs                 -> opens the live site
'    wscript launch-3d.vbs "bvweb3d://open" -> same (called by the website popup)
' ============================================================
Option Explicit

Const LIVE_URL = "https://bvweb.pages.dev/"
Const PROFILE_NAME = "bvweb-chrome3d"

Dim shell, fso, env, url, arg
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set env = shell.Environment("PROCESS")

url = LIVE_URL
If WScript.Arguments.Count > 0 Then
  arg = Trim(WScript.Arguments(0))
  If LCase(Left(arg, 9)) = "bvweb3d:" Then
    url = LIVE_URL
  ElseIf Left(arg, 4) = "http" Then
    url = arg
  End If
End If

' Locate chrome.exe (per-user install first, then machine-wide).
Dim chrome, candidates, i
candidates = Array( _
  env("LOCALAPPDATA") & "\Google\Chrome\Application\chrome.exe", _
  env("ProgramFiles") & "\Google\Chrome\Application\chrome.exe", _
  env("ProgramFiles(x86)") & "\Google\Chrome\Application\chrome.exe" _
)
chrome = ""
For i = 0 To UBound(candidates)
  If fso.FileExists(candidates(i)) Then
    chrome = candidates(i)
    Exit For
  End If
Next

If chrome = "" Then
  MsgBox "Không tìm thấy Google Chrome trên máy này." & vbCrLf & _
         "Vui lòng mở trang bằng Chrome hoặc Edge và bật tăng tốc đồ họa trong Cài đặt.", _
         vbExclamation, "Bệnh viện Đa khoa Hòa Bình 3D"
  WScript.Quit 1
End If

Dim profileDir
profileDir = env("LOCALAPPDATA") & "\" & PROFILE_NAME

Dim args
args = "--user-data-dir=""" & profileDir & """" & _
       " --ignore-gpu-blocklist" & _
       " --enable-gpu-rasterization" & _
       " --enable-unsafe-swiftshader" & _
       " --no-first-run" & _
       " --no-default-browser-check" & _
       " --window-size=1600,960" & _
       " --new-window """ & url & """"

' 1 = show the Chrome window normally (wscript itself shows no console),
' False = do not wait for Chrome to exit.
shell.Run """" & chrome & """ " & args, 1, False
