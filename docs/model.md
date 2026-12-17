# Model podataka (PMOV / ER)

```mermaid
erDiagram
    User ||--o{ Course : "predaje (TEACHER)"
    User ||--o{ Enrollment : "upisan (STUDENT)"
    Course ||--o{ Enrollment : "sadrži"
    Course ||--o{ Assignment : "ima"
    Assignment ||--o{ Submission : "ima"
    User ||--o{ Submission : "predaje (STUDENT)"
    User ||--o{ Submission : "ocenjuje (TEACHER, gradedById)"
    Submission ||--o| PlagiarismReport : "ima 0..1"
    User ||--o{ Session : "ima"

    User {
        int id PK
        string firstName
        string lastName
        string email UK
        string passwordHash
        enum role
        bool isActive
    }
    Course {
        int id PK
        string name UK
        int teacherId FK
    }
    Enrollment {
        int id PK
        int studentId FK
        int courseId FK
        UK(studentId, courseId)
    }
    Assignment {
        int id PK
        int courseId FK
        string title
        text description
        datetime deadline
    }
    Submission {
        int id PK
        int studentId FK
        int assignmentId FK
        string storageKey UK
        int grade
        text feedback
        int gradedById FK
        UK(studentId, assignmentId)
    }
    PlagiarismReport {
        int id PK
        int submissionId FK UK
        enum status
        decimal similarity
        json sources
    }
    Session {
        string id PK
        string tokenHash UK
        int userId FK
        datetime expiresAt
    }
```

## Kardinalnosti (6.8)

- User (TEACHER) 1 — N Course
- User (STUDENT) 1 — N Enrollment
- Course 1 — N Enrollment
- Course 1 — N Assignment
- Assignment 1 — N Submission
- User (STUDENT) 1 — N Submission
- User (TEACHER) 1 — N Submission (preko opcionalnog `gradedById`)
- Submission 1 — 0..1 PlagiarismReport
- User 1 — N Session

`Enrollment` realizuje M:N Student–Course, a `Submission` realizuje M:N
Student–Assignment (uz atribute predaje i ocene). Relacione veze su izvor istine.
