// Wonder Bloom Nursery — language switch (AR/EN, RTL/LTR) + dark/light mode
(function () {
  const DICT = {
    // shell
    'نظام إدارة الحضانة': 'Nursery management system',
    'نظام إدارة الحضانة — شاشة دخول واحدة، والنظام يفتح لكل مستخدم الشاشة الخاصة به.':
      'Nursery management system — one sign-in screen, and each user gets their own screen.',
    'شاشة دخول واحدة، والنظام يفتح لكل مستخدم الشاشة الخاصة به': 'One sign-in screen, and each user gets their own screen',
    'نورتوا Wonder Bloom': 'Welcome to Wonder Bloom',
    'جارٍ التحميل…': 'Loading…',
    'خروج': 'Sign out',
    'دخول': 'Sign in',
    'حفظ': 'Save',
    'حفظ التعديلات': 'Save changes',
    'تعديل': 'Edit',
    'تعديل بيانات': 'Edit details',
    'تعديل حساب': 'Edit account',
    'حذف': 'Delete',
    'إضافة': 'Add',
    'إلغاء': 'Cancel',
    'إضافة طفل': 'Add child',
    'تقرير': 'Report',
    'واتساب': 'WhatsApp',
    'ملاحظات': 'Notes',
    'التاريخ': 'Date',
    'الحضور': 'Attendance',
    'حاضر': 'Present',
    'غائب': 'Absent',
    'متأخر': 'Late',
    'بإذن': 'Excused',
    'الحالة الدراسية': 'Academic status',
    'الحالة الصحية': 'Health status',
    'الطعام': 'Food',
    'النوم': 'Sleep',
    'دراسي': 'Academic',
    'صحي': 'Health',
    'أكل': 'Food',
    'نوم': 'Sleep',
    'الطفل': 'Child',
    'الأطفال': 'Children',
    'اسم الطفل': 'Child name',
    'كود الطفل': 'Child ID',
    'الفصل': 'Class',
    'تاريخ الميلاد': 'Date of birth',
    'صورة الطفل': 'Child photo',
    'الأب': 'Father',
    'الأم': 'Mother',
    'تليفون الأب': "Father's phone",
    'تليفون الأم': "Mother's phone",
    'ولي الأمر (الأب)': 'Guardian (father)',
    'ولي الأمر (الأم)': 'Guardian (mother)',
    'الهاتف': 'Phone',
    'الاسم': 'Name',
    'البريد': 'Email',
    'البريد الإلكتروني': 'Email',
    'كلمة المرور': 'Password',
    'كلمة المرور الجديدة (6 أحرف على الأقل)': 'New password (at least 6 characters)',
    'الدور': 'Role',
    'صاحب الحضانة': 'Nursery owner',
    'موظف': 'Employee',
    'ولي أمر': 'Parent',
    'الحسابات': 'Accounts',
    'السجل اليومي': 'Daily record',
    'ملف طفلي': 'My child',
    'الخيارات': 'Options',
    'قوائم الخيارات': 'Option lists',
    'الموظف يختار من هذه القوائم بدل ما يكتب بنفسه': 'Staff pick from these lists instead of typing',
    'الموظف يختار من هذه القوائم بدل ما يكتب بنفسه، وأنت اللي بتحدد الخيارات': 'Staff pick from these lists instead of typing, and you set the options',
    'تقدم': 'Progress',
    '— اختر —': '— Select —',
    'لازم تختار كل الحقول قبل الحفظ': 'Choose every field before saving',
    'فيه سجل محفوظ للنهارده — الحفظ هيستبدله.': 'A record is already saved for today — saving will replace it.',
    'ملاحظات (اختياري)': 'Notes (optional)',
    'غائب اليوم (تلقائي)': 'Absent today (automatic)',
    'غائب (تلقائي — مفيش سجل)': 'Absent (automatic — no record)',
    'حاضر اليوم': 'Present today',
    'غائب اليوم': 'Absent today',
    'متأخر اليوم': 'Late today',
    'بإذن اليوم': 'Excused today',
    'جارٍ التنفيذ…': 'Working…',
    'رجوع للأطفال': 'Back to children',
    'الرقم القومي': 'National ID',
    'الرقم القومي (الأب)': "Father's national ID",
    'الرقم القومي (الأم)': "Mother's national ID",
    'ربط ولي أمر': 'Link guardian',
    'الصفة': 'Relationship',
    'نورت النظام': 'Welcome',
    'الرسم الشهري': 'Monthly fee',
    'الموظف يختار من هذه القوائم بدل ما يكتب بنفسه، وأنت اللي بتحدد الخيارات.': 'Staff pick from these lists instead of typing, and you set the options.',
    'إضافة خيار': 'Add option',
    'خيار جديد': 'New option',
    'لا خيارات بعد': 'No options yet',
    'حذف الخيار': 'Delete option',
    'الرسم': 'Fee',
    'الاشتراك الشهري': 'Monthly fee',
    'الرسم الشهري': 'Monthly fee',
    'حالة الدفع': 'Payment status',
    'مدفوع': 'Paid',
    'غير مدفوع': 'Unpaid',
    'مقفل': 'Locked',
    'آخر موعد للسداد': 'Payment due date',
    'آخر موعد': 'Due date',
    'ج.م': 'EGP',
    'ادفع عبر إنستاباي': 'Pay with InstaPay',
    'تسجيل كمُدفوع': 'Mark as paid',
    'تحويل لغير مدفوع': 'Mark as unpaid',
    'تم تحديث حالة الدفع': 'Payment status updated',
    'ثابت': 'Fixed',
    'تقييم التقدم': 'Progress rating',
    'تقييم التقدم (١ ضعيف - ٥ ممتاز)': 'Progress rating (1 weak - 5 excellent)',
    'حفظ سجل اليوم': 'Save today\'s record',
    'آخر دخول': 'Last sign-in',
    'اللي مدفعوش': 'Unpaid',
    'الإيراد': 'Revenue',
    'إجمالي المتأخرات': 'Total outstanding',
    'ولي الأمر': 'Guardian',
    'المبلغ': 'Amount',
    'آخر موعد للسداد': 'Payment due date',
    'فتح الملف': 'Open file',
    'كل الأطفال مدفوعين.': 'Every child is paid.',
    'مفيش تليفون محفوظ للأب على الملف': 'No phone saved for the father on this file',
    'من تاريخ': 'From date',
    'لتاريخ': 'To date',
    'اعرض الإيراد': 'Show revenue',
    'الإجمالي': 'Total',
    'عدد الأطفال': 'Children count',
    'الإيراد محسوب من كل دفعة شهرية اتسجلت في الفترة دي (تاريخ السداد)، وبيفضل محفوظ حتى لو الطفل اتمسح.': 'Revenue counts every monthly payment recorded in this range (by payment date), and it stays recorded even if the child is deleted.',
    'عدد الدفعات': 'Payments',
    'طفل محذوف': 'Deleted child',
    'مفيش مدفوعات في الفترة دي': 'No payments in this period',
    'أول يوم في الفترة اللي عايز تحسبها.': 'First day of the period you want.',
    'آخر يوم في الفترة.': 'Last day of the period.',
    'الإيراد محسوب من الأطفال المدفوعين اللي آخر موعد للسداد بتاعهم داخل الفترة، بمبلغ الاشتراك الشهري المسجل على ملف الطفل.': 'Revenue counts paid children whose payment due date falls inside the period, using the monthly fee saved on the child file.',
    'حالة أولياء الأمور': 'Guardian case',
    'الأب والأم': 'Both parents',
    'الأب بس': 'Father only',
    'الأم بس': 'Mother only',
    'الاسم الأول للطفل': "Child's first name",
    'اسم الجد': "Grandfather's name",
    'اسم العائلة': 'Family name',
    'اسم الأب (ولي الأمر)': "Father's name (guardian)",
    'اسم الأم (ولي الأمر)': "Mother's name (guardian)",
    'تليفون الأب': "Father's phone",
    'تليفون الأم': "Mother's phone",
    'اسم الطفل الأول بس، من غير اسم الأب.': "The child's first name only, without the father's name.",
    'اسم والد الطفل.': "The child's father's name.",
    'اسم جد الطفل (أبو الأب).': "The child's grandfather (father's father).",
    'اسم العائلة أو اللقب.': 'Family name or surname.',
    'الحضانة بتقبل من ٣ شهور لحد ٦ سنين، فالتاريخ محدود بالمدى ده.': 'The nursery takes children from 3 months to 6 years, so the date is limited to that range.',
    'اسم الفصل زي KG1 أو KG2 أو حضانة صغرى.': 'Class name such as KG1, KG2 or baby class.',
    '١٤ رقم بالظبط، أرقام بس. لو مش متاح سيبه فاضي.': 'Exactly 14 digits, numbers only. Leave it empty if unavailable.',
    'المبلغ بالجنيه اللي بيتحصّل كل شهر.': 'Monthly amount collected in EGP.',
    'اختار "الأب بس" أو "الأم بس" لو واحد بس هو المسؤول.': 'Pick "Father only" or "Mother only" when a single guardian is responsible.',
    'بيتعبى أوتوماتيك من الاسم الرباعي، وتقدر تعدله.': 'Filled automatically from the four-part name, and you can edit it.',
    'رقم موبايل الأب، أرقام بس (٨ لـ ١٥ رقم).': "Father's mobile, numbers only (8 to 15 digits).",
    'اسم الأم زي ما تحب يظهر في الملف.': 'The mother name as you want it shown on the file.',
    'رقم موبايل الأم، أرقام بس (٨ لـ ١٥ رقم).': "Mother's mobile, numbers only (8 to 15 digits).",
    'عنوان سكن الطفل (اختياري).': "The child's home address (optional).",
    'أي حاجة مهمة عن صحة الطفل (اختياري).': 'Anything important about the child health (optional).',
    'صورة واضحة للوجه (اختياري).': 'A clear photo of the face (optional).',
    'لم يدخل بعد': 'Not signed in yet',
    'اختر ولي الأمر (الأب أو الأم) وأنشئ له حساب دخول، أو اربط حساب موجود بنفس التليفون.': 'Choose the guardian (father or mother) and create a sign-in for them, or link an existing account with the same phone.',
    'متسجل النهارده — اضغط للتعديل': 'Recorded today — tap to edit',
    'لسه متملوش — اضغط لتسجيل متابعة النهارده': 'Not filled yet — tap to record today',
    'لازم تختار كل الحقول قبل الحفظ': 'Choose every field before saving',
    'آخر السجلات': 'Latest records',
    'لا سجلات بعد': 'No records yet',
    'السجل غير موجود': 'Record not found',
    'تم حفظ السجل': 'Record saved',
    'جارٍ الحفظ': 'Saving',
    'أضف طفلاً أولاً': 'Add a child first',
    'لا يوجد أطفال مطابقون': 'No matching children',
    'ابحث بالكود أو الاسم أو رقم تليفون الأب أو الأم': "Search by ID, name, or father's / mother's phone",
    'لا يوجد تقييم تقدم بعد': 'No progress rating yet',
    'في تحسن': 'Improving',
    'محتاج متابعة': 'Needs follow-up',
    'تقرير الحالة اليومية': 'Daily status report',
    'إرسال التقرير على واتساب': 'Send the report on WhatsApp',
    'اختر الرقم اللي هيتبعت عليه': 'Choose which number to send to',
    'مفيش رقم تليفون محفوظ لولي الأمر على الملف': 'No guardian phone number saved on file',
    'صاحب الحضانة ينشئ حسابات الموظفين وأولياء الأمور': 'The owner creates employee and parent accounts',
    'الموظف ينشئ حسابات أولياء الأمور فقط': 'An employee can create parent accounts only',
    'إنشاء حساب': 'Create account',
    'إنشاء الحساب': 'Create the account',
    'تم إنشاء الحساب': 'Account created',
    'تم إنشاء حساب صاحب الحضانة': 'Owner account created',
    'تعذر إنشاء الحساب': 'Could not create the account',
    'تعذر إنشاء': 'Could not create',
    'أول تشغيل: إنشاء حساب صاحب الحضانة': 'First run: create the nursery owner account',
    'بيانات الدخول غير صحيحة': 'Wrong email or password',
    'هذا الحساب غير مفعّل في النظام. تواصل مع صاحب الحضانة': 'This account is not active. Contact the nursery owner',
    'لا يوجد طفل مرتبط بحسابك. تواصل مع الحضانة': 'No child is linked to your account. Contact the nursery',
    'لا يوجد حساب مرتبط': 'No linked account',
    'تم إنشاء': 'Created',
    'تم الحذف': 'Deleted',
    'تم حفظ التعديلات': 'Changes saved',
    'تمت إضافة الطفل': 'Child added',
    'تم حذف الحساب': 'Account deleted',
    'تم تغيير كلمة المرور': 'Password changed',
    'تم تحميل': 'Downloaded',
    'حذف الطفل وكل سجلاته؟': 'Delete the child and all their records?',
    'حذف هذا الحساب نهائياً؟': 'Delete this account permanently?',
    'صباح الخير': 'Good morning',
    'مساء الخير': 'Good evening',
    'نورت النظام': 'Welcome',
    'تم إيقاف الوصول لسجلات الطفل لعدم السداد بعد مهلة الخمسة أيام. بعد السداد يعود الوصول مباشرة':
      "Access to the child's records is paused because payment is overdue by more than five days. Access returns as soon as payment is made",
    'اللغة': 'Language',
    'الوضع الليلي': 'Dark mode',
    'الوضع النهاري': 'Light mode',
    'الرقم القومي للطفل': "Child's national ID",
    'العنوان': 'Address',
    'ملاحظات (حساسية/تنبيهات)': 'Notes (allergies / alerts)',
    'ولي الأمر (الأب)': 'Guardian (father)',
    'ولي الأمر (الأم)': 'Guardian (mother)',
    'اسم ولي الأمر': "Parent's name",
    'تليفون ولي الأمر': "Parent's phone",
    'إنشاء حساب ولي أمر': 'Create parent account',
    'لو التليفون مسجّل قبل كده، النظام هيربط الحساب الموجود بدل ما يعمل حساب جديد.':
      'If the phone is already registered, the existing account is linked instead of creating a new one.',
    'إلغاء الربط': 'Unlink',
    'تم إنشاء الحساب. ابعت البيانات دي لولي الأمر:': 'Account created. Send these details to the parent:',
    'إرسال على واتساب': 'Send on WhatsApp',
    'رقم الدخول': 'Login phone',
    'كلمة مرور مؤقتة': 'Temporary password',
    'تم ربط حساب ولي أمر موجود': 'Linked an existing parent account',
    'تمت إضافة الطفل وربط حساب ولي أمر موجود': 'Child added and an existing parent account linked',
    'اكتب اسم ولي الأمر': "Enter the parent's name",
    'رقم التليفون غير صحيح': 'Invalid phone number',
    'تغيير كلمة المرور': 'Change password',
    'دي أول مرة تدخل بحسابك. حدّد كلمة مرور جديدة قبل ما تكمل.':
      'This is your first sign-in. Set a new password before you continue.',
    'كلمة المرور الجديدة (6 أحرف على الأقل)': 'New password (at least 6 characters)',
    'تأكيد كلمة المرور': 'Confirm password',
    'حفظ كلمة المرور': 'Save password',
    'كلمتا المرور غير متطابقتين': 'The passwords do not match',
    'تم تغيير كلمة المرور': 'Password changed',
    'البريد الإلكتروني أو رقم التليفون': 'Email or phone number',
    'اسم الطفل (رباعي)': "Child's full name (four parts)",
    'اكتب الاسم الرباعي: الاسم الأول واسم الأب واسم الجد واللقب.': 'Enter the four-part name: first name, father, grandfather and family name.',
    'اسم الطفل لازم يكون رباعي (٤ أجزاء على الأقل)': "The child's name must have four parts",
    'إعادة تعيين كلمة المرور': 'Reset password',
    'الحالة:': 'Status:',
    'الحساب مفعّل': 'Account active',
    'كلمة المرور مؤقتة — لم يغيّرها بعد': "Temporary password — not changed yet",
    'آخر دخول:': 'Last sign-in:',
    'لم يدخل بعد': 'Never signed in',
    'نسخ': 'Copy',
    'تم النسخ': 'Copied',
    'تعذر النسخ': 'Could not copy',
    'لسه متملوش': 'Not filled yet',
    'لسه متملوش — متابعة النهارده': "Today's follow-up is not filled yet",
    'لسه متملوش (مفيش متابعة النهارده)': 'Not filled yet (no follow-up today)',
    'معاد تجديد المصاريف الجاي': 'Next fee renewal',
    'معاد تجديد المصاريف الجاي:': 'Next fee renewal:',
    'تطور التقدم': 'Progress trend',
    'ابحث بالكود أو الاسم أو الرقم القومي أو تليفون ولي الأمر': 'Search by ID, name, national ID or guardian phone',
    '+ إضافة طفل': '+ Add child',
    'تعديل البيانات': 'Edit details',
    'حسابات أولياء الأمور': 'Parent accounts',
    'آخر السجلات': 'Latest records',
    'اسم الأب': "Father's name",
    'اسم الأم': "Mother's name",
    'تليفون ولي الأمر (من ملف الطفل)': "Parent's phone (from the child's file)",
    'مفيش تليفون محفوظ لولي الأمر ده على ملف الطفل.': "No phone is saved for this guardian on the child's file.",
    'إضافة التليفون من تعديل بيانات الطفل': 'Add the phone from Edit child',
    'آخر تقييم للتقدم': 'Latest progress score',
    'أول تقييم': 'First score',
    'زي آخر تقييم': 'Same as last score',
    'التقارير': 'Reports',
    'نوع التقرير': 'Report type',
    'نشاط الموظفين': 'Employee activity',
    'نشاط أولياء الأمور': 'Parent activity',
    'نشاط الموظفين: عدد السجلات اللي كتبها كل موظف في الفترة. نشاط أولياء الأمور: دخولهم وفتحهم لملف الطفل.': 'Employee activity: how many records each employee wrote in the range. Parent activity: their sign-ins and whether they opened the child file.',
    'اعرض التقرير': 'Show report',
    'عدد السجلات': 'Records',
    'اليوم': 'Day',
    'الأطفال:': 'Children:',
    'أيام مفيهاش سجلات:': 'Days with no records:',
    'تاريخ السداد': 'Payment date',
    'الإيراد محسوب من الأطفال اللي اتدفعوا فعلاً في الفترة دي (تاريخ السداد)، بمبلغ الاشتراك الشهري المسجل على ملف الطفل': 'Revenue counts children actually paid within this range (by payment date), at the monthly fee saved on the child record.',
    'الإيراد محسوب من الأطفال اللي اتدفعوا فعلاً في الفترة دي (تاريخ السداد)، بمبلغ الاشتراك الشهري المسجل على ملف الطفل.': 'Revenue counts children actually paid within this range (by payment date), at the monthly fee saved on the child record.',
    'ولي الأمر': 'Guardian',
    'التليفون': 'Phone',
    'آخر دخول': 'Last sign-in',
    'عدد الدخول': 'Sign-ins',
    'آخر فتح لملف الطفل': 'Last child-file open',
    'مرات فتح الملف': 'File opens',
    'مفيش سجلات في الفترة دي.': 'No records in this range.',
    'مفيش حسابات أولياء أمور': 'No guardian accounts',
    'غير معروف': 'Unknown',
    'بواسطة': 'By',
    'لو الرقم ده متسجل قبل كده، النظام هيربط الحساب الموجود بدل ما يعمل حساب جديد': 'If this phone already has an account, the app links the existing account instead of creating a new one.',
    'افتراضيًا أول يوم في الشهر.': 'Defaults to the first day of the month.',
    'افتراضيًا آخر يوم في الشهر.': 'Defaults to the last day of the month.',
    'أيام مفيهاش سجلات': 'Days with no records',
    'مفيش': 'None',


    'إنشاء حساب موظف': 'Create employee account',
    'الحساب هنا للموظفين بس. حسابات أولياء الأمور بتتعمل من جوه ملف الطفل.': 'Accounts here are for employees only. Parent accounts are created inside the child file.',
    'حسابات أولياء الأمور بتتعمل من ملف الطفل.': 'Parent accounts are created from the child file.',
    'بحث': 'Search',
    'اكتب أي جزء من الاسم أو البريد أو التليفون.': 'Type any part of the name, email or phone.',
    'نوع الحساب': 'Account type',
    'كل الحسابات': 'All accounts',
    'ابحث بالاسم أو الإيميل أو التليفون': 'Search by name, email or phone',
    'الإيميل': 'Email',
    'الكود': 'Code',
    'الاسم الأول للطفل *': 'Child first name *',
    'اسم الأب *': 'Father name *',
    'اسم الجد *': 'Grandfather name *',
    'اسم العائلة *': 'Family name *',
    'تاريخ الميلاد *': 'Date of birth *',
    'النوع': 'Gender',
    '— اختياري —': '— Optional —',
    '— اختر —': '— Select —',
    'النوع *': 'Gender *',
    'مطلوب — بيظهر في ملف الطفل وقايمة الأطفال.': 'Required — shown on the child file and in the children list.',
    'النوع مطلوب — اختر ذكر أو أنثى': 'Gender is required — pick male or female',
    'ذكر': 'Male',
    'أنثى': 'Female',
    'اختياري — لو محتاجه بيظهر في ملف الطفل وقايمة الأطفال.': 'Optional — shown on the child file and in the children list.',
    'الفصل *': 'Class *',
    'الاشتراك الشهري *': 'Monthly fee *',
    'حالة أولياء الأمور *': 'Guardian status *',
    'العنوان *': 'Address *',
    'عنوان سكن الطفل مطلوب: المدينة والشارع ورقم العمارة.': 'The child home address is required: city, street and building number.',
    'اختياري — لو كتبته لازم يكون إيميل صح (مثال: name@example.com).': 'Optional — if you fill it, it must be a valid email (e.g. name@example.com).',
    'ممتاز': 'Excellent',
    'جيد جدًا': 'Very good',
    'جيد جدا': 'Very good',
    'جيد': 'Good',
    'يحتاج متابعة': 'Needs follow-up',
    'بصحة جيدة': 'Healthy',
    'برد بسيط': 'Mild cold',
    'يحتاج متابعة طبية': 'Needs medical follow-up',
    'أكل كامل': 'Ate the full meal',
    'أكل جزء من الوجبة': 'Ate part of the meal',
    'لم يأكل': 'Did not eat',
    'نام جيدًا': 'Slept well',
    'نام قليلًا': 'Slept a little',
    'لم ينم': 'Did not sleep',
    '14 رقم': '14 digits',
    'المدينة، الشارع، رقم العمارة': 'City, street, building number',
    'حساسية من الألبان، تنبيهات صحية': 'Dairy allergy, health notes',
  };
  const PATTERNS = [
    [/^تقدم (\d+)\/5$/, 'Progress $1/5'],
    [/^↑ في تحسن$/, '↑ Improving'],
    [/^↓ محتاج متابعة$/, '↓ Needs follow-up'],
    [/^آخر تقييم للتقدم (\d+) من 5$/, 'Latest progress score $1 of 5'],
    [/^زاد (\d+) عن آخر تقييم$/, 'Up $1 from the last score'],
    [/^قل (\d+) عن آخر تقييم$/, 'Down $1 from the last score'],
    [/^من (\d+)$/, 'of $1'],
    [/^الأطفال \((\d+)\)$/, 'Children ($1)'],
    [/^تم تحميل (.+)$/, 'Downloaded $1'],
    [/^تعذر إنشاء PDF: (.+)$/, 'Could not create the PDF: $1'],
    [/^تمت إضافة (.+)$/, 'Added $1'],
    [/^(.+) · نورت النظام$/, '$1 · Welcome'],
    [/^(صباح الخير|مساء الخير)، (.+)$/, (m) => (m[1] === 'صباح الخير' ? 'Good morning, ' : 'Good evening, ') + m[2]],
    [/^إجمالي المتأخرات: (.+) · اضغط على الكارت تشوف باقي بيانات الطفل\.$/, 'Total outstanding: $1 · tap a card for the rest of the child data'],
    [/^اللي مدفعوش \((\d+)\)$/, 'Unpaid ($1)'],
    [/^بواسطة (.+)$/, 'by $1'],
    [/^(.+) — (\d+) سجل$/, '$1 — $2 records']
  ];

  const lang = () => (localStorage.getItem('wb_lang') || 'ar');
  const theme = () => (localStorage.getItem('wb_theme') || 'light');

  function trCore(core) {
    if (DICT[core]) return DICT[core];
    for (const [re, rep] of PATTERNS) {
      const m = core.match(re);
      if (m) {
        if (typeof rep === 'function') return rep(m);
        return rep.replace(/\$(\d)/g, (_, i) => m[Number(i)] || '');
      }
    }
    const lab = core.match(/^(.+?):(\s*)([\s\S]*)$/);
    if (lab) {
      const l = trCore(lab[1].trim());
      if (l !== lab[1].trim()) return l + ':' + lab[2] + lab[3];
    }
    const emd = core.match(/^(.+?)\s+—\s+([\s\S]+)$/);
    if (emd) {
      const l = trCore(emd[1]);
      if (l !== emd[1]) return l + ' — ' + emd[2];
    }
    const dash = core.match(/^—\s*([\s\S]+)$/);
    if (dash) {
      const r = trCore(dash[1]);
      if (r !== dash[1]) return '— ' + r;
    }
    const punct = core.match(/^([\s\S]*?)([\.،؟!:]+)$/);
    if (punct) {
      const r = trCore(punct[1]);
      if (r !== punct[1]) return r + punct[2];
    }
    // inline labels inside a longer line, e.g. "الفصل: KG2 · الرسم: 1500 ج.م"
    let any = false;
    let out = core.replace(/([\u0600-\u06FF][^:\u060C\u00B7]{0,40}?):/g, (m0, lab) => {
      const t = DICT[lab.trim()];
      if (t) { any = true; return m0.replace(lab.trim() + ':', t + ':'); }
      return m0;
    });
    if (/ج\.م/.test(out)) { out = out.replace(/ج\.م/g, 'EGP'); any = true; }
    if (/متأخر \d+ يوم/.test(out)) { out = out.replace(/متأخر (\d+) يوم/g, '$1 days late'); any = true; }
    if (any) return out;
    // value segments, e.g. "Academic: جيد · Health: بصحة جيدة"
    if (core.indexOf(' · ') !== -1) {
      let changed = false;
      const parts = core.split(' · ').map(seg => {
        const m = seg.match(/^(.+?):\s*([\s\S]*)$/);
        if (m) {
          const lab = trCore(m[1].trim());
          const val = m[2].trim();
          const valT = DICT[val];
          if (lab !== m[1].trim() || valT) { changed = true; return lab + ': ' + (valT || val); }
          return seg;
        }
        const s2 = DICT[seg.trim()];
        if (s2) { changed = true; return s2; }
        return seg;
      });
      if (changed) return parts.join(' · ');
    }
    return core;
  }

  function tr(src) {
    if (lang() !== 'en') return src;
    if (typeof src !== 'string') return src;
    const core = src.trim();
    if (!core) return src;
    const lead = src.slice(0, src.indexOf(core));
    const trail = src.slice(src.indexOf(core) + core.length);
    return lead + trCore(core) + trail;
  }

  let busy = false;
  const ATTRS = ['placeholder', 'title', 'aria-label'];

  function doText(n) {
    const src = n.__wbSrc !== undefined ? n.__wbSrc : n.nodeValue;
    const out = tr(src);
    if (out !== n.nodeValue) {
      n.__wbSrc = src;
      busy = true;
      n.nodeValue = out;
      busy = false;
    } else if (n.__wbSrc === undefined && out === src) {
      n.__wbSrc = src;
    }
  }
  function doEl(el) {
    if (el.nodeType !== 1) return;
    for (const a of ATTRS) {
      if (!el.hasAttribute || !el.hasAttribute(a)) continue;
      if (el.__wbAttr === undefined) el.__wbAttr = {};
      if (el.__wbAttr[a] === undefined) el.__wbAttr[a] = el.getAttribute(a);
      const out = tr(el.__wbAttr[a]);
      if (out !== el.getAttribute(a)) { busy = true; el.setAttribute(a, out); busy = false; }
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) doEl(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) doText(n); else doEl(n);
    }
  }
  function revert(root) {
    if (!root) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = tw.nextNode())) nodes.push(n);
    for (const node of nodes) {
      if (node.nodeType === 3 && node.__wbSrc !== undefined) { busy = true; node.nodeValue = node.__wbSrc; busy = false; }
      if (node.nodeType === 1 && node.__wbAttr) {
        for (const a in node.__wbAttr) { busy = true; node.setAttribute(a, node.__wbAttr[a]); busy = false; }
      }
    }
  }

  function apply() {
    const l = lang(), t = window.__wbForceLight ? 'light' : theme();
    document.documentElement.lang = l === 'ar' ? 'ar' : 'en';
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', t);
    const b = document.getElementById('wbLang');
    if (b) b.textContent = l === 'ar' ? 'EN' : 'ع';
    const d = document.getElementById('wbTheme');
    if (d) { d.textContent = t === 'dark' ? '☀' : '☾'; d.style.display = window.__wbForceLight ? 'none' : ''; }
    document.title = l === 'en' ? 'Wonder Bloom Nursery — Nursery management system' : 'Wonder Bloom Nursery — نظام إدارة الحضانة';
    if (l === 'en') walk(document.body); else revert(document.body);
  }

  const mo = new MutationObserver(muts => {
    if (busy || lang() !== 'en') return;
    for (const m of muts) {
      if (m.type === 'characterData') { m.target.__wbSrc = m.target.nodeValue; doText(m.target); }
      else m.addedNodes.forEach(node => walk(node));
    }
  });

  window.WB = {
    lang, theme, apply, tr,
    rerender() { if (typeof window.__wbRerender === 'function') window.__wbRerender(); },
    toggleLang() {
      const formOpen = !!document.querySelector('#view form');
      localStorage.setItem('wb_lang', lang() === 'ar' ? 'en' : 'ar');
      apply();
      if (!formOpen) { window.WB.rerender(); setTimeout(apply, 60); }
    },
    toggleTheme() {
      if (window.__wbForceLight) return; // parent side is light-only
      localStorage.setItem('wb_theme', theme() === 'dark' ? 'light' : 'dark'); apply();
    }
  };

  function mount() {
    const box = document.createElement('div');
    box.id = 'wbTools';
    box.innerHTML = '<button id="wbLang" class="wb-btn" type="button" title="Language / اللغة">EN</button>' +
      '<button id="wbTheme" class="wb-btn" type="button" title="Dark / light">☾</button>';
    document.body.appendChild(box);
    box.querySelector('#wbLang').onclick = () => window.WB.toggleLang();
    box.querySelector('#wbTheme').onclick = () => window.WB.toggleTheme();
    apply();
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
