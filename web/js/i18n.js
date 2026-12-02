'use strict';

/* English / Arabic dictionary. Keys are used with data-i18n="key" in HTML and t('key') in JS. */
const I18N = {
  en: {
    connectedSimple: 'Connected', privatePractitioner: 'Personal details restricted',
    advancedOptions: 'Additional options', docPresent: 'Document available', docMissing: 'No document attached',
    documentSaved: 'Document attached successfully.', licenseCheckCompleted: 'License check completed.',
    licenseStatusChecked: 'License status', licenseActive: 'The license is active.', licenseInactive: 'The license is not active.',
    issuerChecked: 'Issuing authority', issuerConfirmed: 'The record is confirmed by the issuing authority.', issuerUnconfirmed: 'The latest update could not be confirmed.',
    documentChecked: 'License document', documentNotChecked: 'Document not checked (no file uploaded).',
    documentConfirmed: 'The uploaded document matches the registered document.', documentMismatch: 'The uploaded document does not match.',
    transactionChecked: 'Reference number', transactionConfirmed: 'Reference verified.', transactionMissing: 'Reference not found.',
    renewalUntil: 'License renewed until {date}', licenseAction: 'License update', noHistory: 'No transactions recorded.',
    systemTitle: 'Professional License Management',
    appName: 'License Registry', appSub: 'Permissioned blockchain · IT670',
    navDashboard: 'Dashboard', navAdmin: 'Admin', navVerify: 'Verify', navHistory: 'History',
    orgLabel: 'Organization', password: 'Organization password', connect: 'Connect', showPassword: 'Show password', hidePassword: 'Hide password',
    notConnected: 'not connected', connecting: 'connecting…', connectedAs: 'connected as {msp}', wrongPassword: 'wrong password', unreachable: 'API unreachable',
    demoBanner: 'Public demo environment: the real chaincode runs here on an in-memory ledger so the system can be tried without any installation. The full Hyperledger Fabric network (3 organizations, Raft, Docker) is started with network/scripts/start.sh. Data entered here is reset when the demo server restarts.',
    orgSCFHS: 'Saudi Commission for Health Specialties', orgHOSPITAL: 'Hospital', orgMOH: 'Ministry of Health',
    roleIssuer: 'issuing authority', roleReader: 'read & verify',

    dashTitle: 'Dashboard', dashSub: 'Manage professional licenses in one place.',
    statTotal: 'Total', statActive: 'Active', statSuspended: 'Suspended', statExpired: 'Expired', statRevoked: 'Revoked',
    search: 'Search by license ID, name or specialty…', refresh: 'Refresh',
    colLicense: 'License', colPractitioner: 'Practitioner', colSpecialty: 'Specialty', colExpiry: 'Expiry', colStatus: 'Status', colDoc: 'Document', colActions: 'Actions',
    docYes: 'Document attached', docNo: 'No document', noLicenses: 'No licenses on the ledger yet.', connectFirst: 'Select your organization and press Connect to load data from the ledger.',
    heroTitle: 'Professional License Management on a permissioned blockchain',
    heroText: 'Health-practitioner licenses are issued by SCFHS and verified by hospitals and the Ministry of Health. Every change is a transaction endorsed by a majority of the organizations, so no single database owner has to be trusted.',
    step1: 'SCFHS issues a license and attaches the PDF. Only the SHA-256 hash and IPFS CID go on-chain.',
    step2: 'Hospitals verify the license number and the document against the ledger before hiring.',
    step3: 'The Ministry of Health audits the complete, tamper-evident history of every license.',

    adminTitle: 'License management', adminSub: 'Issue, search and manage licenses.',
    issueTitle: 'Issue a new license', licenseId: 'License ID', practitionerId: 'Practitioner national ID (private)', practitionerName: 'Practitioner name (private)', specialty: 'Specialty',
    issueDate: 'Issue date', expiryDate: 'Expiry date', docFile: 'Attach license document (PDF, optional)', docCID: 'IPFS CID (optional)',
    issueHelp: 'Personal details are accessible only to the authorized issuing authority. Supporting documents are verified securely.',
    issueBtn: 'Issue license', submitting: 'submitting transaction…',
    manageTitle: 'Manage an existing license', load: 'Load', currentState: 'Current state', actions: 'Actions',
    renew: 'Renew', suspend: 'Suspend', reinstate: 'Reinstate', revoke: 'Revoke', newExpiry: 'New expiry date',
    stateHelp: 'Buttons follow the license state machine: Active ⇄ Suspended, Active → Renewed, any state → Revoked (final).',
    attachTitle: 'Add or replace license document', attachBtn: 'Save document',
    roleNotice: 'Only the Saudi Commission for Health Specialties can issue or update licenses. You may view existing records.',
    issued: 'License {id} issued.', docAttached: 'Document attached successfully.', chooseDate: 'Choose the new expiry date first.',
    confirmRevoke: 'Revoke {id}? This is final and cannot be undone.', succeeded: '{action} succeeded. New status:', failed: '{action} failed: {msg}',
    kStatus: 'Status', kPractitioner: 'Practitioner', kPractitionerHash: 'Practitioner hash (SHA-256 of national ID)', privateOnly: 'name and national ID are private data visible to SCFHS only', kSpecialty: 'Specialty', kDates: 'Issue / expiry', kHash: 'Document hash', kCID: 'IPFS CID', noDoc: 'no document attached',
    computedNote: '(computed from the transaction timestamp, not stored)',

    verifyTitle: 'License verification', verifySub: 'Check license status and document authenticity.',
    verifyHelp: 'Enter the license number and upload the PDF you received. The API computes the file\'s SHA-256 and the chaincode compares it with the hash recorded on the ledger. Optionally paste the Transaction ID printed on the certificate to confirm it exists on the ledger.',
    howVerificationWorks: 'How verification works', historyEmptyText: 'Enter a license number to view its history.',
        verifyFile: 'License document (PDF, optional)',     txId: 'Reference number (optional)', verifyBtn: 'Verify', querying: 'querying the ledger…',
    valid: 'VALID', invalid: 'INVALID', verifiedBy: 'verified by {org} at ',
    checks: 'Checks', cHash: 'Document hash matches ledger', cHashPass: 'SHA-256 of the uploaded file equals the docHash stored on-chain.', cHashFail: 'The file was modified or is not the registered document.', cHashNoDoc: 'No document hash is recorded for this license.', cHashSkip: 'No file or hash provided.',
    cStatus: 'License status is ACTIVE', cStatusPass: 'The license is active (not expired, suspended or revoked).', cStatusFail: 'Current status is {status}.',
    cLast: 'Last transaction executed by SCFHSMSP', cLastPass: 'The issuing authority performed the latest change.', cLastFail: 'The latest change was not made by the issuing authority.',
    cTx: 'Transaction ID exists on the ledger', cTxPass: 'Found in the license history ({event}).', cTxFail: 'This transaction ID is not in the ledger history of the license.', cTxSkip: 'No transaction ID provided.',
    secLicense: 'License', secDocument: 'Document', secLedger: 'Ledger', issuer: 'Issuing authority',
    uploadedFile: 'Uploaded file', hashManual: '(hash supplied manually)', uploadedHash: 'SHA-256 of uploaded file', ledgerHash: 'docHash on ledger', noneRecorded: 'none recorded',
    noFile: 'No file uploaded; only status and ledger checks were run.',
    lastTx: 'Last transaction', lastTxId: 'Last transaction ID', versions: 'Ledger versions', fullHistory: 'full history', checkedTx: 'Checked transaction ID', found: 'found on ledger', notFound: 'not found',
    by: 'by', expiredNote: 'EXPIRED is never stored on the ledger: the chaincode derives it from the transaction timestamp so that every peer computes the same result.',
    rawReport: 'Raw report (JSON)',

    historyTitle: 'License history', historySub: 'Review recorded license transactions.',
    historyHelp: 'Every write to a license is a committed transaction. The timeline comes from the ledger\'s history of the key (GetHistory), so it cannot be edited or deleted by any single organization.',
    showHistory: 'Show history', txCount: '{n} transaction(s) on the ledger', executedBy: 'executed by', byPolicy: '(write access restricted to SCFHSMSP by chaincode)', rawHistory: 'Raw ledger history (JSON)',
    evLicenseIssued: 'License issued', evLicenseRenewed: 'License renewed', evLicenseSuspended: 'License suspended', evLicenseReinstated: 'License reinstated', evLicenseRevoked: 'License revoked', evDocumentAttached: 'Document attached', evLicenseUpdated: 'License updated', evLicenseDeleted: 'License deleted',
    sACTIVE: 'ACTIVE', sSUSPENDED: 'SUSPENDED', sEXPIRED: 'EXPIRED', sREVOKED: 'REVOKED',
    footer: 'IT670 · Qassim University · Professional License Management on Hyperledger Fabric',
  },
  ar: {
    connectedSimple: 'متصل', privatePractitioner: 'بيانات الممارس محمية',
    advancedOptions: 'خيارات إضافية', docPresent: 'مستند مرفق', docMissing: 'لا يوجد مستند مرفق',
    documentSaved: 'تم إرفاق المستند بنجاح.', licenseCheckCompleted: 'تم فحص بيانات الرخصة.',
    licenseStatusChecked: 'حالة الرخصة', licenseActive: 'الرخصة سارية.', licenseInactive: 'الرخصة ليست سارية.',
    issuerChecked: 'الجهة المصدرة', issuerConfirmed: 'تم تأكيد آخر تحديث من الجهة المختصة.', issuerUnconfirmed: 'لم يتم تأكيد الجهة التي نفذت آخر تحديث.',
    documentChecked: 'مستند الرخصة', documentNotChecked: 'لم يتم فحص المستند لعدم رفع ملف.',
    documentConfirmed: 'المستند المرفوع مطابق للمستند المسجل.', documentMismatch: 'المستند المرفوع غير مطابق.',
    transactionChecked: 'الرقم المرجعي', transactionConfirmed: 'تم التحقق من الرقم المرجعي.', transactionMissing: 'الرقم المرجعي غير موجود.',
    renewalUntil: 'تم تجديد الرخصة حتى {date}', licenseAction: 'تحديث الرخصة', noHistory: 'لا توجد عمليات مسجلة.',
    systemTitle: 'إدارة الرخص المهنية',
    appName: 'سجل الرخص المهنية', appSub: 'بلوكتشين مصرّح بها · IT670',
    navDashboard: 'لوحة التحكم', navAdmin: 'الإدارة', navVerify: 'التحقق', navHistory: 'السجل',
    orgLabel: 'الجهة', password: 'كلمة مرور الجهة', connect: 'اتصال', showPassword: 'إظهار كلمة المرور', hidePassword: 'إخفاء كلمة المرور',
    notConnected: 'غير متصل', connecting: 'جارٍ الاتصال…', connectedAs: 'متصل بصفة {msp}', wrongPassword: 'كلمة المرور خاطئة', unreachable: 'تعذر الوصول إلى الـ API',
    demoBanner: 'بيئة عرض عامة: كود الـ chaincode الحقيقي يعمل هنا على سجل في الذاكرة لتجربة النظام بدون أي تثبيت. شبكة Hyperledger Fabric الكاملة (3 جهات، Raft، Docker) تُشغَّل بسكربت network/scripts/start.sh. البيانات المدخلة هنا تُعاد عند إعادة تشغيل خادم العرض.',
    orgSCFHS: 'الهيئة السعودية للتخصصات الصحية', orgHOSPITAL: 'المستشفى', orgMOH: 'وزارة الصحة',
    roleIssuer: 'الجهة المصدرة', roleReader: 'قراءة وتحقق',

    dashTitle: 'لوحة التحكم', dashSub: 'إدارة سجل الرخص المهنية للممارسين الصحيين.',
    statTotal: 'الإجمالي', statActive: 'سارية', statSuspended: 'موقوفة', statExpired: 'منتهية', statRevoked: 'ملغاة',
    search: 'بحث برقم الرخصة أو الاسم أو التخصص…', refresh: 'تحديث',
    colLicense: 'الرخصة', colPractitioner: 'الممارس', colSpecialty: 'التخصص', colExpiry: 'الانتهاء', colStatus: 'الحالة', colDoc: 'المستند', colActions: 'إجراءات',
    docYes: 'مرفق', docNo: 'غير مرفق', noLicenses: 'لا توجد رخص على السجل بعد.', connectFirst: 'اختر جهتك واضغط «اتصال» لتحميل البيانات من السجل.',
    heroTitle: 'إدارة رخص مزاولة المهنة الصحية على بلوكتشين مصرّح بها',
    heroText: 'تُصدر هيئة التخصصات الصحية الرخص، وتتحقق منها المستشفيات ووزارة الصحة. كل تغيير هو معاملة تعتمدها أغلبية الجهات، فلا تحتاج أي جهة للثقة بقاعدة بيانات تملكها جهة واحدة.',
    step1: 'الهيئة تصدر الرخصة وترفق ملف PDF. لا يُخزن على السلسلة إلا الـ SHA-256 ومعرّف IPFS.',
    step2: 'المستشفى يتحقق من رقم الرخصة والمستند مقابل السجل قبل التوظيف.',
    step3: 'وزارة الصحة تراجع التاريخ الكامل غير القابل للتلاعب لكل رخصة.',

    adminTitle: 'إدارة الرخص', adminSub: 'إصدار الرخص وإدارتها والاستعلام عنها.',
    issueTitle: 'إصدار رخصة جديدة', licenseId: 'رقم الرخصة', practitionerId: 'رقم هوية الممارس', practitionerName: 'اسم الممارس', specialty: 'التخصص',
    issueDate: 'تاريخ الإصدار', expiryDate: 'تاريخ الانتهاء', docFile: 'إرفاق مستند الرخصة (PDF، اختياري)', docCID: 'معرّف IPFS (اختياري)',
    issueHelp: 'تُحفظ بيانات الممارس وفق صلاحيات الجهة المختصة، ويمكن التحقق من المستندات بأمان.',
    issueBtn: 'إصدار الرخصة', submitting: 'جارٍ إرسال المعاملة…',
    manageTitle: 'إدارة رخصة موجودة', load: 'تحميل', currentState: 'الحالة الحالية', actions: 'الإجراءات',
    renew: 'تجديد', suspend: 'إيقاف', reinstate: 'إعادة تفعيل', revoke: 'إلغاء', newExpiry: 'تاريخ الانتهاء الجديد',
    stateHelp: 'الأزرار تتبع آلة حالات الرخصة: سارية ⇄ موقوفة، سارية ← مجددة، أي حالة ← ملغاة (نهائي).',
    attachTitle: 'إرفاق أو استبدال مستند الرخصة', attachBtn: 'حفظ المستند',
    roleNotice: 'إصدار الرخص وتعديلها متاحان للهيئة السعودية للتخصصات الصحية فقط. يمكنك الاطلاع على الرخص المسجلة.',
    issued: 'تم إصدار الرخصة {id}.', docAttached: 'تم إرفاق المستند بنجاح.', chooseDate: 'اختر تاريخ الانتهاء الجديد أولاً.',
    confirmRevoke: 'إلغاء الرخصة {id}؟ هذا الإجراء نهائي ولا يمكن التراجع عنه.', succeeded: 'نجح إجراء {action}. الحالة الجديدة:', failed: 'فشل إجراء {action}: {msg}',
    kStatus: 'الحالة', kPractitioner: 'الممارس', kPractitionerHash: 'بصمة الممارس (SHA-256 لرقم الهوية)', privateOnly: 'الاسم ورقم الهوية بيانات خاصة تراها الهيئة فقط', kSpecialty: 'التخصص', kDates: 'الإصدار / الانتهاء', kHash: 'hash المستند', kCID: 'معرّف IPFS', noDoc: 'لا يوجد مستند مرفق',
    computedNote: '(محسوبة من وقت المعاملة، غير مخزنة)',

    verifyTitle: 'التحقق من صحة الرخصة', verifySub: 'تحقق من صحة الرخصة والمستند المسجل.',
    verifyHelp: 'أدخل رقم الرخصة وارفع ملف PDF الذي استلمته. يحسب الـ API الـ SHA-256 للملف ويقارنه الـ chaincode بالـ hash المسجل على السجل. يمكنك أيضاً لصق رقم المعاملة المطبوع على الشهادة للتأكد من وجوده على السجل.',
    howVerificationWorks: 'كيف تتم عملية التحقق؟', historyEmptyText: 'أدخل رقم الرخصة لعرض سجل المعاملات.',
        verifyFile: 'مستند الرخصة (PDF، اختياري)',     txId: 'رقم مرجعي (اختياري)', verifyBtn: 'تحقق', querying: 'جارٍ الاستعلام من السجل…',
    valid: 'صالحة', invalid: 'غير صالحة', verifiedBy: 'تم التحقق بواسطة {org} في ',
    checks: 'الفحوصات', cHash: 'hash المستند يطابق السجل', cHashPass: 'الـ SHA-256 للملف المرفوع يساوي الـ docHash المخزن على السلسلة.', cHashFail: 'الملف معدّل أو ليس المستند المسجل.', cHashNoDoc: 'لا يوجد hash مستند مسجل لهذه الرخصة.', cHashSkip: 'لم يُقدم ملف أو hash.',
    cStatus: 'حالة الرخصة سارية', cStatusPass: 'الرخصة سارية (غير منتهية أو موقوفة أو ملغاة).', cStatusFail: 'الحالة الحالية: {status}.',
    cLast: 'آخر معاملة نفذتها الهيئة', cLastPass: 'الجهة المصدرة هي من نفذت آخر تغيير.', cLastFail: 'آخر تغيير لم تنفذه الجهة المصدرة.',
    cTx: 'رقم المعاملة موجود على السجل', cTxPass: 'موجود في تاريخ الرخصة ({event}).', cTxFail: 'رقم المعاملة غير موجود في تاريخ هذه الرخصة.', cTxSkip: 'لم يُقدم رقم معاملة.',
    secLicense: 'الرخصة', secDocument: 'المستند', secLedger: 'السجل', issuer: 'الجهة المصدرة',
    uploadedFile: 'الملف المرفوع', hashManual: '(تم إدخال الـ hash يدوياً)', uploadedHash: 'SHA-256 للملف المرفوع', ledgerHash: 'docHash على السجل', noneRecorded: 'غير مسجل',
    noFile: 'لم يُرفع ملف؛ تم تنفيذ فحوصات الحالة والسجل فقط.',
    lastTx: 'آخر معاملة', lastTxId: 'رقم آخر معاملة', versions: 'إصدارات السجل', fullHistory: 'السجل الكامل', checkedTx: 'رقم المعاملة المفحوص', found: 'موجود على السجل', notFound: 'غير موجود',
    by: 'بواسطة', expiredNote: 'الحالة «منتهية» لا تُخزن على السجل أبداً: يشتقها الـ chaincode من وقت المعاملة حتى تحسب كل الـ peers النتيجة نفسها.',
    rawReport: 'التقرير الخام (JSON)',

    historyTitle: 'سجل الرخصة', historySub: 'تتبّع جميع العمليات المسجلة على الرخصة.',
    historyHelp: 'كل كتابة على الرخصة هي معاملة مثبتة. الخط الزمني يأتي من تاريخ المفتاح في السجل (GetHistory)، فلا تستطيع أي جهة بمفردها تعديله أو حذفه.',
    showHistory: 'عرض السجل', txCount: '{n} معاملة على السجل', executedBy: 'نفذتها', byPolicy: '(الكتابة مقصورة على SCFHSMSP بواسطة الـ chaincode)', rawHistory: 'السجل الخام (JSON)',
    evLicenseIssued: 'إصدار الرخصة', evLicenseRenewed: 'تجديد الرخصة', evLicenseSuspended: 'إيقاف الرخصة', evLicenseReinstated: 'إعادة تفعيل الرخصة', evLicenseRevoked: 'إلغاء الرخصة', evDocumentAttached: 'إرفاق مستند', evLicenseUpdated: 'تحديث الرخصة', evLicenseDeleted: 'حذف الرخصة',
    sACTIVE: 'سارية', sSUSPENDED: 'موقوفة', sEXPIRED: 'منتهية', sREVOKED: 'ملغاة',
    footer: 'IT670 · جامعة القصيم · إدارة الرخص المهنية على Hyperledger Fabric',
  },
};

function currentLang() {
  try { return localStorage.getItem('lang') || 'ar'; } catch (_) { return 'ar'; }
}

function t(key, vars) {
  const lang = currentLang();
  let s = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

function applyI18n(root = document) {
  const lang = currentLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

function setLang(lang) {
  try { localStorage.setItem('lang', lang); } catch (_) { /* ignore */ }
  location.reload();
}

window.I18n = { t, applyI18n, setLang, currentLang };
