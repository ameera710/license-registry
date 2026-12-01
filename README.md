# License Registry

مشروع أولي لبناء سجل تراخيص باستخدام Hyperledger Fabric، مع API وواجهة ويب وخدمات IPFS والتحقق.

## بنية المشروع

- `network/`: إعداد الشبكة والمؤسسات وسكربتات التشغيل.
- `chaincode/`: عقد الترخيص ومخطط البيانات والاختبارات.
- `api/`: المسارات ووحدات التحكم والخدمات.
- `web/`: مصدر الواجهة الأمامية.
- `caliper/`: إعدادات اختبارات الأداء.
- `docs/`: وثائق المعمارية والبيانات والتحكم بالوصول والتجارب.
- `tests/`: اختبارات API والتكامل.



## التشغيل السريع

### 1) الشبكة (Hyperledger Fabric)

يتطلب Docker و Fabric binaries (`peer`, `cryptogen`, `configtxgen`, `configtxlator`) و `jq`.

```bash
./network/scripts/start.sh --fresh   # أول مرة: الشبكة + القناة licensechannel + MOHMSP + نشر chaincode + عقدة IPFS
./network/scripts/start.sh           # تشغيل شبكة موجودة
./network/scripts/stop.sh            # إيقاف الحاويات مع الحفاظ على بيانات الـ ledger
./network/fabric/organizations/ccp-generate.sh   # ملفات الاتصال (connection profiles) لـ Caliper وعملاء SDK
```

### 2) الـ API + الواجهة

```bash
cd api
cp .env.example .env     # ثم ضع كلمة مرور لكل جهة: SCFHS_PASSWORD / HOSPITAL_PASSWORD / MOH_PASSWORD
npm install
npm start                # http://localhost:3000  (الواجهة + /api)
```

للتطوير أو العرض بدون Docker يوجد **وضع محاكاة** يشغّل كود الـ chaincode الحقيقي على ledger في الذاكرة (مع بيانات تجريبية):

```bash
npm run start:mock
```

الواجهة في `web/` (HTML/CSS/JS بدون أي framework) ويقدمها الـ API نفسه:

| الصفحة | من يستخدمها | الوظيفة |
|---|---|---|
| `admin.html` | SCFHS فقط | إصدار رخصة + رفع PDF (يُخزن hash فقط) + Renew / Suspend / Reinstate / Revoke |
| `verify.html` | الكل | رقم الرخصة + ملف ← تقرير تحقق (الحالة بلون، تطابق الـ hash، الجهة المصدرة، آخر Transaction ID) |
| `history.html` | الكل | timeline لكل الأحداث مع التاريخ والجهة المنفذة والـ Transaction ID |

اختيار الجهة وكلمة المرور من الشريط العلوي؛ الـ API يرسل كل طلب بهوية Fabric الخاصة بتلك الجهة.

### 3) الـ REST API

كل الطلبات تحت `/api` تحتاج headers: `x-org` (`SCFHS` | `HOSPITAL` | `MOH`) و `x-password`.

| Method | Path | من | الدالة في الـ chaincode |
|---|---|---|---|
| GET | `/api/me` | الكل | – (فحص كلمة المرور) |
| POST | `/api/licenses` | SCFHS | `IssueLicense` (hash للهوية) + `SavePrivateLicenseData` (الاسم والهوية كـ transient) |
| POST | `/api/licenses/:id/renew` | SCFHS | `RenewLicense` |
| POST | `/api/licenses/:id/suspend` | SCFHS | `SuspendLicense` |
| POST | `/api/licenses/:id/reinstate` | SCFHS | `ReinstateLicense` |
| POST | `/api/licenses/:id/revoke` | SCFHS | `RevokeLicense` |
| POST | `/api/licenses/:id/document` (multipart `file`, `docCID`) | SCFHS | `AttachDocument` |
| GET | `/api/licenses` | الكل | `ListLicenses` |
| GET | `/api/licenses/:id` | الكل | `ReadLicense` (تحسب EXPIRED) + للهيئة فقط `ReadPrivateLicenseData` |
| GET | `/api/licenses/:id/history` | الكل | `GetHistory` |
| POST | `/api/licenses/:id/verify` (multipart `file`, `txId`) | الكل | `VerifyDocument` + `ReadLicense` + `GetHistory` |

### 4) الاختبارات

```bash
cd chaincode && npm install && npm test   # 28 unit test: الصلاحيات، آلة الحالات، EXPIRED، History، التحقق من المستند
cd api && npm test                        # 15 integration test عبر HTTP في وضع المحاكاة
```

Postman collection: `tests/api/license-registry.postman_collection.json` (اضبط المتغيرات `baseUrl`, `org`, `password`).

لقطات الواجهة: `docs/screenshots/`.

## الواجهة (تفاصيل)

- **Dashboard**: إحصائيات (سارية / موقوفة / منتهية / ملغاة) وجدول كل الرخص مع بحث، عبر دالة `ListLicenses`.
- ثنائية اللغة **عربي / إنجليزي** مع دعم RTL (زر في القائمة الجانبية).
- شريط تنبيه يظهر تلقائياً عند التشغيل في وضع المحاكاة.

## النشر على رابط عام (اختياري)

شبكة Fabric تحتاج Docker ولا يمكن نشرها على Vercel أو GitHub Pages. الخيارات:

| الخيار | ماذا يُنشر | ملاحظات |
|---|---|---|
| **سيرفر سحابي (VM) فيه Docker** | الشبكة الحقيقية + الـ API + الواجهة | النشر الكامل والصادق للمشروع: شغّل `start.sh --fresh` ثم `npm start` وافتح المنفذ 3000 |
| **Render / Railway** (`render.yaml`) | الـ API + الواجهة في **وضع المحاكاة** | رابط عرض سريع؛ يُعرض شريط "Demo mode"، والبيانات الجديدة تُفقد عند إعادة التشغيل |
| **Vercel** (`vercel.json`) | نفس وضع المحاكاة كـ serverless | كل instance لها ledger مستقل في الذاكرة، فالبيانات الجديدة لا تثبت؛ مناسب لعرض الواجهة فقط |

ملفا `render.yaml` و `vercel.json` جاهزان لكن لم يُجرَّبا من داخل هذا المستودع بعد.
