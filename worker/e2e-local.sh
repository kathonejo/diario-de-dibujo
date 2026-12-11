#!/usr/bin/env bash
# Prueba de punta a punta contra `wrangler dev --local` (puerto 8787). Lee ADMIN_TOKEN de .dev.vars sin imprimirlo.
set -euo pipefail
B=${B:-http://localhost:8787}
A=$(grep ^ADMIN_TOKEN .dev.vars | cut -d= -f2)
j() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const o=JSON.parse(s);console.log($1)})"; }
echo "1) admin sin clave:"; curl -s -o /dev/null -w "%{http_code}\n" $B/admin/resumen
INV=$(curl -s -X POST $B/admin/invitaciones -H "authorization: Bearer $A" -H 'content-type: application/json' -d '{"nota":"prueba","max_usos":1,"dias":7}' | j o.codigo)
echo "2) invitación creada: $INV"; curl -s $B/invitaciones/$INV; echo
echo "3) alta sin aceptar normas:"; curl -s -X POST $B/alta -H 'content-type: application/json' -d "{\"codigo\":\"$INV\",\"nombre\":\"Ana\",\"normas\":\"no\"}"; echo
R=$(curl -s -X POST $B/alta -H 'content-type: application/json' -d "{\"codigo\":\"$INV\",\"nombre\":\"Ana Prueba\",\"avatar\":\"#00A95C\",\"tz\":\"America/Argentina/Buenos_Aires\",\"normas\":\"2026-12-borrador-1\"}")
T=$(echo "$R" | j o.token); UID_=$(echo "$R" | j o.usuario.id); echo "4) alta ok, usuario $UID_"
echo "5) segunda alta con la misma invitación (1 uso):"; curl -s -X POST $B/alta -H 'content-type: application/json' -d "{\"codigo\":\"$INV\",\"nombre\":\"Otro\",\"normas\":\"2026-12-borrador-1\"}"; echo
echo "6) subida:"; curl -s -X POST $B/subidas -H "authorization: Bearer $T" -H 'content-type: application/json' -d '{"url":"http://localhost:5173/demo/d1.png","dia":"2026-12-10","pinceles":["plastilina","riso","holo","holorosa"]}' | j "JSON.stringify({racha:o.racha,nuevos:o.nuevos})"
echo "7) imagen de otro host:"; curl -s -X POST $B/subidas -H "authorization: Bearer $T" -H 'content-type: application/json' -d '{"url":"https://evil.example/x.png"}'; echo
echo "8) yo:"; curl -s $B/yo -H "authorization: Bearer $T" | j "JSON.stringify({racha:o.racha,logros:o.logros.map(x=>x.logro)})"
L=$(curl -s -X POST $B/yo/link -H "authorization: Bearer $T" | j o.t)
echo "9) entrar con link:"; curl -s -X POST $B/entrar -H 'content-type: application/json' -d "{\"t\":\"$L\"}" | j "Boolean(o.token)"
echo "10) reusar link:"; curl -s -X POST $B/entrar -H 'content-type: application/json' -d "{\"t\":\"$L\"}"; echo
echo "11) ranking:"; curl -s $B/ranking | j "JSON.stringify(o.ranking.map(r=>[r.nombre,r.actual,r.mejor]))"
SID=$(curl -s $B/yo -H "authorization: Bearer $T" | j o.subidas[0].id)
curl -s -X POST $B/admin/subidas/$SID/ocultar -H "authorization: Bearer $A" -H 'content-type: application/json' -d '{"oculta":true}' >/dev/null
echo "12) perfil público tras ocultar:"; curl -s $B/u/$UID_ | j "o.subidas.length"
curl -s -X POST $B/admin/usuarios/$UID_/suspender -H "authorization: Bearer $A" -H 'content-type: application/json' -d '{}' >/dev/null
echo "13) suspendida, /yo:"; curl -s -o /dev/null -w "%{http_code}\n" $B/yo -H "authorization: Bearer $T"
curl -s -X POST $B/admin/invitaciones/$INV/revocar -H "authorization: Bearer $A" -d '{}' >/dev/null
echo "14) invitación revocada:"; curl -s $B/invitaciones/$INV; echo
