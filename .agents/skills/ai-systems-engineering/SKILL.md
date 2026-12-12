---
name: ai-systems-engineering
description: "End-to-end engineering methodology for planning, building, securing, and governing AI systems and web/agent applications. Covers Lean PRD, User Flows (UF), 4-layer Guardrails, Human-in-the-Loop (HITL), Zero Trust security for AI builders, and Enterprise Governance / Go-No-Go gates. Use when designing a new system from scratch, writing a PRD or User Flow, hardening an AI agent with guardrails, running a pre-deployment security review, or preparing a prototype for production. (מתודולוגיית עבודה על מערכות AI: אבטחה, ממשל, Guardrails, PRD ו-User Flows)"
---

# AI Systems Engineering (Vibe Engineering, Security, Governance, Guardrails, PRD & UF)

מתודולוגיה שלמה לבניית מערכות AI ואוטומציה — משלב הבעיה העסקית ועד עלייה בטוחה לייצור.
עיקרון יסוד: **שלב = Artifact קונקרטי**. אין מדלגים לקוד לפני שקיימים Problem Statement, System Map, Lean PRD, User Flow ו-Guardrails ברורים.

## זרימת העבודה המלאה (6 שלבים + שערי איכות)

כל שלב יכול להחזיר אחורה (Loop) כשמתגלה פער — מתקנים במסמך המקור ולא עוקפים בקוד:

1. **Business Need -> Problem Statement**
   - ניסוח משפט אחד כמותי ללא פתרונות: `[פרסונה ספציפית] חסרים להם [מה] — מה שגורם ל-[עלות כמותית]`.
   - **שער מעבר:** אין אזכור לטכנולוגיה/AI; העלות מדידה (שעות, כסף, שגיאות, SLA).
2. **System Thinking -> System Map (4 Lenses + AI Boundaries)**
   - מיפוי סגור של: `Users & Roles` -> `Processes` -> `Data` -> `Decisions` -> חזרה למשתמש.
   - הגדרת **AI In / Out**: איפה AI נכנס ללולאה, ואיפה **אסור** לו לפעול (רגולציה, פעולה בלתי הפיכה, סיכון משפטי/כספי).
3. **Lean PRD -> חוזה משולש (Business / Engineering / AI)**
   - 8 סעיפים קבועים + ביקורת AI Critic לפני המשך.
   - קרא את `references/prd-and-user-flows.md` לתבנית ה-PRD, הפרומפטים ושערי האיכות.
4. **Architecture & Governance -> Module Map + Ownership**
   - פירוק ל-6 שכבות: `Human Interface`, `Process/Flow`, `Decision/Rules`, `Data/Knowledge`, `Infrastructure`, `Safety/Control`.
   - מיפוי 100% מדרישות ה-PRD למודולים, רשימת 5 סיכונים מרכזיים, ומינוי 6 בעלי תפקידים (Ownership Model).
5. **User Flows (UF) & UI -> Screen Set (2-3 מסכי ליבה)**
   - זרימה מחייבת: `PRD -> User Flow -> Screens -> Components`.
   - לכל מסך חובה להגדיר 5 מצבים: `empty`, `loading`, `error`, `success`, `partial`.
   - קרא את `references/prd-and-user-flows.md` לתבנית ה-UF וה-Screen Set.
6. **Code, Guardrails, Security & Go/No-Go**
   - בניית מודול אחד בכל פעם עם **Plan Mode** לפני קוד, בדיקה ידנית של כל כפתור/מצב ("אל תסמוך על ה-UI שהגנרטור בנה"), סריקת אבטחה, ו-Go/No-Go לפני פריסה.

## 4 שכבות Guardrails (חובה לפני קוד)

כל מערכת AI חייבת לכלול את כל 4 השכבות:
1. **גבולות עסקיים (Business Boundaries):** מה מותר, מה אסור, מה דורש אישור אנושי, ומה תשובת ה-Fallback כשאין מידע.
2. **בקרת קלט ופלט (Input Validation & Output Filtering):** הגבלת אורך ופורמט, סינון PII/סודות, הגנה מ-Prompt Injection, ומניעת הזיות (תשובה רק על סמך ידע שסופק — לעולם לא לשלוח את כל בסיס הידע).
3. **מדידת איכות ו-Red Teaming:** הגדרת Evaluation Metrics (`Accuracy`, `Relevance`, `Safety`, `Latency`, `Cost/Call`) והרצת תרחישי תקיפה ומקרי קצה לפני פריסה ואחרי כל שינוי.
4. **Human-in-the-Loop (HITL) וממשל:** הסוכן מציע, מנגנון דטרמיניסטי אוכף, ופעולה בלתי הפיכה דורשת אישור אנושי מזוהה.

### מטריצת החלטות HITL (4 מסלולים)
- **Auto (סיכון נמוך, הפיך):** ה-AI מבצע ומתעד בלוג.
- **Review (סיכון בינוני, השפעה על לקוח/דאטה):** ה-AI מכין טיוטה ונעצר ב-Approval Gate עד אישור אנושי.
- **Escalate (חריג, רגיש, חוסר מידע):** ה-AI עוצר ומעביר לאדם עם הקשר מלא, סיכום והמלצה.
- **Reject (מחוץ לתחום/מנדט):** ה-AI מסרב בנימוס ומסביר, ללא ניחושים.

קרא את `references/guardrails-and-hitl.md` לטמפלייט System Prompt מוקשח, Guardrails Canvas, כללי חיסכון בטוקנים, וסט בדיקות Red Teaming.

## אבטחה בגישת Zero Trust (`Never trust. Always verify`)

כללי ברזל לכל מערכת (ובמיוחד ב-Replit / AI Builders / n8n):
- **ללא Auto-Deploy:** כל פריסה לייצור מחייבת אישור ידני.
- **הפרדת סביבות וסודות:** Dev / Staging / Prod מופרדים לחלוטין; סודות נשמרים ב-Secrets Manager בלבד — לעולם לא בקוד, ב-Frontend, ב-Prompt או בלוגים.
- **Backend Proxy:** ה-Frontend לעולם לא קורא ישירות ל-Webhook או API רגיש עם מפתח; קריאות עוברות דרך שרת מאומת (`Browser -> Backend -> Webhook/API`).
- **Least Privilege לסוכן:** `Authenticated != Authorized`. סוכן מקבל הרשאות מינימליות ומוגבלות בזמן; ללא DB Admin, ללא מחיקה או שליחה אוטומטית ללא Gate.
- **הגנת קלט ופלט:** ולידציה בצד שרת, הגבלת אורך ו-Rate Limiting, הצגת טקסט בטוחה (ללא `innerHTML`), והודעות שגיאה נקיות ללא Stack Trace.

### מתי אסור לפרוס (Hard Blockers)
אין להעלות לייצור אם ניתן: (1) להיכנס ללא אימות, (2) לראות מידע של משתמש אחר, (3) לבצע פעולת מנהל ללא הרשאה, (4) לחשוף סוד או PII, (5) לעקוף הוראות מערכת (Prompt Injection), (6) לבצע פעולה קריטית ללא Approval Gate, או (7) לפרוס ללא בקרה ו-Audit Log.

קרא את `references/security-zero-trust.md` למיפוי Attack Surface, צ'קליסט 26 בדיקות האבטחה לפני פריסה, Red Flags לסקירת קוד ונוהל Incident Response.

## ממשל ארגוני ו-Go/No-Go (מ-Prototype ל-Production)

**AI Demo != AI Production.** מעבר לייצור מתבצע בהדרגה ב-4 שלבים:
`Internal Sandbox -> Small Pilot (5-10 users) -> Controlled Production (1 dept) -> Wider Rollout`.

לפני מעבר שלב, חובה לענות **"כן"** על כל **6 שאלות ה-Go/No-Go** (תשובת "לא" אחת = **No-Go**):
1. **יש Owner?** (אדם ספציפי לכל תחום: Business, Technical, Data, Security, Monitoring, Human Reviewer)
2. **יש Test Set?** (תרחישים קריטיים, Edge Cases ו-Regression)
3. **יש Monitoring?** (Audit Logs בלתי ניתנים לעריכה, Alerts ודשבורד חי)
4. **יש HITL + Kill Switch?** (שערי אישור, מתג עצירה מיידי ונוהל Rollback לתהליך ידני)
5. **יש הרשאות וריבונות דאטה?** (RBAC, סיווג מידע: ציבורי/פנימי/רגיש/מוסדר, ואיסור הוצאת מידע רגיש ללא אישור)
6. **יש ROI ומדידה עסקית?** (מודדים הכנסה לעובד, זמן מחזור ועלות ליחידה — לא רק מספר משתמשים)

קרא את `references/governance-and-go-no-go.md` לנוהל ההטמעה המלא (7 שלבים), מטריצת אחריות, קנבס AIOps ותנאי מעבר לייצור.

## מפת קבצי עזר (References)
- `references/prd-and-user-flows.md` — קרא בעת כתיבת PRD, מיפוי System Map, תכנון User Flows (UF), מסכים (Screen Set) או ארכיטקטורה מודולרית.
- `references/guardrails-and-hitl.md` — קרא בעת בניית System Prompt מוקשח, הגדרת Guardrails Canvas, תכנון Approval Gates, Audit Logs או Red Teaming.
- `references/security-zero-trust.md` — קרא בעת מיפוי Attack Surface, סקירת קוד אבטחתית, הקשחת Replit/n8n או הרצת צ'קליסט 26 הבדיקות לפני פריסה.
- `references/governance-and-go-no-go.md` — קרא בעת תכנון הטמעה ארגונית, חלוקת Ownership, סיווג ריבונות דאטה, Rollout הדרגתי והחלטת Go/No-Go.
