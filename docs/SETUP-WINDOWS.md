# تشغيل SQC Site على جهاز ويندوز (مجانًا، بدون حسابات Firebase)

هذا الدليل يشغّل النظام كاملًا على جهازك بنظام وهمي: محاكيات Firebase (Auth و Firestore و Functions و Storage) تعمل على الكمبيوتر ببيانات تجريبية، وبوابة الويب في المتصفح، وتطبيق المهندس على جوالك عبر Expo Go. لا يحتاج بطاقة ولا خطة Blaze ولا أي اشتراك.

## 1. البرامج المطلوبة (مرة واحدة)

افتح PowerShell وشغّل:

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.22 -e
winget install --id EclipseAdoptium.Temurin.25.JDK -e
```

| البرنامج | لماذا | ملاحظة |
|---|---|---|
| Git | لتنزيل المستودع | يأتي معه Git Credential Manager، فيفتح لك صفحة دخول GitHub عند أول `git clone` |
| Node.js 22 | تشغيل كل شيء | نفس الإصدار المستخدم في CI |
| Java 25 (Temurin JDK) | محاكيات Firebase تحتاج Java | بدونه يفشل `pnpm emulators` |
| pnpm 10 | مدير الحزم للمستودع | يُثبت بعد Node (تحت) |
| Expo Go على الجوال | تشغيل تطبيق المهندس | من Google Play أو App Store |

بعد التثبيت **أغلق PowerShell وافتحه من جديد** حتى تظهر الأوامر الجديدة، ثم:

```powershell
npm install -g pnpm@10.28.0
git config --global core.longpaths true
node -v; pnpm -v; java -version
```

المتوقع: `v22.x`، و`10.28.0`، و`openjdk version "25..."`.

لا تحتاج تثبيت Firebase CLI عالميًا: المستودع فيه `firebase-tools` ويُشغَّل من داخله.

## 2. تنزيل المستودع وتجهيزه

ضع المستودع في مسار قصير (المسارات الطويلة تسبب مشاكل في ويندوز):

```powershell
mkdir C:\dev; cd C:\dev
git clone https://github.com/seyofi/seyofi-sqc-site
cd seyofi-sqc-site
pnpm install
pnpm --filter @sqc/shared build
pnpm --filter @sqc/functions build
```

## 3. التشغيل اليومي (نوافذ PowerShell داخل `C:\dev\seyofi-sqc-site`)

**النافذة 1: المحاكيات**
```powershell
pnpm emulators:keep
```
- أول مرة يسألك ويندوز عن الجدار الناري لـ Node.js و Java: اختر **Private networks** واضغط Allow. بدون هذا لن يتصل الجوال.
- `emulators:keep` يحفظ البيانات في مجلد `.emulator-data` عند الإغلاق ويرجعها في المرة القادمة. اضغط Ctrl+C **مرة واحدة فقط** وانتظر حتى ينتهي الحفظ، لأن الضغطة الثانية تقطع الحفظ. `pnpm emulators` يبدأ فارغًا كل مرة.
- واجهة المحاكي (ترى فيها المستخدمين والبيانات): http://localhost:4000

**النافذة 2: البيانات التجريبية (مرة واحدة بعد أول تشغيل، أو كلما بدأت فارغًا)**
```powershell
pnpm seed
```

**النافذة 3: بوابة الويب**
```powershell
pnpm dev:web
```
افتح http://localhost:3000

**النافذة 4: تطبيق الجوال**
```powershell
pnpm dev:field
```
- يظهر رمز QR. على أندرويد امسحه من داخل Expo Go، وعلى الآيفون امسحه بالكاميرا.
- الجوال والكمبيوتر لازم يكونوا على **نفس شبكة الواي فاي**، وشبكة ويندوز مضبوطة كـ **Private**.
- التطبيق يتصل تلقائيًا بالمحاكيات على الكمبيوتر. لو لم يتصل، اعرف عنوان الكمبيوتر بـ `ipconfig` (IPv4 Address، مثل `192.168.1.20`) وأنشئ الملف `apps\field\.env` فيه:
  ```
  EXPO_PUBLIC_EMULATOR_HOST=192.168.1.20
  ```
  ثم أعد تشغيل `pnpm dev:field`.

## 4. الحسابات التجريبية

كلمة المرور لكل الحسابات: `Demo@12345`

| الدور | البريد | أين يجرّب |
|---|---|---|
| مدير النظام | admin@sqc.demo | الويب: الإدارة، دعوة مستخدمين، المشاريع |
| مدير المشروع | pm@sqc.demo | الويب أو الجوال: اعتماد التقارير ونشرها |
| مهندس إشراف | eng1@sqc.demo | الجوال: تقرير يومي بالصور، ملاحظات عدم مطابقة |
| مهندسة إشراف (مشروع آخر) | eng2@sqc.demo | للتأكد أنها لا ترى مشاريع غيرها |
| العميل | client@sqc.demo | الويب: يرى التقارير المنشورة فقط |

مسار تجربة سريع: ادخل بالجوال كـ `eng1` وأرسل تقريرًا يوميًا بصورة، ثم ادخل بالويب كـ `pm` واعتمده وانشره، ثم ادخل كـ `client` وتأكد أنه ظهر، واطبعه PDF. وجرّب من صفحة المشروع زر "+ قائمة فحص": اختر قائمة، وأجب على كل البنود، ولو في بند غير مطابق اكتب ملاحظة، وبعدها تقدر تفتح منها ملاحظة عدم مطابقة. وفي أعلى صفحة المشروع زر "التقرير الأسبوعي" يفتح تقرير الأسبوع للعميل وتطبعه PDF.

لو شغّلت `pnpm seed` قبل هذا التحديث وتستخدم `emulators:keep`، امسح مجلد `.emulator-data` وشغّل `pnpm seed` من جديد عشان تظهر القوائم التجريبية.

## 5. هل أحتاج Android Studio؟

**لا، ليس الآن.** جوالك مع Expo Go يكفي لكل التجربة والتطوير الحالي.

تحتاجه فقط في حالتين:
1. **تريد محاكي أندرويد على الكمبيوتر بدل جوالك.** ثبّت Android Studio، وأنشئ جهازًا من Device Manager، وشغّله، ثم اضغط `a` في نافذة `pnpm dev:field`. يحتاج تقريبًا 10 GB مساحة و 16 GB ذاكرة ليعمل براحة، ويحتاج تفعيل Virtualization في الـ BIOS.
2. **مرحلة العمل الكامل بدون إنترنت** (`@react-native-firebase`)، لأنها تحتاج Development Build وليس Expo Go. هنا خياران: بناء محلي بـ Android Studio (`npx expo run:android`)، أو بناء سحابي بـ EAS (فيه باقة مجانية محدودة) بدون Android Studio.

لا يوجد محاكي آيفون على ويندوز. للآيفون استخدم Expo Go على آيفون حقيقي.

## 6. الفحوصات قبل أي رفع

```powershell
pnpm test
pnpm typecheck
pnpm build
pnpm e2e      # يشغّل المحاكيات والبيانات ثم 19 فحصًا بكل الأدوار
```

## 7. مشاكل شائعة

| المشكلة | الحل |
|---|---|
| `java` غير معروف أو المحاكيات تقول Java قديم | أغلق PowerShell وافتحه. تأكد `java -version` يعطي 25 |
| الجوال يفتح التطبيق لكن الدخول يفشل أو يعلق | الجدار الناري أو الشبكة: اجعل الشبكة Private واسمح لـ Node.js و Java، أو اضبط `EXPO_PUBLIC_EMULATOR_HOST` |
| Expo Go يقول إن إصدار المشروع غير مدعوم | المشروع على Expo SDK 58. حدّث Expo Go من المتجر. لو المتجر صار على SDK أحدث، نرقّي المشروع |
| واي فاي الشركة يمنع الأجهزة من رؤية بعضها | شغّل نقطة اتصال من الجوال ووصّل الكمبيوتر عليها |
| خطأ أثناء `pnpm install` عن `re2` أو `node-gyp` | ثبّت Visual Studio Build Tools (Desktop development with C++) ثم أعد `pnpm install` |
| المنفذ 8080 أو 3000 مستخدم | أغلق البرنامج الذي يستخدمه، أو أعد تشغيل الجهاز |
