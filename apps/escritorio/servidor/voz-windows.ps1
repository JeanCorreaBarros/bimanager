# Voz rapida: usa las voces que ya trae Windows, asi que sirve en cualquier computador y sin internet.
# Entrada (stdin, JSON en UTF-8): salida, voz, textos. Sin textos, solo dice que voces en espanol hay.
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$l = New-Object IO.StreamReader ([Console]::OpenStandardInput()), (New-Object Text.UTF8Encoding $false); $d = $l.ReadToEnd() | ConvertFrom-Json
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$voces = @([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like 'es-*' })
if (-not $d.textos) { ConvertTo-Json -Compress @($voces | ForEach-Object { @{ nombre = $_.DisplayName; idioma = $_.Language } }); exit 0 }
$v = $voces | Where-Object { $_.DisplayName -eq $d.voz } | Select-Object -First 1; if (-not $v) { [Console]::Error.WriteLine('SIN_VOZ'); exit 3 }
$como = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer; $s.Voice = $v; try { $s.Options.SpeakingRate = 1.08 } catch {}
$i = 0
foreach ($t in $d.textos) {
  $tarea = $como.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($s.SynthesizeTextToStreamAsync([string]$t))); $tarea.Wait()
  $de = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($tarea.Result); $a = [IO.File]::Create((Join-Path $d.salida "$i.wav")); $de.CopyTo($a); $a.Close(); $de.Close(); $i++
}
