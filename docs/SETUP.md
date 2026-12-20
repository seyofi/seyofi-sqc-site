# إعداد Firebase والنشر

هذه الخطوات تخص صاحب الحسابات. الأفضل أن تكون كل الحسابات باسم الشركة، والمطور مضاف كعضو.

## 1. مشاريع Firebase
1. أنشئ مشروعين: `sqc-site-dev` و `sqc-site-prod`.
2. فعّل خطة Blaze وضع حد ميزانية وتنبيهات (مثلًا 20 دولار شهريًا).
3. Firestore: أنشئ قاعدة `(default)` في الموقع `me-central2` (الدمام). الموقع لا يتغير بعد الإنشاء، ولازم يطابق `REGION` في `functions/src/config.ts`.
4. Storage: أنشئ الـ bucket في نفس المنطقة.
5. Authentication: فعّل Email/Password فقط. لا تفعّل التسجيل الذاتي في الواجهة، الحسابات تنشأ من صفحة الإدارة.
6. أضف تطبيق ويب، وانسخ إعداداته إلى `apps/web/.env.local` مع `NEXT_PUBLIC_USE_EMULATORS=false`.
7. حدّث `.firebaserc` بمعرفات المشاريع.

## 2. أول مدير نظام
بعد النشر، أنشئ أول مستخدم من لوحة Firebase، ثم أعطه الدور مرة واحدة بسكربت إداري (claims: `{ "orgId": "sqc", "role": "admin" }`) ووثيقة `users/{uid}`. بعدها كل الدعوات من صفحة الإدارة.

## 3. النشر
```bash
pnpm build
firebase deploy --project sqc-site-dev --only firestore,storage,functions,hosting
```

## 4. تطبيق الجوال
1. التطبيق مربوط الآن بمشروع `sqc-site` في حساب Expo الخاص بالمطور (`owner: seyofi` و `extra.eas.projectId` في `app.json`). عند التسليم ننقل المشروع لحساب Expo باسم الشركة، أو نغيّر `owner` و `projectId` ونشغّل `eas init` داخل `apps/field`.
2. المعرّف `com.sqceng.site` في `app.json` (غيّره لو الشركة تفضّل غيره).
3. حسابا Apple Developer و Google Play كمنظمة يحتاجان رقم D-U-N-S للشركة.
4. للنشر غير المدرج في App Store (للموظفين والشركاء) اطلب Unlisted distribution من Apple بعد أول مراجعة.

## 5. قبل الإطلاق
- سياسة خصوصية وطريقة لطلب حذف الحساب.
- حساب تجريبي لمراجعي المتاجر.
- مراجعة مكان تخزين البيانات مع الشركة وعقود عملائها.
