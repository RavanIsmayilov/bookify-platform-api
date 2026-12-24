# Əməliyyat təlimatları

| Təlimat | Nə vaxt lazımdır |
| --- | --- |
| [Yerləşdirmə və geri qaytarma](deploy.md) | Yeni versiya çıxaranda və ya pis versiyanı geri alanda |
| [Backup və bərpa](restore.md) | Məlumat itəndə, bərpa sınağı keçirəndə |
| [Xəbərdarlıqlar](alerts.md) | Prometheus xəbərdarlıq göndərəndə |
| [Nasazlıqların ilkin diaqnostikası](troubleshooting.md) | Problem var, amma səbəbi məlum deyil |
| [İnsident hesabatı şablonu](incident-template.md) | İnsident bağlanandan sonra |

Nümunələrdə `kubectl` əmrləri `bookify` namespace-i üçündür. Əvvəlcə düzgün klasterdə olduğunu yoxla:

```bash
kubectl config current-context
kubectl config set-context --current --namespace=bookify
```
