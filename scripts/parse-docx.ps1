param(
    [Parameter(Mandatory = $true)]
    [string]$DocxPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPath
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-NodeText {
    param($Node, $NamespaceManager)
    return (($Node.SelectNodes(".//w:t", $NamespaceManager) | ForEach-Object { $_.'#text' }) -join "").Trim()
}

function Remove-QuestionNumber {
    param([string]$Text)
    return ($Text -replace '^\s*\d+\s*[\.\)]\s*', '').Trim()
}

function Remove-OptionLabel {
    param([string]$Text)
    return ($Text -replace '^\s*(?:[A-Za-z]{1,3}|[IVXLC]{1,4})\s*[\.\)]\s*', '').Trim()
}

$categoryHeadings = @{
    1 = "Navigatie aeriana estimata"
    270 = "Comunicatii aeronautice"
    631 = "Meteorologie aeronautica"
    738 = "Principiile zborului"
    1011 = "Reglementari aero INS-EX-EV"
    1164 = "Reglementari aeronautice"
    1499 = "DJI Matrice 300 RTK"
    1630 = "Proceduri operationale DJI 300 RTK"
    1963 = "Instructor - operatori UAV"
}

$archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $DocxPath))
try {
    $entry = $archive.GetEntry("word/document.xml")
    if (-not $entry) {
        throw "Documentul nu contine word/document.xml."
    }

    $reader = New-Object System.IO.StreamReader($entry.Open())
    try {
        [xml]$xml = $reader.ReadToEnd()
    }
    finally {
        $reader.Dispose()
    }
}
finally {
    $archive.Dispose()
}

$ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
$ns.AddNamespace("w", "http://schemas.openxmlformats.org/wordprocessingml/2006/main")

$paragraphs = @()
$index = 0
foreach ($node in $xml.SelectSingleNode("//w:body", $ns).ChildNodes) {
    if ($node.LocalName -ne "p") { continue }
    $index++
    $text = Get-NodeText -Node $node -NamespaceManager $ns
    $styleNode = $node.SelectSingleNode("./w:pPr/w:pStyle", $ns)
    $style = if ($styleNode) { $styleNode.GetAttribute("val", $ns.LookupNamespace("w")) } else { "" }
    $hasCorrectMarker = $text -cmatch '\bCORECT\b'
    $isRed = $false
    foreach ($run in $node.SelectNodes(".//w:r", $ns)) {
        $colorNode = $run.SelectSingleNode("./w:rPr/w:color", $ns)
        if ($colorNode -and $colorNode.GetAttribute("val", $ns.LookupNamespace("w")) -eq "FF0000") {
            $isRed = $true
        }
    }
    $paragraphs += [pscustomobject]@{
        Index = $index
        Text = $text
        Style = $style
        HasCorrectMarker = $hasCorrectMarker
        IsRed = $isRed
    }
}

$categories = @()
$currentCategory = $null
$currentQuestion = $null
$questionNumber = 0

function Save-Question {
    if (-not $script:currentQuestion) { return }

    if ($script:currentQuestion.options.Count -ne 3) {
        throw "Intrebarea '$($script:currentQuestion.question)' din '$($script:currentCategory.name)' are $($script:currentQuestion.options.Count) variante, nu 3."
    }

    $redIndexes = @()
    $markerIndexes = @()
    for ($i = 0; $i -lt $script:currentQuestion.options.Count; $i++) {
        if ($script:currentQuestion.options[$i].red) { $redIndexes += $i }
        if ($script:currentQuestion.options[$i].marker) { $markerIndexes += $i }
    }
    $correctIndexes = if ($redIndexes.Count -eq 1) { $redIndexes } else { $markerIndexes }
    if ($correctIndexes.Count -ne 1) {
        throw "Intrebarea '$($script:currentQuestion.question)' din '$($script:currentCategory.name)' are $($correctIndexes.Count) raspunsuri corecte."
    }

    $cleanOptions = @()
    foreach ($option in $script:currentQuestion.options) {
        $cleanText = ($option.text -replace '(?i)\s*[-\u2013\u00b7]\s*CORECT\s*$', '' -replace '(?i)\s+CORECT\s*$', '').Trim()
        $cleanOptions += $cleanText
    }

    $script:currentCategory.questions += [ordered]@{
        id = "$($script:currentCategory.id)-$($script:currentQuestion.number)"
        question = ($script:currentQuestion.question -replace '\s+', ' ').Trim()
        options = $cleanOptions
        correctIndex = $correctIndexes[0]
    }
    $script:currentQuestion = $null
}

function Save-Category {
    Save-Question
    if ($script:currentCategory) {
        $script:categories += $script:currentCategory
        $script:currentCategory = $null
    }
}

foreach ($paragraph in $paragraphs) {
    $paragraphKey = [int]$paragraph.Index
    if ($categoryHeadings.ContainsKey($paragraphKey)) {
        Save-Category
        $categoryName = [string]$categoryHeadings[$paragraphKey]
        $slug = $categoryName.ToLowerInvariant()
        $slug = $slug -replace '[^a-z0-9]+', '-'
        $slug = $slug.Trim("-")
        $currentCategory = [ordered]@{
            id = $slug
            name = $categoryName
            questions = @()
        }
        $questionNumber = 0
        continue
    }

    if (-not $currentCategory -or [string]::IsNullOrWhiteSpace($paragraph.Text)) { continue }
    if ($paragraph.Text -match '^_{5,}$') { continue }

    if ($paragraph.Text -match '^\s*(\d+)\s*[\.\)]\s*') {
        Save-Question
        $questionNumber++
        $currentQuestion = [ordered]@{
            number = $questionNumber
            question = Remove-QuestionNumber $paragraph.Text
            options = @()
        }
        continue
    }

    if (-not $currentQuestion) { continue }

    $looksLikeOption = $paragraph.Text -match '^\s*(?:[A-Za-z]{1,3}|[IVXLC]{1,4})\s*[\.\)]\s*'
    $isListOption = $paragraph.Style -eq "ListParagraph" -and $currentQuestion.options.Count -lt 3

    if ($looksLikeOption -or $isListOption) {
        $optionText = if ($looksLikeOption) { Remove-OptionLabel $paragraph.Text } else { $paragraph.Text.Trim() }
        $currentQuestion.options += [ordered]@{
            text = $optionText
            red = [bool]$paragraph.IsRed
            marker = [bool]$paragraph.HasCorrectMarker
        }
    }
    elseif ($currentQuestion.options.Count -eq 0) {
        $currentQuestion.question = "$($currentQuestion.question) $($paragraph.Text)"
    }
    else {
        $lastIndex = $currentQuestion.options.Count - 1
        $currentQuestion.options[$lastIndex].text = "$($currentQuestion.options[$lastIndex].text) $($paragraph.Text)"
        if ($paragraph.IsRed) { $currentQuestion.options[$lastIndex].red = $true }
        if ($paragraph.HasCorrectMarker) { $currentQuestion.options[$lastIndex].marker = $true }
    }
}

Save-Category

$result = [ordered]@{
    title = "Licenta UAS - Teste grila"
    source = [System.IO.Path]::GetFileName($DocxPath)
    categories = $categories
}

$outputDirectory = Split-Path -Parent $OutputPath
if ($outputDirectory) {
    New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
}
$result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $OutputPath -Encoding UTF8

$questionCount = ($categories | ForEach-Object { $_.questions.Count } | Measure-Object -Sum).Sum
Write-Output "Categorii: $($categories.Count)"
Write-Output "Intrebari: $questionCount"
foreach ($category in $categories) {
    Write-Output " - $($category.name): $($category.questions.Count)"
}
