; Instalador de Casa Leña para Windows 10 y 11 de 64 bits. Lo arma construir.ps1.
; Se instala solo para la persona que lo abre: no pide permisos de administrador.
[Setup]
AppId={{6B0E0B0C-6C0C-4F57-9E53-2D0C5A1E7A11}
AppName=Casa Leña
AppVersion=1.0.0
AppPublisher=View Point
DefaultDirName={localappdata}\CasaLena
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=salida
OutputBaseFilename=Instalar-Casa-Lena
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=Casa Leña

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[InstallDelete]
; Al actualizar se reemplaza el programa completo; los datos (carpeta datos) no se tocan.
Type: filesandordirs; Name: "{app}\programa"
Type: filesandordirs; Name: "{app}\postgres"

[Files]
Source: "armado\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{autodesktop}\Casa Leña"; Filename: "{app}\programa\node.exe"; Parameters: """{app}\programa\iniciar.js"""; WorkingDir: "{app}\programa"; IconFilename: "{app}\programa\casa-lena.ico"
Name: "{autoprograms}\Casa Leña"; Filename: "{app}\programa\node.exe"; Parameters: """{app}\programa\iniciar.js"""; WorkingDir: "{app}\programa"; IconFilename: "{app}\programa\casa-lena.ico"

[Run]
Filename: "{app}\programa\node.exe"; Parameters: """{app}\programa\iniciar.js"""; WorkingDir: "{app}\programa"; Description: "Abrir Casa Leña ahora"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "{app}\programa\node.exe"; Parameters: """{app}\programa\iniciar.js"" --cerrar"; Flags: runhidden; RunOnceId: "Cerrar"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\programa"
Type: filesandordirs; Name: "{app}\postgres"

[Code]
procedure CerrarSiEstaAbierta;
var
  Codigo: Integer;
begin
  if FileExists(ExpandConstant('{app}\programa\node.exe')) then
    Exec(ExpandConstant('{app}\programa\node.exe'), '"' + ExpandConstant('{app}\programa\iniciar.js') + '" --cerrar', '', SW_HIDE, ewWaitUntilTerminated, Codigo);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  CerrarSiEstaAbierta;
  Result := '';
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if (CurUninstallStep = usPostUninstall) and DirExists(ExpandConstant('{app}\datos')) then
    if SuppressibleMsgBox('¿Borrar también los datos de Casa Leña (platos, reservas, pedidos y fotos de este computador)?', mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) = IDYES then
      DelTree(ExpandConstant('{app}'), True, True, True);
end;
