# Nasazlıqların ilkin diaqnostikası

İstifadəçidən bazaya doğru get və problemin hansı qatda olduğunu tap.

| Qat | Yoxlama | Problem olsa |
| --- | --- | --- |
| DNS | `dig +short <host>` | Ünvan boş və ya səhvdirsə, DNS yazısını düzəlt |
| TCP | `nc -vz <host> 443` | Qoşulmursa, load balancer və ya firewall |
| TLS | `openssl s_client -connect <host>:443 -servername <host> </dev/null \| openssl x509 -noout -dates -subject` | Müddəti bitib və ya ad uyğun gəlmir |
| HTTP | `curl -i https://<host>/health` | Aşağıdakı cədvələ bax |
| Pod | `scripts/diagnose.py` | [Xəbərdarlıqlar](alerts.md) |
| Baza və Redis | `curl https://<host>/ready` | Cavabda hansı xidmətin işləmədiyi yazılır |

## HTTP kodları

| Kod | Haradan gəlir | Nəyə baxmaq |
| --- | --- | --- |
| 404, JSON olmadan | Ingress | `kubectl get ingress`: host adı düzgündürmü |
| 502 / 504 | Ingress | API cavab vermir və ya qoşulmanı yarımçıq kəsir: pod loqları |
| 503 | Ingress və ya `/ready` | Hazır pod yoxdur: `kubectl get endpointslices` |
| 429 | API | Sorğu limiti. Hamıya birdən düşürsə, `TRUST_PROXY_HOPS` səhvdir |
| 500 | API | Loqda `x-request-id` ilə axtar |

## Faydalı əmrlər

```bash
kubectl get events --sort-by=.lastTimestamp | tail -20
kubectl logs -l app.kubernetes.io/component=api --prefix --since=15m
kubectl port-forward deployment/bookify-api 3000:3000   # ingress-i yan keçib API-ni yoxlamaq
```

## Nə vaxt yönləndirmək

Aşağıdakı hallarda özün dəyişiklik etmə, məsul şəxsə ötür:

- Məlumat itkisi və ya icazəsiz giriş şübhəsi varsa. Loqları və pod-ları silmə, onlar sübutdur.
- Həll təsdiqlənməmiş canlı mühit dəyişikliyi tələb edirsə.
- `critical` xəbərdarlığın səbəbi 30 dəqiqəyə tapılmayıbsa.

Ötürəndə yaz: nə vaxt başlayıb, istifadəçi nə görür, nəyi yoxlamısan, nəyi dəyişmisən.
