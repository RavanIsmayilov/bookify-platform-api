# Yerləşdirmə və geri qaytarma

## Başlamazdan əvvəl

1. Dəyişiklik Code Review-dan keçib və `main`-də CI yaşıldır.
2. Dəyişiklikdə baza miqrasiyası varsa, backup al: `scripts/backup.sh create`.
3. Hazırkı vəziyyət sağlamdır: `scripts/diagnose.py` problem göstərmir.

## Yerləşdirmə

Lokal klasterdə: `scripts/local-cluster.sh deploy`.

Başqa klasterdə CI-ın GHCR-a göndərdiyi image istifadə olunur. `latest` yox, konkret commit göstərilir ki, nəyin işlədiyi həmişə bilinsin:

```bash
helm upgrade bookify deploy/helm/bookify --namespace bookify \
  --reset-then-reuse-values --set image.tag=sha-<commit>
kubectl rollout status deployment/bookify-api
kubectl rollout status deployment/bookify-worker
```

Yeni pod-lar hazır olmadan köhnələr dayandırılmır. Yeni versiya açılmasa, istifadəçilər köhnə versiya ilə işləməyə davam edir.

## Yoxlama

- `scripts/diagnose.py` problem göstərmir.
- `https://<host>/ready` 200 qaytarır.
- Grafana-dakı "Bookify" panelində 10 dəqiqə ərzində 5xx xətaları və gecikmə artmır.

## Geri qaytarma

Xəta faizi artıbsa, səbəbi axtarmazdan əvvəl geri qaytar:

```bash
helm history bookify
helm rollback bookify <REVISION>
kubectl rollout status deployment/bookify-api
```

**Diqqət:** `helm rollback` baza miqrasiyasını geri almır. Köhnə kod yeni sxemlə işləmirsə, ya düzəldici miqrasiya yaz, ya da [backup-dan bərpa et](restore.md). İkinci halda backup-dan sonrakı məlumat itir, ona görə qərarı məsul şəxslə birlikdə ver.
