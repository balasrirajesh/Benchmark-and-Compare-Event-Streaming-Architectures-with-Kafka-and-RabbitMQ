$base = 'http://localhost:3000'

Write-Host "Testing duplicate email constraint (bob@test.com already exists)..."
try {
    $r = Invoke-RestMethod "$base/authors" -Method POST -ContentType 'application/json' -Body '{"name":"Bob2","email":"bob@test.com"}'
    Write-Host "FAIL: got 200, response: $($r | ConvertTo-Json)"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    $body = $_.ErrorDetails.Message
    Write-Host "Status: $code"
    Write-Host "Body: $body"
    if ($code -eq 409) { Write-Host "PASS: 409 Conflict as expected" }
    else { Write-Host "UNEXPECTED status code" }
}

Write-Host "`nTesting missing required fields..."
try {
    Invoke-RestMethod "$base/authors" -Method POST -ContentType 'application/json' -Body '{"name":"NoEmail"}'
    Write-Host "FAIL: should have rejected"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    Write-Host "Status: $code  Body: $($_.ErrorDetails.Message)"
    if ($code -eq 422 -or $code -eq 400) { Write-Host "PASS" }
}
