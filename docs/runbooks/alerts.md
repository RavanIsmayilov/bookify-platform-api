# Xəbərdarlıqlar

`critical` dərhal, `warning` iş günü ərzində araşdırılır. Hər halda əvvəl `scripts/diagnose.py` işlət: çox vaxt səbəbi birbaşa göstərir.

## BookifyApiUnavailable

**Mənası:** hazır API pod-u yoxdur, bütün sorğular uğursuz olur.

1. `kubectl get pods` və `kubectl describe pod <pod>`.
2. Vəziyyətə görə:
   - `ImagePullBackOff`: image tag-i səhvdir və ya registry-yə giriş yoxdur.
   - `Init:Error`: miqrasiya alınmayıb, `kubectl logs <pod> -c migrate`.
   - `CrashLoopBackOff`: `kubectl logs <pod> --previous`.
   - `Running`, amma `0/1`: `/ready` keçmir, yəni PostgreSQL və ya Redis əlçatan deyil. `kubectl get pods bookify-postgres-0 bookify-redis-0`.
3. Yerləşdirmədən sonra başlayıbsa, [geri qaytar](deploy.md#geri-qaytarma).

## BookifyHighErrorRate

**Mənası:** 5 dəqiqədir sorğuların 5%-dən çoxu 5xx qaytarır.

1. Grafana-da "Requests by status" və "Warnings and errors" panellərinə bax. Artım nə vaxt başlayıb, o vaxt yerləşdirmə olubmu?
2. Bir sorğunun bütün izini `x-request-id` ilə tap: `{namespace="bookify"} | json | req_id="<id>"`.
3. Yerləşdirmə ilə üst-üstə düşürsə, [geri qaytar](deploy.md#geri-qaytarma).

## BookifyHighLatency

**Mənası:** 10 dəqiqədir sorğuların 5%-i 1 saniyədən uzun çəkir.

1. "Slowest routes" panelində problem bir ünvandadır, yoxsa hamısında?
2. Hamısındadırsa, resurslara bax: `kubectl top pods`. Müvəqqəti həll: `kubectl scale deployment bookify-api --replicas=4`.
3. Bir ünvandadırsa, uzun baza sorğularını tap:
   ```bash
   kubectl exec bookify-postgres-0 -- psql -U bookify -c \
     "SELECT pid, now() - query_start AS duration, left(query, 100) FROM pg_stat_activity WHERE state = 'active' ORDER BY 2 DESC"
   ```

## BookifyWorkerDown

**Mənası:** worker işləmir. API açıqdır, amma vaxtı bitən rezervlər azad olunmur, bildirişlər getmir.

1. `kubectl logs deployment/bookify-worker --previous`.
2. Tapşırıqlar Redis-də qalır, worker qayıdanda işlənir. Onları əl ilə təkrarlama.

## BookifyQueueBacklog

**Mənası:** 10 dəqiqədir növbədə 100-dən çox tapşırıq gözləyir.

1. Worker işləyirmi, tapşırıqlar xəta verirmi: "Job attempts per minute" paneli.
2. Xəta yoxdursa, yük artıb: `kubectl scale deployment bookify-worker --replicas=3`.

## BookifyJobsFailing

**Mənası:** 15 dəqiqədə bir növbədə 5-dən çox tapşırıq cəhdi uğursuz olub.

1. `kubectl logs deployment/bookify-worker --since=30m`.
2. `notifications` növbəsidirsə, email/SMS provayderinin vəziyyətini yoxla.

## BookifyPodRestarting

**Mənası:** pod 15 dəqiqədə 3 dəfədən çox yenidən başlayıb.

1. `kubectl describe pod <pod>`, "Last State" hissəsi.
2. `OOMKilled`: yaddaş limiti çatmır. "Memory by pod" panelində artım daimidirsə, yaddaş sızmasıdır, limiti artırmaq yalnız vaxt qazandırır.
3. `Error`: `kubectl logs <pod> --previous`.

## BookifyBackupMissing

**Mənası:** 26 saatdır uğurlu backup yoxdur.

1. `kubectl get jobs` və `kubectl logs job/<son backup job>`.
2. Səbəbi aradan qaldır və dərhal backup al: `scripts/backup.sh create`.

## BookifyVolumeAlmostFull

**Mənası:** diskdə 15%-dən az yer qalıb. PostgreSQL diski dolsa, baza yazmanı dayandırır.

1. `bookify-backups` diskidirsə, `backup.retentionDays` dəyərini azalt.
2. PostgreSQL diskidirsə, bərpadan qalan `bookify_before_*` bazalarını yoxla: `kubectl exec bookify-postgres-0 -- psql -U bookify -c '\l+'`.
3. Yer yenə çatmırsa, diski böyüt. Storage class bunu dəstəkləməlidir.
