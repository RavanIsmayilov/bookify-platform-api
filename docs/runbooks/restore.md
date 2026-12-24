# Backup və bərpa

- **Backup:** hər gün 01:00 UTC (Bakı vaxtı ilə 05:00), 14 gün saxlanılır.
- **RPO** (itirilə bilən məlumat): 24 saata qədər, yəni son backup-dan sonrakı yazılar.
- **RTO** (bərpa müddəti): bərpa sınağı ölçür. Son nəticələr CI-da "Deploy to a k3d cluster" işinin xülasəsindədir. Baza böyüdükcə müddət uzanır.

## Bərpa

1. Bazaya yazan prosesin dayandığına əmin ol və insidentin başlama vaxtını qeyd et.
2. Uyğun backup-ı seç:
   ```bash
   scripts/backup.sh list
   ```
3. Bərpa et. Fayl göstərilməsə, ən yenisi götürülür:
   ```bash
   scripts/backup.sh restore bookify-<tarix>.dump
   ```
   Skript API və worker-i dayandırır, checksum-u yoxlayır, backup-ı yeni bazaya yazır və onu köhnəsi ilə əvəz edir. Xəta olsa, köhnə baza yerində qalır. Sonda API və worker yenidən işə düşür.
4. Yoxla:
   ```bash
   scripts/diagnose.py
   kubectl exec bookify-postgres-0 -- psql -U bookify -c 'SELECT max("createdAt") FROM bookings'
   ```

## Bərpanı ləğv etmək

Əvvəlki baza `bookify_before_<tarix>` adı ilə qalır. Onu geri qaytarmaq üçün:

```bash
kubectl scale deployment bookify-api bookify-worker --replicas=0
kubectl exec -i bookify-postgres-0 -- psql -U bookify -d postgres <<'SQL'
ALTER DATABASE bookify RENAME TO bookify_failed_restore;
ALTER DATABASE bookify_before_<tarix> RENAME TO bookify;
SQL
kubectl scale deployment bookify-api --replicas=2
kubectl scale deployment bookify-worker --replicas=1
```

Hər şey qaydasındadırsa, yer tutmasın deyə bir neçə gündən sonra köhnə bazanı sil.

## Bərpa sınağı

Rübdə bir dəfə və backup-a aid hər dəyişiklikdən sonra keçirilir:

```bash
scripts/dr-drill.sh
```

Sınaq backup alır, bazanın diskini silir, bərpa edir, sətirlərin sayını tutuşdurur və RTO-nu ölçür. Məlumatı həqiqətən sildiyi üçün yalnız lokal k3d klasterində işləyir.

## Məhdudiyyətlər

- Backup-lar baza ilə eyni klasterdədir. Klaster tam itsə, yalnız kənara köçürülmüş backup qalır: `scripts/backup.sh download`.
- Redis backup olunmur. Diski itsə, planlaşdırılmış xatırlatmalar da itir.
