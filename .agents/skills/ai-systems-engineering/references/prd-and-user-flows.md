# PRD, System Thinking, Architecture & User Flows (UF)

קרא קובץ זה לפני תחילת פיתוח של כל מערכת חדשה או פיצ'ר משמעותי, כדי להפיק מסמכי אפיון וזרימות משתמש ברמה הנדסית.

## שלב 01: Business Need -> Problem Statement
לפני כל הצעת פתרון, מראיינים את בעל העניין (שאלה אחת בכל פעם) על: מי סובל (פרסונה ספציפית), ממה סובל, תדירות/טריגר, עלות כמותית (שעות/כסף/אובדן לקוחות), ותרחיש אי-עשייה.

- **פורמט מחייב (משפט אחד):**
  `[פרסונה ספציפית] חסרים להם [מה] — מה שגורם ל-[תוצאה כמותית].`
- **Quality Gate:** הפרסונה ספציפית (לא "המשתמשים"); העלות מספרית; אין אזכור ל-AI/דשבורד/כלי.

### קנבס תכנון פרויקט (לפני הכל)
1. הבעיה העסקית (במספרים)
2. מי סובל? (בעלי עניין ישירים)
3. מדד הצלחה (מה ישתנה ואיך נמדוד)
4. מה ה-AI עושה? (פעולה מרכזית אחת)
5. כלים נבחרים
6. מקורות נתונים
7. סיכוני אבטחה והתמודדות
8. MVP ל-30 יום (הגרסה הקטנה ביותר שמוכיחה ערך)

## שלב 02: System Thinking -> System Map (4 Lenses + AI Boundaries)
ממפים את הלולאה הסגורה `User -> Process -> Data -> Decision -> back to User`:
1. **Users & Roles:** 2-4 פרסונות, הרשאות והקשר שימוש.
2. **Processes:** כל workflow מרכזי — טריגר, שלבים, מבצע, תוצאה.
3. **Data:** מקורות, יעדים, Data Owner, וסיווג מידע.
4. **Decisions:** מה אוטומטי, מה דורש אישור אנושי, מה אסור.
5. **AI Boundaries (In / Out):** איפה AI נכנס ללולאה ואיפה **אסור** לו להיות (רגולציה, אמון, בטיחות, חוסר הפיכות).
- **Quality Gate:** הלולאה סגורה; אין "תיבה שחורה"; זוהתה לפחות אינטגרציה קיימת אחת (SSO, ERP, CRM, Email, Logging).

## שלב 03: Lean PRD (8 סעיפים בדיוק)
ה-PRD הוא חוזה משולש בין Business, Engineering ו-AI. שומרים גרסאות (`v1.0`, `v1.1`) עם יומן שינויים בראש המסמך.

| # | סעיף | מה חייב לכלול |
|---|---|---|
| 1 | **Background** | הקשר עסקי ב-2-3 משפטים משלב 01 |
| 2 | **Problem Statement** | המשפט משלב 01 — מועתק מילה במילה |
| 3 | **Users & Personas** | פרסונות, צרכים וכאבים מה-System Map |
| 4 | **Use Cases** | 3-5 תרחישים במבנה: `Actor -> Action -> Outcome` |
| 5 | **Functional Requirements** | דרישות ממוספרות — כל דרישה ניתנת לבדיקה (Testable) |
| 6 | **Non-Functional Requirements** | Latency, Uptime, Security, Privacy, Scalability |
| 7 | **Constraints** | תקציב, לו"ז, אינטגרציות מחויבות, רגולציה, **Out of Scope** מפורש |
| 8 | **Success Metrics** | KPI ראשי אחד + 2-3 משניים, עם Baseline ו-Target מספרי |

### חובה לפני Handoff: AI Critic על ה-PRD
מריצים ביקורת מחמירה לבדיקת: דרישות חסרות, הנחות סמויות, סעיפים לא-בדיקים, סיכוני סקייל (10x/100x), אבטחה/פרטיות ומצבי כשל באינטגרציות — מדורגים ל-`Critical / Important / Nice-to-fix`.

## שלב 04: Architecture -> Module Map
מפרקים למודולים עצמאיים על פני **6 שכבות**:
1. Human Interface | 2. Process / Flow | 3. Decision / Rules | 4. Data / Knowledge | 5. Infrastructure | 6. Safety / Control.

**תוצרי חובה:**
- לכל מודול: `Responsibilities`, `Interfaces (Inputs/Outputs/Errors)`, `Dependencies`, `Failure Modes`, `Owner`.
- טבלת **Requirement -> Module Mapping** המוכיחה כיסוי של 100% מסעיף 5 ב-PRD.
- **Top 5 Risks** (Scaling, Security, Compliance, Vendor Lock-in, SPOF) עם סבירות/השפעה ומיטיגציה.
- **Build Sequence:** המודול הראשון לבנייה הוא המסוכן ביותר בעל הערך הגבוה ביותר.

## שלב 05: User Flows (UF) & UI -> Screen Set
**הזרימה המחייבת:** `PRD -> User Flow -> Screens -> Components`.

במקום לרוץ לעיצוב או קוד, מגדירים **Screen Set מינימלי (2-3 מסכי ליבה)**:
לכל מסך חובה לתעד:
- **Purpose:** משפט אחד.
- **Primary Action:** הפעולה המרכזית שהמסך קיים בשבילה.
- **Key Components:** רכיבי המידע והפעולה.
- **5 States (חובה):** `empty`, `loading`, `error`, `success`, `partial`.
- **Flow:** נקודת כניסה (`entry`) ונקודת יציאה (`exit`).
- **Flow Diagram:** `entry -> screen 1 -> screen 2 -> success` (+ מסלולי שגיאה/הסלמה).
- **Coverage Table:** כל Use Case מה-PRD ממופה למסך/ים שמשרתים אותו.
- **Quality Gate:** משתמש אמיתי מבין את המסך תוך 5 שניות; אם מתגלה חור — חוזרים לעדכן את ה-PRD ולא מאלתרים ב-UI.

## פרומפטים מוכנים מהקורס

### פרומפט PRD
```text
You are a senior product manager and solution architect.
Help me write a clear Lean PRD (8 sections: Background, Problem Statement, Users & Personas, Use Cases, Functional Requirements, Non-Functional Requirements, Constraints & Out of Scope, Success Metrics with baseline & target).
Ask clarifying questions before finalizing.
Focus on system behavior, constraints, and risks. After writing, list 3 assumptions I should verify.
```

### פרומפט User Flow & UI מתוך PRD
```text
You are a senior UX designer.
Based on this PRD, describe the main user flows and a minimal Screen Set (2-3 screens max).
For each screen define: Purpose, Primary Action, Key Components, 5 States (empty, loading, error, success, partial), Entry/Exit points.
Include a Flow Diagram and a Use Case -> Screen coverage table. Focus on clarity and usability.
```

### פרומפט Architecture (Co-Architect)
```text
Act as an enterprise solution architect.
Given this PRD and constraints, design a modular production-ready architecture and identify risks.
For each module specify: Responsibilities, Interfaces, Dependencies, Failure Modes, Owner.
Provide 100% Requirement-to-Module mapping, Top 5 risks with mitigation, and Build Sequence.
```

### פרומפט בניית מודול (Plan-First)
```text
Act as a senior engineer. Build one module from this interface contract, relevant PRD sections, and test criteria.
Before coding: (1) ask clarifying questions, (2) outline your approach in 5 bullets, (3) wait for approval.
Then provide implementation, unit tests (happy path + 3 edge cases), integration checks, and assumptions.
```
