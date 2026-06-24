$base = 'http://localhost:3000'
$ErrorActionPreference = 'Continue'

function safe($block) {
    try { & $block } catch { Write-Host "  ERROR: $($_.Exception.Response.StatusCode.value__) - $($_.ErrorDetails.Message)" }
}

# 1. Create authors
Write-Host "`n[1] Create authors"
$a1 = Invoke-RestMethod "$base/authors" -Method POST -ContentType 'application/json' -Body '{"name":"Alice","email":"alice@test.com"}'
$a2 = Invoke-RestMethod "$base/authors" -Method POST -ContentType 'application/json' -Body '{"name":"Bob","email":"bob@test.com"}'
Write-Host "  Alice id=$($a1.id)  Bob id=$($a2.id)"

# 2. Duplicate email -> 409
Write-Host "`n[2] Duplicate email (expect 409)"
try { Invoke-RestMethod "$base/authors" -Method POST -ContentType 'application/json' -Body '{"name":"X","email":"alice@test.com"}' }
catch { Write-Host "  -> status=$($_.Exception.Response.StatusCode.value__) (PASS if 409)" }

# 3. GET /authors
Write-Host "`n[3] GET /authors"
$authors = Invoke-RestMethod "$base/authors"
Write-Host "  count=$($authors.Count) (expect 2)"

# 4. GET /authors/:id
Write-Host "`n[4] GET /authors/:id"
$authById = Invoke-RestMethod "$base/authors/$($a1.id)"
Write-Host "  name=$($authById.name) email=$($authById.email)"

# 5. PUT /authors/:id
Write-Host "`n[5] PUT /authors/:id"
$updated = Invoke-RestMethod "$base/authors/$($a1.id)" -Method PUT -ContentType 'application/json' -Body '{"name":"Alice Updated","email":"alice@test.com"}'
Write-Host "  name=$($updated.name)"

# 6. POST /posts invalid author_id -> 400
Write-Host "`n[6] POST /posts invalid author_id (expect 400)"
try { Invoke-RestMethod "$base/posts" -Method POST -ContentType 'application/json' -Body '{"title":"T","content":"C","author_id":999}' }
catch { Write-Host "  -> status=$($_.Exception.Response.StatusCode.value__) (PASS if 400)" }

# 7. Create posts
Write-Host "`n[7] Create posts"
$p1 = Invoke-RestMethod "$base/posts" -Method POST -ContentType 'application/json' -Body "{`"title`":`"Alice Post 1`",`"content`":`"Content 1`",`"author_id`":$($a1.id)}"
Write-Host "  p1: id=$($p1.id) title=$($p1.title) author.name=$($p1.author.name)"

$p2 = Invoke-RestMethod "$base/posts" -Method POST -ContentType 'application/json' -Body "{`"title`":`"Alice Post 2`",`"content`":`"Content 2`",`"author_id`":$($a1.id)}"
Write-Host "  p2: id=$($p2.id) title=$($p2.title) author.name=$($p2.author.name)"

$p3 = Invoke-RestMethod "$base/posts" -Method POST -ContentType 'application/json' -Body "{`"title`":`"Bob Post`",`"content`":`"Bob Content`",`"author_id`":$($a2.id)}"
Write-Host "  p3: id=$($p3.id) title=$($p3.title) author.name=$($p3.author.name)"

# 8. GET /posts (all - JOIN, no N+1)
Write-Host "`n[8] GET /posts (all)"
$allP = Invoke-RestMethod "$base/posts"
Write-Host "  count=$($allP.Count) (expect 3)"
foreach ($p in $allP) { Write-Host "    id=$($p.id) author=$($p.author.name)" }

# 9. GET /posts?author_id=
Write-Host "`n[9] GET /posts?author_id=$($a1.id)"
$filtered = Invoke-RestMethod "$base/posts?author_id=$($a1.id)"
Write-Host "  count=$($filtered.Count) (expect 2)"

# 10. GET /posts/:id (nested author)
Write-Host "`n[10] GET /posts/$($p3.id)"
$single = Invoke-RestMethod "$base/posts/$($p3.id)"
Write-Host "  title=$($single.title) author.name=$($single.author.name) author.email=$($single.author.email)"

# 11. PUT /posts/:id
Write-Host "`n[11] PUT /posts/$($p3.id)"
$updPost = Invoke-RestMethod "$base/posts/$($p3.id)" -Method PUT -ContentType 'application/json' -Body '{"title":"Bob Updated Post","content":"Updated content"}'
Write-Host "  title=$($updPost.title)"

# 12. GET /authors/:id/posts
Write-Host "`n[12] GET /authors/$($a1.id)/posts"
$ap = Invoke-RestMethod "$base/authors/$($a1.id)/posts"
Write-Host "  author=$($ap.author.name) posts=$($ap.posts.Count) (expect 2)"

# 13. DELETE /authors/:id (cascade)
Write-Host "`n[13] DELETE /authors/$($a1.id) (cascade Alice's posts)"
Invoke-RestMethod "$base/authors/$($a1.id)" -Method DELETE
Write-Host "  deleted (204)"

# 14. Verify cascade
Write-Host "`n[14] GET /posts after cascade (expect 1 - Bob only)"
$after = Invoke-RestMethod "$base/posts"
Write-Host "  count=$($after.Count)"
foreach ($p in $after) { Write-Host "    id=$($p.id) author=$($p.author.name)" }

# 15. 404 checks
Write-Host "`n[15] 404 checks"
try { Invoke-RestMethod "$base/authors/999" } catch { Write-Host "  /authors/999 -> $($_.Exception.Response.StatusCode.value__) (PASS if 404)" }
try { Invoke-RestMethod "$base/posts/999" }   catch { Write-Host "  /posts/999   -> $($_.Exception.Response.StatusCode.value__) (PASS if 404)" }

# 16. DELETE /posts/:id
Write-Host "`n[16] DELETE /posts/$($p3.id)"
Invoke-RestMethod "$base/posts/$($p3.id)" -Method DELETE
Write-Host "  deleted (204)"
$finalPosts = Invoke-RestMethod "$base/posts"
Write-Host "  posts remaining: $($finalPosts.Count) (expect 0)"

Write-Host "`n==============================="
Write-Host " ALL ENDPOINT TESTS COMPLETE"
Write-Host "==============================="
