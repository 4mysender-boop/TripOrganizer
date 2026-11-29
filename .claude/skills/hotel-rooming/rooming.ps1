<#
  Підбір готелів і розселення учасників відрядження.
  Дії: rank, allocate, show, validate, move, swap, add, remove
  Формати JSON описані в SKILL.md.
#>
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('rank', 'allocate', 'show', 'validate', 'move', 'swap', 'add', 'remove')]
    [string]$Action,
    [string]$InputFile,   # запит (rank, allocate)
    [string]$PlanFile,    # план розселення (усі дії, крім rank)
    [string]$Person,
    [string]$With,        # друга людина для swap
    [string]$ToRoom,      # номер кімнати плану, напр. R2
    [string]$Hotel,       # готель, якщо потрібна нова кімната
    [string]$RoomType,    # тип нової кімнати
    [string]$Gender,      # для add: 'ч' або 'ж'
    [switch]$Force        # дозволити змішане заселення (напр. подружжя)
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# ---------- допоміжні ----------
function Read-Json($path) {
    if (-not $path) { throw "Не вказано файл JSON." }
    Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json
}

function Save-Json($obj, $path) {
    if (-not $path) { throw "Не вказано -PlanFile." }
    $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($path)
    [System.IO.File]::WriteAllText($full, ($obj | ConvertTo-Json -Depth 10), (New-Object System.Text.UTF8Encoding($false)))
}

function Get-Prop($obj, $name, $default) {
    if ($null -ne $obj -and $obj.PSObject.Properties[$name] -and $null -ne $obj.$name) { return $obj.$name }
    return $default
}

function Get-Distance($hotelItem, $location) {
    $d = Get-Prop $hotelItem 'distance_km' $null
    if ($null -ne $d) { return [double]$d }
    $lat1 = Get-Prop $location 'lat' $null; $lon1 = Get-Prop $location 'lon' $null
    $lat2 = Get-Prop $hotelItem 'lat' $null; $lon2 = Get-Prop $hotelItem 'lon' $null
    if ($null -eq $lat1 -or $null -eq $lon1 -or $null -eq $lat2 -or $null -eq $lon2) { return $null }
    # відстань по прямій (haversine)
    $r = [Math]::PI / 180
    $a = [Math]::Pow([Math]::Sin(($lat2 - $lat1) * $r / 2), 2) +
         [Math]::Cos($lat1 * $r) * [Math]::Cos($lat2 * $r) * [Math]::Pow([Math]::Sin(($lon2 - $lon1) * $r / 2), 2)
    return [Math]::Round(12742 * [Math]::Asin([Math]::Sqrt($a)), 2)
}

function Assert-Request($req) {
    $people = @(Get-Prop $req 'people' @())
    if ($people.Count -eq 0) { throw "У запиті немає жодної людини (people)." }
    $dup = $people | Group-Object name | Where-Object { $_.Count -gt 1 }
    if ($dup) { throw "Імена мають бути унікальними: $($dup.Name -join ', ')" }
    foreach ($p in $people) {
        if (@('ч', 'ж') -notcontains (Get-Prop $p 'gender' '')) { throw "Для '$($p.name)' вкажіть gender: 'ч' або 'ж'." }
    }
    if (@(Get-Prop $req 'hotels' @()).Count -eq 0) { throw "У запиті немає готелів (hotels)." }
}

# ---------- алгоритм розселення ----------
# Заселяє людей в один готель. Додає кімнати в $rooms, повертає тих, кому не вистачило місця.
function Add-HotelRooms($people, $hotelItem, [int]$maxPerRoom, $rooms) {
    $stock = @(foreach ($t in @($hotelItem.rooms)) {
        $free = Get-Prop $t 'available' $null
        if ($null -ne $free) {
            [pscustomobject]@{ type = $t.type; capacity = [int]$t.capacity; price = [double](Get-Prop $t 'price' 0); left = [int]$free }
        }
    })

    # Найменша кімната, що вміщує $size людей; якщо такої нема - найбільша з вільних.
    $pick = {
        param($size)
        $free = @($stock | Where-Object { $_.left -gt 0 })
        $fit = @($free | Where-Object { $_.capacity -ge $size } | Sort-Object capacity, price)
        if ($fit.Count) { return $fit[0] }
        $free | Sort-Object @{e = 'capacity'; Descending = $true }, price | Select-Object -First 1
    }
    $place = {
        param($names, $room)
        $room.left--
        [void]$rooms.Add([pscustomobject]@{
            id = "R$($rooms.Count + 1)"; hotel = $hotelItem.name; type = $room.type
            capacity = $room.capacity; price = $room.price; occupants = @($names)
        })
    }

    $left = New-Object System.Collections.ArrayList
    $shared = @($people | Where-Object { -not (Get-Prop $_ 'single' $false) })
    $solo = @($people | Where-Object { Get-Prop $_ 'single' $false })

    foreach ($g in @('ч', 'ж')) {
        # пари за побажанням (roommate) ставимо поруч у черзі
        $queue = New-Object System.Collections.ArrayList
        $all = @($shared | Where-Object { $_.gender -eq $g })
        $group = @($all | Where-Object { Get-Prop $_ 'roommate' '' }) + @($all | Where-Object { -not (Get-Prop $_ 'roommate' '') })
        foreach ($p in $group) {
            if ($queue.Contains($p)) { continue }
            [void]$queue.Add($p)
            $mate = $group | Where-Object { $_.name -eq (Get-Prop $p 'roommate' '') }
            if ($mate -and -not $queue.Contains($mate)) { [void]$queue.Add($mate) }
        }
        while ($queue.Count) {
            $size = [Math]::Min($maxPerRoom, $queue.Count)
            $room = & $pick $size
            if (-not $room) { foreach ($p in $queue) { [void]$left.Add($p) }; break }
            $take = [Math]::Min($size, $room.capacity)
            & $place @($queue[0..($take - 1)] | ForEach-Object { $_.name }) $room
            $queue.RemoveRange(0, $take)
        }
    }
    foreach ($p in $solo) {
        $room = & $pick 1
        if ($room) { & $place @($p.name) $room } else { [void]$left.Add($p) }
    }
    return , @($left)
}

function Get-RankedHotels($req) {
    $minRating = [double](Get-Prop $req 'min_rating' 0)
    $maxDist = Get-Prop $req 'max_distance_km' $null
    $maxPer = [int](Get-Prop $req 'max_per_room' 2)
    $location = Get-Prop $req 'location' $null

    $list = foreach ($h in @($req.hotels)) {
        $rating = Get-Prop $h 'rating' $null
        $dist = Get-Distance $h $location
        $reason = @()
        if ($null -ne $rating -and $rating -lt $minRating) { $reason += "рейтинг $rating < $minRating" }
        if ($null -ne $maxDist -and $null -ne $dist -and $dist -gt $maxDist) { $reason += "далі $maxDist км" }
        if ((Get-Prop $req 'need_parking' $false) -and (Get-Prop $h 'parking' $null) -eq $false) { $reason += 'немає паркінгу' }

        $tmp = New-Object System.Collections.ArrayList
        $notPlaced = Add-HotelRooms @($req.people) $h $maxPer $tmp
        $known = @(@($h.rooms) | Where-Object { $null -ne (Get-Prop $_ 'available' $null) })
        $freeRooms = 0; foreach ($t in $known) { $freeRooms += [int]$t.available }
        $night = 0; foreach ($r in $tmp) { $night += $r.price }

        [pscustomobject]@{
            name = $h.name; distance_km = $dist; rating = $rating; parking = (Get-Prop $h 'parking' $null)
            free_rooms = $freeRooms; unconfirmed_types = @($h.rooms).Count - $known.Count
            fits_all = ($notPlaced.Count -eq 0); placed = @($req.people).Count - $notPlaced.Count
            price_per_night = $night; excluded = ($reason -join '; '); hotel = $h
        }
    }

    $far = { if ($null -eq $_.distance_km) { [double]::MaxValue } else { $_.distance_km } }
    $byRating = @{e = { if ($null -eq $_.rating) { 0 } else { $_.rating } }; Descending = $true }
    $order = switch (Get-Prop $req 'sort_by' 'distance') {
        'rating' { @($byRating, @{e = $far }) }
        'price' { @(@{e = 'price_per_night' }, @{e = $far }) }
        default { @(@{e = $far }, $byRating) }
    }
    # відфільтровані готелі завжди внизу списку
    @($list | Sort-Object (@(@{e = { [bool]$_.excluded } }, @{e = 'fits_all'; Descending = $true }) + $order))
}

function New-Plan($req) {
    $maxPer = [int](Get-Prop $req 'max_per_room' 2)
    $ranked = @(Get-RankedHotels $req | Where-Object { -not $_.excluded })
    if (-not $ranked.Count) { throw "Жоден готель не пройшов фільтри. Послабте min_rating / max_distance_km / need_parking." }

    $rooms = New-Object System.Collections.ArrayList
    $rest = @($req.people)
    $used = @()
    # Спершу один готель на всіх; якщо такого нема - добираємо там, де вміститься найбільше людей.
    while ($rest.Count -and $ranked.Count) {
        $best = $null; $bestPlaced = 0
        foreach ($c in $ranked) {
            $tmp = New-Object System.Collections.ArrayList
            $placed = $rest.Count - (Add-HotelRooms $rest $c.hotel $maxPer $tmp).Count
            if ($placed -gt $bestPlaced) { $best = $c; $bestPlaced = $placed }
            if ($placed -eq $rest.Count) { break }
        }
        if (-not $best) { break }
        $rest = Add-HotelRooms $rest $best.hotel $maxPer $rooms
        $used += $best.name
        $ranked = @($ranked | Where-Object { $_.name -ne $best.name })
    }

    [pscustomobject]@{
        trip = (Get-Prop $req 'trip' '')
        max_per_room = $maxPer
        people = @($req.people)
        hotels = @($req.hotels)
        rooms = @($rooms)
        unassigned = @($rest | ForEach-Object { $_.name })
    }
}

# ---------- перевірка та вивід ----------
function Test-Plan($plan) {
    $errors = @(); $warnings = @()
    $seen = @{}
    foreach ($r in @($plan.rooms)) {
        $occ = @($r.occupants)
        if ($occ.Count -gt $r.capacity) { $errors += "$($r.id): $($occ.Count) людей у кімнаті на $($r.capacity)" }
        elseif ($occ.Count -gt $plan.max_per_room) { $warnings += "$($r.id): більше ніж max_per_room=$($plan.max_per_room)" }
        foreach ($n in $occ) {
            if ($seen[$n]) { $errors += "$n заселений(а) двічі" }
            $seen[$n] = $true
        }
        $members = @($plan.people | Where-Object { $occ -contains $_.name })
        if (@($members | Select-Object -ExpandProperty gender -Unique).Count -gt 1) { $warnings += "$($r.id): змішане заселення" }
        if ($occ.Count -gt 1 -and @($members | Where-Object { Get-Prop $_ 'single' $false }).Count) { $warnings += "$($r.id): тут людина, яка просила окремий номер" }
    }
    foreach ($h in @($plan.hotels)) {
        foreach ($t in @($h.rooms)) {
            $usedCount = @($plan.rooms | Where-Object { $_.hotel -eq $h.name -and $_.type -eq $t.type }).Count
            $free = [int](Get-Prop $t 'available' 0)
            if ($usedCount -gt $free) { $errors += "$($h.name) / $($t.type): зайнято $usedCount, вільних лише $free" }
        }
    }
    foreach ($p in @($plan.people)) {
        $mate = Get-Prop $p 'roommate' ''
        if (-not $mate) { continue }
        if (-not @($plan.rooms | Where-Object { @($_.occupants) -contains $p.name -and @($_.occupants) -contains $mate }).Count) {
            $warnings += "$($p.name): не разом із бажаним сусідом ($mate)"
        }
    }
    foreach ($n in @($plan.unassigned)) { $warnings += "Без місця: $n" }
    [pscustomobject]@{ errors = $errors; warnings = $warnings }
}

function Show-Plan($plan) {
    if ($plan.trip) { "## $($plan.trip)" }
    foreach ($g in (@($plan.rooms) | Group-Object hotel)) {
        ""
        "### $($g.Name)"
        "| Кімната | Тип | Місць | Мешканці | Ціна/ніч |"
        "|---|---|---|---|---|"
        foreach ($r in $g.Group) {
            "| $($r.id) | $($r.type) | $(@($r.occupants).Count)/$($r.capacity) | $(@($r.occupants) -join ', ') | $($r.price) |"
        }
    }
    $total = 0; foreach ($r in @($plan.rooms)) { $total += $r.price }
    ""
    "Разом за ніч: $total"
    $check = Test-Plan $plan
    foreach ($e in $check.errors) { "ПОМИЛКА: $e" }
    foreach ($w in $check.warnings) { "УВАГА: $w" }
}

# ---------- редагування ----------
function Find-Person($plan, $name) {
    $p = $plan.people | Where-Object { $_.name -eq $name }
    if (-not $p) { throw "Людини '$name' немає в плані." }
    $p
}

function Find-Room($plan, $name) {
    $plan.rooms | Where-Object { @($_.occupants) -contains $name } | Select-Object -First 1
}

function Remove-FromRooms($plan, $name) {
    foreach ($r in @($plan.rooms)) { $r.occupants = @($r.occupants | Where-Object { $_ -ne $name }) }
    $plan.unassigned = @($plan.unassigned | Where-Object { $_ -ne $name })
}

function Add-ToTarget($plan, $name) {
    if ($ToRoom) {
        $room = $plan.rooms | Where-Object { $_.id -eq $ToRoom }
        if (-not $room) { throw "Кімнати $ToRoom немає в плані." }
        $room.occupants = @($room.occupants) + $name
    }
    elseif ($Hotel -and $RoomType) {
        $h = $plan.hotels | Where-Object { $_.name -eq $Hotel }
        $t = $h.rooms | Where-Object { $_.type -eq $RoomType }
        if (-not $t) { throw "Немає типу '$RoomType' у готелі '$Hotel'." }
        $max = 0; foreach ($r in @($plan.rooms)) { $n = [int]($r.id.Substring(1)); if ($n -gt $max) { $max = $n } }
        $plan.rooms = @($plan.rooms) + [pscustomobject]@{
            id = "R$($max + 1)"; hotel = $h.name; type = $t.type
            capacity = [int]$t.capacity; price = [double](Get-Prop $t 'price' 0); occupants = @($name)
        }
    }
    else { throw "Вкажіть -ToRoom або пару -Hotel і -RoomType." }
}

function Complete-Edit($plan) {
    $plan.rooms = @($plan.rooms | Where-Object { @($_.occupants).Count -gt 0 })
    $check = Test-Plan $plan
    if ($check.errors.Count) { throw "Зміну відхилено: $($check.errors -join '; ')" }
    $mixed = @($check.warnings | Where-Object { $_ -like '*змішане*' })
    $before = @((Test-Plan (Read-Json $PlanFile)).warnings)
    $newMixed = @($mixed | Where-Object { $before -notcontains $_ })
    if ($newMixed.Count -and -not $Force) { throw "Зміну відхилено: $($newMixed -join '; '). Якщо це погоджено, додайте -Force." }
    Save-Json $plan $PlanFile
    Show-Plan $plan
}

# ---------- дії ----------
switch ($Action) {
    'rank' {
        $req = Read-Json $InputFile; Assert-Request $req
        "| Готель | Відстань, км | Рейтинг | Паркінг | Вільних номерів | Вміщує | Ціна/ніч | Примітка |"
        "|---|---|---|---|---|---|---|---|"
        foreach ($h in (Get-RankedHotels $req)) {
            $park = if ($null -eq $h.parking) { '?' } elseif ($h.parking) { 'так' } else { 'ні' }
            $note = @()
            if ($h.excluded) { $note += "виключено: $($h.excluded)" }
            if ($h.unconfirmed_types) { $note += "не підтверджено типів номерів: $($h.unconfirmed_types)" }
            $dist = if ($null -eq $h.distance_km) { '?' } else { $h.distance_km }
            $rate = if ($null -eq $h.rating) { '?' } else { $h.rating }
            "| $($h.name) | $dist | $rate | $park | $($h.free_rooms) | $($h.placed)/$(@($req.people).Count) | $($h.price_per_night) | $($note -join '; ') |"
        }
    }
    'allocate' {
        $req = Read-Json $InputFile; Assert-Request $req
        $plan = New-Plan $req
        Save-Json $plan $PlanFile
        Show-Plan $plan
    }
    'show' { Show-Plan (Read-Json $PlanFile) }
    'validate' {
        $check = Test-Plan (Read-Json $PlanFile)
        foreach ($e in $check.errors) { "ПОМИЛКА: $e" }
        foreach ($w in $check.warnings) { "УВАГА: $w" }
        if (-not $check.errors.Count -and -not $check.warnings.Count) { "План коректний." }
        if ($check.errors.Count) { exit 1 }
    }
    'move' {
        $plan = Read-Json $PlanFile
        [void](Find-Person $plan $Person)
        Remove-FromRooms $plan $Person
        Add-ToTarget $plan $Person
        Complete-Edit $plan
    }
    'swap' {
        $plan = Read-Json $PlanFile
        [void](Find-Person $plan $Person); [void](Find-Person $plan $With)
        $a = Find-Room $plan $Person; $b = Find-Room $plan $With
        if (-not $a -or -not $b) { throw "Обидві людини мають бути заселені." }
        if ($a.id -ne $b.id) {
            $a.occupants = @($a.occupants | ForEach-Object { if ($_ -eq $Person) { $With } else { $_ } })
            $b.occupants = @($b.occupants | ForEach-Object { if ($_ -eq $With) { $Person } else { $_ } })
        }
        Complete-Edit $plan
    }
    'add' {
        $plan = Read-Json $PlanFile
        if (-not $Person) { throw "Вкажіть -Person." }
        if ($plan.people | Where-Object { $_.name -eq $Person }) { throw "'$Person' вже є в плані." }
        if (@('ч', 'ж') -notcontains $Gender) { throw "Вкажіть -Gender 'ч' або 'ж'." }
        $plan.people = @($plan.people) + [pscustomobject]@{ name = $Person; gender = $Gender }
        if ($ToRoom -or $Hotel) { Add-ToTarget $plan $Person }
        else { $plan.unassigned = @($plan.unassigned) + $Person }
        Complete-Edit $plan
    }
    'remove' {
        $plan = Read-Json $PlanFile
        [void](Find-Person $plan $Person)
        Remove-FromRooms $plan $Person
        $plan.people = @($plan.people | Where-Object { $_.name -ne $Person })
        Complete-Edit $plan
    }
}
