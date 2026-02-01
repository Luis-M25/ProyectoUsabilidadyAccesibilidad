param(
  [string]$EnvFile = "${PSScriptRoot}\..\.env",
  [string]$Endpoint,
  [switch]$LanguageOnly,
  [switch]$FormRecognizerOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Import-DotEnv([string]$path) {
  if (-not (Test-Path -LiteralPath $path)) {
    throw "No se encontró .env en: $path"
  }

  Get-Content -LiteralPath $path | ForEach-Object {
    $line = $_.Trim()
    if ($line.Length -eq 0) { return }
    if ($line.StartsWith('#')) { return }

    $idx = $line.IndexOf('=')
    if ($idx -lt 1) {
      $idx = $line.IndexOf(':')
    }
    if ($idx -lt 1) { return }

    $name = $line.Substring(0, $idx).Trim()
    $value = $line.Substring($idx + 1).Trim()

    if ($value.StartsWith('"') -and $value.EndsWith('"') -and $value.Length -ge 2) {
      $value = $value.Substring(1, $value.Length - 2)
    }

    if ($name) {
      Set-Item -Path "Env:$name" -Value $value
    }
  }
}

function Get-EnvValue([string]$name) {
  return (Get-Item -Path "Env:$name" -ErrorAction SilentlyContinue).Value
}

function Require-Env([string]$name) {
  $val = Get-EnvValue $name
  if (-not $val -or $val.Trim().Length -eq 0 -or $val -like '__REPLACE_WITH_*') {
    throw "Falta configurar $name (revisa tu .env)"
  }
  return $val
}

function Invoke-AzureAiRequest([string]$method, [string]$uri, [object]$body = $null) {
  $key = Require-Env 'AZURE_AI_KEY'

  $headers = @{ 'Ocp-Apim-Subscription-Key' = $key }

  if ($null -eq $body) {
    return Invoke-RestMethod -Method $method -Uri $uri -Headers $headers
  }

  $json = $body | ConvertTo-Json -Depth 20
  return Invoke-RestMethod -Method $method -Uri $uri -Headers $headers -ContentType 'application/json' -Body $json
}

Import-DotEnv -path $EnvFile

# Compat: si tu .env tiene KEY_AZURE_IA:..., úsalo como AZURE_AI_KEY
if (-not (Get-EnvValue 'AZURE_AI_KEY')) {
  $legacyKey = Get-EnvValue 'KEY_AZURE_IA'
  if ($legacyKey) {
    Set-Item -Path 'Env:AZURE_AI_KEY' -Value $legacyKey
  }
}

# Endpoint puede venir por parámetro o por .env
if ($Endpoint) {
  Set-Item -Path 'Env:AZURE_AI_ENDPOINT' -Value $Endpoint
}

$endpoint = Get-EnvValue 'AZURE_AI_ENDPOINT'
if (-not $endpoint) {
  throw "Falta AZURE_AI_ENDPOINT. Ejemplo: AZURE_AI_ENDPOINT=https://traffic-recurs1.cognitiveservices.azure.com/ (o pásalo con -Endpoint)"
}
if (-not $endpoint.EndsWith('/')) { $endpoint = $endpoint + '/' }

if (-not $LanguageOnly -and -not $FormRecognizerOnly) {
  $LanguageOnly = $true
  $FormRecognizerOnly = $true
}

Write-Host "Usando endpoint: $endpoint" -ForegroundColor Cyan

$results = @()

if ($LanguageOnly) {
  try {
    $uri = "${endpoint}language/:analyze-text?api-version=2023-04-01"
    $body = @{ 
      kind = 'LanguageDetection'
      parameters = @{ modelVersion = 'latest' }
      analysisInput = @{ documents = @(@{ id = '1'; text = 'Hola mundo' }) }
    }

    $resp = Invoke-AzureAiRequest -method 'POST' -uri $uri -body $body
    $lang = $resp.results.documents[0].detectedLanguage.iso6391Name
    $results += "Language OK (detectó: $lang)"
  } catch {
    $results += "Language FAIL: $($_.Exception.Message)"
  }
}

if ($FormRecognizerOnly) {
  try {
    $uri = "${endpoint}formrecognizer/info?api-version=2023-07-31"
    $resp = Invoke-AzureAiRequest -method 'GET' -uri $uri
    $serviceName = $resp.serviceName
    if (-not $serviceName) { $serviceName = '(sin serviceName en respuesta)' }
    $results += "FormRecognizer OK (serviceName: $serviceName)"
  } catch {
    $results += "FormRecognizer FAIL: $($_.Exception.Message)"
  }
}

$results | ForEach-Object {
  if ($_ -like '* OK *') {
    Write-Host $_ -ForegroundColor Green
  } else {
    Write-Host $_ -ForegroundColor Yellow
  }
}

Write-Host "\nGuía rápida: 401=key incorrecta, 404=ruta no habilitada/endpoint mal, 403=bloqueo por red." -ForegroundColor DarkGray
