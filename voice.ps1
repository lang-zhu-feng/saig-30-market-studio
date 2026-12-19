$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$zh=[System.Globalization.CultureInfo]::GetCultureInfo('zh-CN')
$engine=[System.Speech.Recognition.SpeechRecognitionEngine]::new($zh)
$stream=[IO.MemoryStream]::new([Convert]::FromBase64String([Console]::In.ReadToEnd()))
try {
 $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
 $engine.SetInputToWaveStream($stream)
 $result=$engine.Recognize([TimeSpan]::FromSeconds(7))
 if($result){
  [Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($result.Text))+'|'+$result.Confidence.ToString([System.Globalization.CultureInfo]::InvariantCulture))
 }
} finally {
 $engine.Dispose()
 $stream.Dispose()
}


