<#
.SYNOPSIS
  Шукає реальні заклади харчування поруч з житлом (готелем) через OpenStreetMap.

.DESCRIPTION
  1. Геокодує адресу житла (або центр міста) через Nominatim.
  2. Шукає ресторани, кафе, фастфуд у заданому радіусі через Overpass API.
  3. Повертає список, відсортований за відстанню, з кухнею, годинами роботи,
     сайтом і дієтичними позначками (vegan, vegetarian, gluten_free, halal, kosher).

  Без API-ключів. Працює у Windows PowerShell 5.1 і PowerShell 7+.
  Дотримуйтесь правил сервісів: не частіше 1 запиту на секунду до Nominatim.

.EXAMPLE
  .\find-places.ps1 -City "Warszawa" -Address "Aleje Jerozolimskie 65/79"
.EXAMPLE
  .\find-places.ps1 -City "Kraków" -Radius 600 -Types restaurant -Diet vegan -Format table
.EXAMPLE
  .\find-places.ps1 -Lat 52.2297 -Lon 21.0122 -OutFile places.json
#>
[CmdletBinding()]
param(
    [string]$City,
    [string]$Address,
    [double]$Lat = [double]::NaN,
    [double]$Lon = [double]::NaN,
    [int]$Radius = 800,
    [ValidateSet('restaurant', 'cafe', 'fast_food', 'food_court', 'bar', 'pub')]
    [string[]]$Types = @('restaurant', 'cafe', 'fast_food'),
    [ValidateSet('vegan', 'vegetarian', 'gluten_free', 'halal', 'kosher', 'lactose_free')]
    [string[]]$Diet = @(),
    [switch]$StrictDiet,
    [int]$Limit = 20,
    [ValidateSet('json', 'table')]
    [string]$Format = 'json',
    [string]$OutFile
)

$ErrorActionPreference = 'Stop'
$UserAgent = 'TripOrganizer-trip-dining/1.0'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Invoke-Utf8Json {
    param([string]$Uri, [string]$Method = 'GET', [string]$Body)
    $p = @{ Uri = $Uri; Method = $Method; UserAgent = $UserAgent; UseBasicParsing = $true; TimeoutSec = 60 }
    if ($Body) { $p.Body = $Body; $p.ContentType = 'application/x-www-form-urlencoded; charset=utf-8' }
    $resp = Invoke-WebRequest @p
    $reader = New-Object System.IO.StreamReader($resp.RawContentStream, [System.Text.Encoding]::UTF8)
    return ($reader.ReadToEnd() | ConvertFrom-Json)
}

function Get-DistanceMeters([double]$lat1, [double]$lon1, [double]$lat2, [double]$lon2) {
    $r = 6371000.0
    $dLat = ($lat2 - $lat1) * [Math]::PI / 180
    $dLon = ($lon2 - $lon1) * [Math]::PI / 180
    $a = [Math]::Sin($dLat / 2) * [Math]::Sin($dLat / 2) +
         [Math]::Cos($lat1 * [Math]::PI / 180) * [Math]::Cos($lat2 * [Math]::PI / 180) *
         [Math]::Sin($dLon / 2) * [Math]::Sin($dLon / 2)
    return [int][Math]::Round($r * 2 * [Math]::Atan2([Math]::Sqrt($a), [Math]::Sqrt(1 - $a)))
}

function Get-Tag($tags, [string]$name) {
    $prop = $tags.PSObject.Properties[$name]
    if ($prop) { return [string]$prop.Value } else { return $null }
}

# --- 1. Координати житла ---
$anchorLabel = $null
if ([double]::IsNaN($Lat) -or [double]::IsNaN($Lon)) {
    if (-not $City -and -not $Address) { throw 'Вкажіть -City і/або -Address, або -Lat і -Lon.' }
    $query = (@($Address, $City) | Where-Object { $_ }) -join ', '
    $geo = Invoke-Utf8Json -Uri ("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + [uri]::EscapeDataString($query))
    if (-not $geo -or @($geo).Count -eq 0) {
        if ($Address -and $City) {
            Write-Warning "Адресу не знайдено, шукаю від центру міста: $City"
            Start-Sleep -Seconds 1
            $geo = Invoke-Utf8Json -Uri ("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + [uri]::EscapeDataString($City))
        }
        if (-not $geo -or @($geo).Count -eq 0) { throw "Не вдалося знайти координати для: $query" }
    }
    $g = @($geo)[0]
    $Lat = [double]::Parse($g.lat, [Globalization.CultureInfo]::InvariantCulture)
    $Lon = [double]::Parse($g.lon, [Globalization.CultureInfo]::InvariantCulture)
    $anchorLabel = $g.display_name
}

# --- 2. Пошук закладів через Overpass ---
$inv = [Globalization.CultureInfo]::InvariantCulture
$latS = $Lat.ToString($inv); $lonS = $Lon.ToString($inv)
$typesRe = ($Types -join '|')
$overpass = "[out:json][timeout:30];nwr[""amenity""~""^($typesRe)$""][""name""](around:$Radius,$latS,$lonS);out center tags;"

$data = $null
foreach ($endpoint in @('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter')) {
    try {
        $data = Invoke-Utf8Json -Uri $endpoint -Method POST -Body ('data=' + [uri]::EscapeDataString($overpass))
        break
    } catch {
        Write-Warning "Overpass ($endpoint) недоступний: $($_.Exception.Message)"
    }
}
if (-not $data) { throw 'Сервіси Overpass недоступні. Спробуйте пізніше.' }

# --- 3. Обробка результатів ---
$dietKeys = 'vegan', 'vegetarian', 'gluten_free', 'halal', 'kosher', 'lactose_free'
$places = foreach ($el in $data.elements) {
    $t = $el.tags
    if ($el.PSObject.Properties['lat']) { $pLat = [double]$el.lat; $pLon = [double]$el.lon }
    elseif ($el.PSObject.Properties['center']) { $pLat = [double]$el.center.lat; $pLon = [double]$el.center.lon }
    else { continue }

    $dietInfo = [ordered]@{}
    foreach ($k in $dietKeys) {
        $v = Get-Tag $t "diet:$k"
        if ($v) { $dietInfo[$k] = $v }
    }

    $matched = @($Diet | Where-Object { $dietInfo.Contains($_) -and $dietInfo[$_] -in @('yes', 'only') })
    if ($StrictDiet -and $Diet.Count -gt 0 -and $matched.Count -lt $Diet.Count) { continue }

    $street = Get-Tag $t 'addr:street'; $house = Get-Tag $t 'addr:housenumber'
    $addr = (@($street, $house) | Where-Object { $_ }) -join ' '
    $dist = Get-DistanceMeters $Lat $Lon $pLat $pLon

    [pscustomobject][ordered]@{
        name                = Get-Tag $t 'name'
        type                = Get-Tag $t 'amenity'
        cuisine             = Get-Tag $t 'cuisine'
        address             = $(if ($addr) { $addr } else { $null })
        distance_m          = $dist
        walk_minutes        = [int][Math]::Ceiling($dist / 80.0)
        opening_hours       = Get-Tag $t 'opening_hours'
        website             = $(if (Get-Tag $t 'website') { Get-Tag $t 'website' } else { Get-Tag $t 'contact:website' })
        phone               = $(if (Get-Tag $t 'phone') { Get-Tag $t 'phone' } else { Get-Tag $t 'contact:phone' })
        diet                = $dietInfo
        diet_match          = $matched
        wheelchair          = Get-Tag $t 'wheelchair'
        lat                 = [Math]::Round($pLat, 6)
        lon                 = [Math]::Round($pLon, 6)
        source              = "https://www.openstreetmap.org/$($el.type)/$($el.id)"
        verified            = $true
    }
}

# Спершу ті, що збігаються з дієтою, потім за відстанню
$places = @($places | Sort-Object @{ Expression = { $_.diet_match.Count }; Descending = $true }, distance_m | Select-Object -First $Limit)

$result = [pscustomobject][ordered]@{
    anchor = [pscustomobject][ordered]@{ query = (@($Address, $City) | Where-Object { $_ }) -join ', '; resolved = $anchorLabel; lat = $Lat; lon = $Lon }
    radius_m = $Radius
    types = $Types
    diet_requested = $Diet
    count = $places.Count
    places = $places
    note = 'Дані OpenStreetMap: заклад існує на мапі, але години, меню й ціни треба перевірити на сайті закладу. Відсутність дієтичної позначки не означає, що опцій немає.'
}

if ($Format -eq 'table') {
    $places | Format-Table name, type, cuisine, distance_m, walk_minutes, @{ n = 'diet'; e = { $d = $_.diet; ($d.Keys | ForEach-Object { "$_=$($d[$_])" }) -join ',' } }, opening_hours -AutoSize | Out-String -Width 220
} else {
    $json = $result | ConvertTo-Json -Depth 6
    if ($OutFile) {
        [System.IO.File]::WriteAllText($OutFile, $json, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host "Збережено $($places.Count) закладів у $OutFile"
    } else {
        $json
    }
}
