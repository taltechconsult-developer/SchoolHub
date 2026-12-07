# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# SchoolHub

## All-in-One Multi-School Management SaaS Platform

**Document type:** Product Requirements Document\
**Product status:** Concept / Pre-development\
**Working product name:** SchoolHub (subject to branding and trademark
checks)\
**Initial target market:** Nigeria, with a roadmap for wider African and
international expansion\
**Primary platform:** Responsive web application\
**Product model:** Multi-tenant Software-as-a-Service (SaaS)\
**Primary customers:** Private nursery, primary, and secondary schools

------------------------------------------------------------------------

## 1. Executive Summary

SchoolHub is a multi-tenant school management platform that enables
multiple independent schools to register and manage their academic,
administrative, and financial operations through one centralized SaaS
product.

Each school receives its own secure workspace, dashboard, records,
users, settings, and subscription. Schools operate independently and
cannot access another school's data.

The platform will bring together:

-   School registration and onboarding
-   Student and parent/guardian records
-   Class, arm, department, and subject management
-   Teacher and staff management
-   Academic sessions, terms, assessments, and grading
-   Teacher score submission
-   Management-controlled report card review, approval, generation, and
    publication
-   Centralized and school-uploaded e-book resources
-   Student and staff attendance
-   School fees, invoices, payments, income, expenses, and cash-flow
    monitoring
-   Academic, administrative, and financial reporting
-   Notifications and announcements
-   Platform-level administration, subscriptions, and support

The first release will focus on the essential workflows needed by
private schools in Nigeria. The product should be designed so that
additional modules---such as parent portals, online examinations,
payroll, transport, and mobile applications---can be added without
rebuilding the foundation.

## 2. Product Vision

To provide private schools with a secure, accessible, and easy-to-use
digital operating system that simplifies school administration, improves
financial visibility, supports teachers, and makes academic records more
accurate and accessible.

## 3. Problem Statement

Many private schools use a combination of paper records, spreadsheets,
messaging applications, and disconnected software to manage their daily
operations.

This can lead to:

-   Difficulty maintaining accurate student records across classes and
    academic sessions.
-   Fragmented information about teachers, staff, classes, and subjects.
-   Slow and error-prone preparation of student report cards.
-   Limited oversight of teacher score submissions and academic
    performance.
-   Poor visibility into fee collection, outstanding balances, income,
    expenses, and cash flow.
-   Difficulty finding and sharing appropriate teaching and learning
    resources.
-   Weak audit trails for changes to academic and financial records.
-   Difficulty retrieving historical student, academic, and financial
    information.
-   Repeated manual work for school administrators and management.

## 4. Proposed Solution

SchoolHub will provide one secure platform where:

1.  Schools can register and create their own school profiles.
2.  School administrators can configure their academic structure.
3.  Authorized staff can register students and manage staff records.
4.  Teachers can access only their assigned classes and subjects.
5.  Teachers can access permitted e-books and teaching resources.
6.  Teachers can record attendance and submit assessment scores.
7.  Only authorized school management and staff can review, approve,
    generate, publish, or make authorized changes to official report
    cards.
8.  Bursars and finance staff can manage fees, invoices, payments,
    income, expenses, and financial reports.
9.  School management can monitor academic, administrative, and
    financial performance.
10. The platform owner can manage all registered schools, subscriptions,
    and platform operations without casually accessing schools' private
    records.

## 5. Product Decisions and Scope

The initial product direction is:

  -----------------------------------------------------------------------
  Decision                            Selected direction
  ----------------------------------- -----------------------------------
  Initial market                      Nigeria first, then expand

  Platform                            Responsive web application

  Report card control                 Only school management and
                                      specifically authorized staff
                                      handle official report cards;
                                      teachers submit scores

  Financial module                    Full financial management,
                                      including fees, invoices, payments,
                                      expenses, and cash-flow reports

  E-book library                      Both centralized resources and
                                      school-uploaded books

  Branding                            New brand identity to be developed

  Product model                       Multi-tenant SaaS
  -----------------------------------------------------------------------

A mobile application may be considered after the responsive web product
has been validated with schools.

------------------------------------------------------------------------

# 6. Target Users and User Roles

The platform must implement role-based access control (RBAC). A user
should only access information and actions that are required for their
role and explicitly granted permissions.

## 6.1 Super Administrator (Platform Owner)

The super administrator manages the overall SaaS platform.

**Responsibilities and capabilities:**

-   View and manage registered schools.
-   Review school registrations and verification status.
-   Approve, suspend, reactivate, or deactivate school accounts.
-   Manage subscription plans and billing configuration.
-   View platform-level usage and revenue analytics.
-   Manage platform-wide settings.
-   Manage support requests.
-   Manage integrations and system announcements.
-   Monitor platform health and operational events.

The super administrator should not automatically have unrestricted
access to children's personal information, school financial records, or
academic records. Any exceptional support access should be
permission-controlled, time-limited where possible, and audited.

## 6.2 School Owner / Principal

The school owner or principal is a senior school-level user.

**Capabilities:**

-   Access the school's dashboard.
-   View school-wide academic and administrative summaries.
-   Manage or authorize school administrators.
-   Manage staff and student records.
-   Configure academic sessions, terms, classes, subjects, and
    departments.
-   Review academic submissions.
-   Approve and publish report cards, where permitted.
-   Monitor school finances, subject to assigned permissions.
-   View school-wide reports.
-   Configure school settings and report templates.
-   Assign staff roles and permissions.

## 6.3 School Administrator / Management Staff

School administrators perform day-to-day administrative work.

**Capabilities, depending on assigned permissions:**

-   Register and manage students.
-   Manage parent/guardian information.
-   Manage classes, arms, and departments.
-   Manage academic sessions and terms.
-   Manage staff and teacher assignments.
-   Review academic records.
-   Generate reports.
-   Process student promotions and transfers.
-   Review, approve, or publish report cards if explicitly authorized.
-   Manage announcements and school records.

## 6.4 Teachers

Teachers should have access only to their assigned classes, subjects,
and teaching resources, unless management grants additional permissions.

**Capabilities:**

-   View assigned classes and subjects.
-   View relevant student lists and permitted student information.
-   Access class- and subject-relevant e-books.
-   Read permitted digital resources online.
-   Record student attendance for assigned classes.
-   Enter continuous assessment and examination scores for assigned
    subjects.
-   Add subject comments where enabled.
-   Save scores as drafts.
-   Submit completed scores to management.
-   View submission status and feedback.
-   View assigned timetable, if timetable functionality is enabled.

**Restrictions:**

-   Teachers cannot approve or publish official report cards.
-   Teachers cannot change approved or published results through
    ordinary score-entry screens.
-   Teachers cannot access school financial records by default.
-   Teachers cannot access classes or student records outside their
    assignments unless permission is granted.
-   Any exceptional access or correction must be authorized and audited.

## 6.5 Bursar / Accountant

**Capabilities:**

-   Configure or manage fees if authorized.
-   Generate and manage invoices.
-   Record payments and issue receipts.
-   Record other school income.
-   Record expenses.
-   Track outstanding balances.
-   Process or record refunds and reversals according to policy.
-   Reconcile payment records.
-   Generate financial reports.
-   Monitor cash and bank balances where those balances are configured.

Academic access should not be granted by default.

## 6.6 Parents / Guardians --- Future Module

A parent portal is planned for a later release.

Potential capabilities:

-   View their children's published report cards.
-   View attendance summaries.
-   View fee invoices and payment history.
-   Download published reports.
-   Receive school announcements and notifications.
-   Update permitted contact information.

## 6.7 Other Staff Roles

The system should allow schools to create additional roles, such as:

-   Department head
-   Head of academics
-   Class teacher
-   Librarian
-   Accountant
-   Admissions officer
-   Registrar
-   Human resources officer

Roles should be configurable through permissions rather than hard-coded
as the only available options.

------------------------------------------------------------------------

# 7. Core Product Modules and Functional Requirements

## 7.1 Public Website and School Registration

The public-facing website introduces the product and enables schools to
register.

**Public pages:**

-   Home
-   About
-   Features
-   How It Works
-   Pricing
-   Contact
-   Login
-   Register Your School
-   Privacy Policy
-   Terms of Service

**School registration fields:**

-   School name
-   School type
-   School email
-   School phone number
-   School address
-   State and local government area
-   School website, if available
-   School ownership or authorized representative details
-   Main administrator's name
-   Main administrator's email and phone
-   Password and account security details

**Onboarding workflow:**

1.  A school visits the public website.
2.  The school selects **Register Your School**.
3.  The authorized representative completes the registration form.
4.  The school verifies its email address and/or phone number.
5.  The school provides any required verification information.
6.  The school selects a subscription plan or trial, if offered.
7.  The first school administrator account is created.
8.  The school configures its academic structure.
9.  The school adds staff, teachers, and students.
10. The school begins using the platform.

**Requirements:**

-   Every school must receive a unique tenant identifier.
-   School registration must prevent accidental duplicate accounts.
-   The platform must support registration review or verification.
-   Schools must be able to update their profile and logo.
-   School-specific settings must remain isolated.
-   Account activation, suspension, and closure must be controlled and
    auditable.

## 7.2 Multi-Tenant School Management

Multi-tenancy is a foundational product requirement.

Each registered school must have its own logical workspace and data
boundary.

**Requirements:**

-   Every school-specific record must be associated with a school/tenant
    identifier.
-   Every authenticated request must be authorized against the user's
    school membership.
-   Users must not be able to access another school's records by
    changing a URL, identifier, API request, or form value.
-   Database-level controls should reinforce tenant isolation.
-   File storage paths and access policies must be tenant-aware.
-   Background jobs, exports, reports, and notifications must preserve
    tenant boundaries.
-   Platform-wide administration must use separate permissions and
    audited support workflows.
-   A school may have multiple campuses in a later release, while
    retaining one organization-level account.

## 7.3 Student Management

The student module manages the student lifecycle from admission to
graduation, transfer, or withdrawal.

**Features:**

-   Add new student.
-   Generate unique student admission number or student ID.
-   Create and update student profile.
-   Upload student photograph.
-   Record personal details.
-   Record parent/guardian information.
-   Record emergency contact.
-   Record residential address.
-   Record relevant medical or support information with restricted
    access.
-   Assign class, arm, and academic session.
-   View academic history.
-   View attendance history.
-   View fee invoices and payment history according to permissions.
-   Promote students.
-   Transfer students between classes.
-   Transfer students between schools where supported.
-   Mark students as graduated, withdrawn, or inactive.
-   Search and filter student records.
-   Import student records from CSV or Excel.
-   Export permitted student records.

**Suggested student profile fields:**

  Field               Description
  ------------------- ----------------------------------------------
  Student ID          Unique school identifier
  Full name           Student's legal or school-recognized name
  Photograph          Profile image, if provided
  Gender              As required by the school
  Date of birth       Student date of birth
  Admission date      Date admitted
  Current class       Current class and arm
  Academic session    Current session
  Parent/guardian     Linked guardian records
  Emergency contact   Authorized emergency contact
  Address             Residential address
  Status              Active, graduated, withdrawn, transferred
  Academic history    Historical class and result records
  Attendance          Attendance records
  Financial records   Invoices and payments, permission-controlled

## 7.4 Class, Arm, Department, and Subject Management

Schools must be able to configure their own academic structure.

**Features:**

-   Create academic departments or sections.
-   Create class levels.
-   Create class arms or streams.
-   Create custom class names.
-   Assign class teachers.
-   Assign students to classes.
-   Assign subjects to classes.
-   Assign teachers to subjects and classes.
-   Set class capacity, if required.
-   Promote students in bulk.
-   Transfer students.
-   Archive previous academic structures.

**Illustrative structure:**

-   Nursery: Creche, KG 1, KG 2
-   Primary: Primary 1 through Primary 6
-   Secondary: JSS 1 through JSS 3, SSS 1 through SSS 3

This is an example only. Schools must be able to use their own naming
conventions and structures.

## 7.5 Teacher and Staff Management

**Features:**

-   Staff registration.
-   Unique staff ID.
-   Staff profile and photograph.
-   Contact information.
-   Employment information.
-   Job title and department.
-   Subject assignment.
-   Class assignment.
-   Timetable assignment, when enabled.
-   Staff attendance.
-   Leave records, in a later release.
-   Account activation and suspension.
-   Role and permission assignment.
-   Staff records export.

A teacher's access should be derived from current assignments and
permissions. When a teacher changes classes or leaves the school, access
to former assignments should be updated appropriately without deleting
historical records.

## 7.6 Academic Management

**Features:**

-   Academic session creation.
-   Term creation and configuration.
-   Academic calendar.
-   Class and subject configuration.
-   Assessment configuration.
-   Examination management.
-   Continuous assessment.
-   Grade scale configuration.
-   Result submission deadlines.
-   Student performance summaries.
-   Academic history.
-   Promotion rules.
-   Class and subject performance reports.

**Configurable assessment example:**

  Assessment component     Example weighting
  ---------------------- -------------------
  First test                             10%
  Second test                            10%
  Assignment                             10%
  Examination                            70%
  **Total**                         **100%**

The values above are examples. Each school must be able to configure its
own components and weightings. The system must validate that the
configured total is correct and that scores fall within the allowed
range.

**Grading requirements:**

-   Schools can define their own grade boundaries.
-   Schools can define grade descriptions and remarks.
-   Schools can configure rounding rules.
-   Schools can configure whether class position/ranking is used.
-   Schools can configure whether a subject is compulsory or optional.
-   Changes to grading rules must be versioned or otherwise preserved so
    historical reports remain reproducible.

## 7.7 Report Card Management

**This is a critical module. Official report card handling is restricted
to school management and specifically authorized staff. Teachers submit
scores but do not approve or publish official report cards.**

### Teacher score-submission workflow

1.  Teacher logs in.
2.  Teacher opens an assigned class.
3.  Teacher selects an assigned subject.
4.  Teacher selects the academic session and term.
5.  Teacher enters assessment scores for assigned students.
6.  Teacher adds subject comments if enabled.
7.  Teacher saves the entries as a draft.
8.  Teacher submits the completed scores to management.
9.  Teacher can see whether the submission is pending, returned for
    correction, or accepted.

### Management workflow

1.  Authorized staff open the report/results management area.
2.  They select class, subject, session, and term.
3.  They review submitted scores.
4.  They check for missing scores, invalid values, and inconsistencies.
5.  They approve the academic records or return them for correction.
6.  Authorized management staff review the complete student result.
7.  The system calculates grades and configured summaries.
8.  Authorized staff add or review class teacher and principal comments.
9.  Authorized staff generate report cards.
10. Authorized staff publish the report cards.
11. The system archives the published version and its approval history.

### Report card content

  Section               Information
  --------------------- ---------------------------------------------
  School identity       School name, logo, address, contact
  Student information   Name, ID, class, arm
  Academic period       Session and term
  Subject results       Assessment components and total
  Grading               Grade and school-defined remark
  Performance summary   Average and position, if enabled
  Attendance            Days present, absent, and total school days
  Teacher comments      Relevant teacher/class teacher comments
  Principal comments    Management comment
  Authorization         Approval and publication details

### Report card controls

-   Teachers may submit scores only for assigned classes and subjects.
-   Teachers cannot approve or publish official report cards.
-   Only authorized management staff can approve and publish.
-   Missing scores must be flagged before publication.
-   The system must validate scores and assessment totals.
-   Published reports must be immutable through ordinary editing
    workflows.
-   Any correction to an approved or published result must require
    explicit authorization.
-   Changes must create an audit record containing actor, timestamp,
    affected record, reason, and before/after values where appropriate.
-   The system should support reopening a result or report under a
    controlled workflow.
-   Report cards must be downloadable as PDF and printable.
-   Historical report cards must remain available according to the
    school's retention policy.
-   Report templates should be configurable by school.

## 7.8 E-Book and Digital Learning Resource Library

The product will support both a centralized resource library and
school-uploaded resources.

**Resource categories:**

-   Nursery
-   Primary
-   Junior secondary
-   Senior secondary
-   Subjects
-   Class levels
-   Topics
-   Resource types

**Features:**

-   Central resource catalogue.
-   School-specific resource library.
-   Upload permitted PDF and EPUB files.
-   Add external educational resource links.
-   Categorize by class and subject.
-   Search by title, subject, class, author, or keyword.
-   Online reading.
-   Bookmarks and recently accessed resources.
-   Assign or recommend resources to classes.
-   Manage download permissions.
-   Manage teacher access.
-   Remove or archive resources.
-   Record ownership/licensing information.

**Access rules:**

-   Teachers should see resources relevant to their assignments and
    permissions.
-   Schools may upload their own authorized resources.
-   Central resources may be made available according to the platform's
    licensing and subscription terms.
-   The platform must not distribute copyrighted textbooks without
    permission.
-   Resource access and downloads should be logged where appropriate.

## 7.9 Financial Management and Cash-Flow Monitoring

**This is a critical module. The first release should provide full
school financial management for operational income, expenses, fees,
payments, and cash-flow reporting.**

### Income management

Potential income categories include:

-   Tuition and school fees
-   Admission fees
-   Examination fees
-   Uniform sales
-   Transportation fees
-   Meal fees
-   Extracurricular activities
-   Other school-related income

**Features:**

-   Create income categories.
-   Record income.
-   Link income to a student invoice or other source where applicable.
-   Record date, amount, payer, payment method, reference, and notes.
-   Attach supporting documents where appropriate.
-   Search and filter transactions.
-   Reverse or correct transactions through controlled workflows.

### Expense management

Potential expense categories include:

-   Staff salaries
-   Electricity and utilities
-   Maintenance
-   Learning materials
-   Transportation
-   Rent
-   Administrative expenses
-   Security
-   Cleaning
-   Other operational expenses

**Features:**

-   Create expense categories.
-   Record expenses.
-   Record payee, date, amount, payment method, reference, and
    description.
-   Attach receipts or supporting documents.
-   Assign approval status where required.
-   Track recurring expenses in a later release.
-   Search and filter expenses.
-   Reverse or correct transactions through controlled workflows.

### Financial dashboard

The dashboard should show:

-   Total income for the selected period.
-   Total expenses for the selected period.
-   Net cash movement for the selected period.
-   Opening and closing cash/bank balances where configured.
-   Outstanding student fees.
-   Fees collected.
-   Unpaid and partially paid invoices.
-   Monthly revenue and expenditure.
-   Income by category.
-   Expenses by category.
-   Cash-flow trends.

### Financial reports

-   Daily financial report.
-   Weekly financial report.
-   Monthly financial report.
-   Termly financial report.
-   Annual financial report.
-   Income report.
-   Expense report.
-   Fee collection report.
-   Outstanding balance report.
-   Cash-flow report.
-   Payment-method report.
-   Refund and reversal report.
-   Bank/cash reconciliation report, when supported.

### Financial accuracy requirements

The system must distinguish between:

-   Cash or bank payments actually received.
-   Outstanding receivables.
-   Invoices issued.
-   Recorded expenses.
-   Refunds and reversals.
-   Opening balances.
-   Closing balances.
-   Transfers between school accounts.

Income minus expenses may be shown as net cash movement for a selected
period, but it must not automatically be presented as the actual bank
balance. Actual balances require opening balances and properly recorded
transactions or reconciliation.

## 7.10 Fee and Payment Management

**Features:**

-   Configure fees by class, term, session, or student.
-   Configure optional and additional charges.
-   Generate student invoices.
-   Support full and partial payments.
-   Track outstanding balances.
-   Record payment methods.
-   Generate unique payment references.
-   Issue digital receipts.
-   Apply authorized discounts and scholarships.
-   Record refunds and payment reversals.
-   View payment history.
-   Export permitted payment records.
-   Send payment reminders.

**Potential payment methods for Nigeria:**

-   Bank transfer
-   POS
-   Cash
-   Online payment gateway

Potential payment gateway integrations include Paystack and Flutterwave,
subject to commercial, technical, and compliance review.

Payment gateway callbacks must be verified securely. The system must not
mark an invoice as paid solely because a browser redirects to a success
page.

## 7.11 Attendance Management

**Features:**

-   Daily student attendance.
-   Staff attendance.
-   Class attendance sheets.
-   Present, absent, late, and excused statuses.
-   Attendance notes where permitted.
-   Attendance summaries.
-   Attendance percentages.
-   Termly attendance reports.
-   Search and export.

Attendance should be associated with the correct school, student/staff
member, class where applicable, date, and academic period.

## 7.12 Notifications and Communication

**Potential notification events:**

-   New school registration.
-   Account verification.
-   Staff invitation.
-   Student admission.
-   Teacher assignment.
-   Score submission deadline.
-   Missing score alert.
-   Results returned for correction.
-   Report card approval.
-   Report card publication.
-   Fee invoice issued.
-   Payment received.
-   Payment reminder.
-   School announcement.

**Channels:**

-   In-app notifications.
-   Email.
-   SMS integration.
-   WhatsApp integration, subject to provider rules and consent.

Schools should be able to configure notification preferences.
Notifications must not disclose sensitive student information
unnecessarily.

## 7.13 Reporting and Analytics

### Academic analytics

-   Student performance by class.
-   Student performance by subject.
-   Subject averages.
-   Class averages.
-   Performance across terms and sessions.
-   Missing score reports.
-   Teacher score-submission status.
-   Attendance summaries.
-   Promotion eligibility reports, based on configured rules.

### Administrative analytics

-   Total student enrollment.
-   Active and inactive students.
-   Student admissions and withdrawals.
-   Number of teachers and staff.
-   Class population.
-   Staff attendance.
-   Enrollment trends.

### Financial analytics

-   Income versus expenses.
-   Fee collection rate.
-   Outstanding student balances.
-   Monthly cash movement.
-   Income by category.
-   Expenses by category.
-   Payment method summaries.
-   Refund and reversal summaries.

Reports should support appropriate filters such as date range, academic
session, term, class, department, subject, and transaction category.
Exports should be permission-controlled.

------------------------------------------------------------------------

# 8. Dashboard Requirements

Each role should see a dashboard tailored to its responsibilities.

## 8.1 Super Administrator Dashboard

**Suggested information:**

-   Total registered schools.
-   Active schools.
-   Pending school verifications.
-   Suspended schools.
-   Subscription distribution.
-   Platform subscription revenue.
-   New registrations over time.
-   School usage statistics.
-   Support requests.
-   Platform operational alerts.

## 8.2 School Management Dashboard

**Suggested information:**

-   Total students.
-   Total teachers.
-   Total staff.
-   Total classes.
-   Current academic session.
-   Current term.
-   Student attendance overview.
-   Academic performance overview.
-   Pending score submissions.
-   Pending report approvals.
-   Published report statistics.
-   Fee collection overview.
-   Income and expenses.
-   Outstanding balances.
-   Recent school activities.

## 8.3 Teacher Dashboard

**Suggested information:**

-   Assigned classes.
-   Assigned subjects.
-   Student lists.
-   Pending score submissions.
-   Returned score submissions.
-   Submission deadlines.
-   Attendance tasks.
-   Assigned timetable.
-   Relevant e-books and resources.
-   School announcements.

## 8.4 Accountant / Bursar Dashboard

**Suggested information:**

-   Income for selected period.
-   Expenses for selected period.
-   Net cash movement.
-   Outstanding fees.
-   Recent payments.
-   Unpaid invoices.
-   Refunds and reversals.
-   Payment reconciliation tasks.
-   Financial report shortcuts.

## 8.5 Parent Dashboard --- Future

**Potential information:**

-   Linked children.
-   Published report cards.
-   Attendance summaries.
-   Invoices and balances.
-   Payment history.
-   School announcements.

------------------------------------------------------------------------

# 9. Website and Application Navigation

## 9.1 Public Website Navigation

-   Home
-   About
-   Features
-   How It Works
-   Pricing
-   Contact
-   Login
-   Register Your School

## 9.2 School Application Navigation

  -----------------------------------------------------------------------
  Main navigation                     Subpages
  ----------------------------------- -----------------------------------
  Dashboard                           Overview, analytics

  Students                            All students, admissions,
                                      promotions, transfers

  Academics                           Classes, arms, departments,
                                      subjects, sessions, terms

  Staff                               Teachers, administrators, other
                                      staff

  Report Cards                        Score submissions, review,
                                      approvals, generated reports,
                                      published reports

  E-Library                           Central library, school library,
                                      subjects, classes, uploads

  Finance                             Income, expenses, cash flow,
                                      financial reports

  Fees                                Fee structures, invoices, payments,
                                      outstanding balances, receipts

  Attendance                          Student attendance, staff
                                      attendance, reports

  Reports                             Academic, financial, administrative

  Notifications                       Announcements, alerts

  Settings                            School profile, users, roles,
                                      permissions, grading, templates,
                                      integrations
  -----------------------------------------------------------------------

Navigation items must be permission-aware. A user should not see a
module they cannot access, and hiding a menu item must never be treated
as a substitute for server-side authorization.

------------------------------------------------------------------------

# 10. Key User Journeys

## 10.1 New School Registration

1.  School owner visits the public website.
2.  Selects Register Your School.
3.  Completes the registration form.
4.  Verifies email and/or phone.
5.  Completes any required school verification.
6.  Selects a subscription or trial.
7.  Creates the first school administrator account.
8.  Configures classes, departments, sessions, and terms.
9.  Adds staff and teachers.
10. Registers or imports students.
11. Begins using the school dashboard.

## 10.2 Student Registration

1.  Administrator logs in.
2.  Opens Students.
3.  Selects Add Student.
4.  Completes the student's required information.
5.  Links a parent or guardian.
6.  Assigns class and academic session.
7.  Saves the record.
8.  The student appears in the relevant class register.

## 10.3 Teacher Score Submission

1.  Teacher logs in.
2.  Opens assigned classes.
3.  Selects a class and subject.
4.  Selects session and term.
5.  Enters assessment scores.
6.  Adds subject comments if enabled.
7.  Saves the draft.
8.  Submits scores to management.
9.  Tracks submission status.
10. Corrects and resubmits if management returns the records.

## 10.4 Management Report Card Processing

1.  Authorized staff open Report Cards.
2.  Select class, session, and term.
3.  Review submitted scores.
4.  Check missing or invalid values.
5.  Return incomplete records or approve valid submissions.
6.  Review student result summaries.
7.  Add or review management comments.
8.  Generate report cards.
9.  Publish approved report cards.
10. Archive the published versions.

## 10.5 Bursar Financial Management

1.  Bursar logs in.
2.  Opens Finance or Fees.
3.  Configures or reviews invoices.
4.  Records or verifies payments.
5.  Issues receipts.
6.  Records other income.
7.  Records expenses.
8.  Reviews outstanding balances.
9.  Reviews cash-flow reports.
10. Exports authorized financial statements.

## 10.6 Teacher E-Book Access

1.  Teacher logs in.
2.  Opens E-Library.
3.  Searches or browses by class and subject.
4.  Opens a permitted resource.
5.  Reads online or downloads it if permitted.
6.  Bookmarks or revisits the resource.

------------------------------------------------------------------------

# 11. Functional Requirements Register

  ID       Requirement                              Priority
  -------- ---------------------------------------- -------------
  FR-001   Public website and school registration   Must have
  FR-002   Multi-school tenant isolation            Must have
  FR-003   Authentication and account management    Must have
  FR-004   Role-based access control                Must have
  FR-005   Student registration and management      Must have
  FR-006   Parent/guardian records                  Must have
  FR-007   Class, arm, and department management    Must have
  FR-008   Subject management                       Must have
  FR-009   Staff and teacher management             Must have
  FR-010   Academic session and term management     Must have
  FR-011   Assessment configuration                 Must have
  FR-012   Teacher score entry and submission       Must have
  FR-013   Management review and approval           Must have
  FR-014   Report card generation and publication   Must have
  FR-015   Report card PDF export and printing      Must have
  FR-016   Fee configuration and invoices           Must have
  FR-017   Payment recording and receipts           Must have
  FR-018   Income and expense management            Must have
  FR-019   Cash-flow and financial reporting        Must have
  FR-020   Audit logs for sensitive actions         Must have
  FR-021   E-book library                           Should have
  FR-022   Student and staff attendance             Should have
  FR-023   Academic and financial analytics         Should have
  FR-024   Notifications and announcements          Should have
  FR-025   Parent portal                            Future
  FR-026   Mobile application                       Future
  FR-027   Online examinations                      Future
  FR-028   Payroll                                  Future
  FR-029   Transport management                     Future
  FR-030   Multiple campuses                        Future

Priority definitions:

-   **Must have:** Required for the initial usable product.
-   **Should have:** Important, but can be delivered after the core
    workflows.
-   **Future:** Planned expansion, not required for the first release.

------------------------------------------------------------------------

# 12. Non-Functional Requirements

## 12.1 Security

-   Use secure authentication and password storage.
-   Enforce server-side role and permission checks.
-   Enforce tenant-level data isolation.
-   Use HTTPS for all application traffic.
-   Encrypt sensitive data at rest where appropriate.
-   Use secure session management.
-   Support optional multi-factor authentication.
-   Rate-limit sensitive authentication and public endpoints.
-   Protect against common web application vulnerabilities.
-   Validate and sanitize user inputs.
-   Secure file uploads and downloads.
-   Maintain audit logs for sensitive actions.
-   Perform regular backups.
-   Test backup restoration.
-   Apply least-privilege access to infrastructure and production data.

## 12.2 Performance

Initial targets, to be validated through load testing:

-   Common dashboard pages should generally load within 3 seconds under
    normal operating conditions.
-   Search should return results promptly for typical school datasets.
-   Large tables should use pagination or efficient loading.
-   PDF generation should not block unrelated user activity.
-   Background jobs should handle large imports, exports, and
    notifications.

## 12.3 Scalability

-   Support hundreds of schools as an initial planning target.
-   Allow more schools to be onboarded without rebuilding the product.
-   Support growing numbers of students, teachers, transactions, and
    academic records.
-   Use scalable hosting and storage.
-   Monitor database performance and tenant workload.
-   Design integrations so that new providers can be added.

## 12.4 Usability and Accessibility

-   Responsive desktop, tablet, and mobile layouts.
-   Clear and consistent navigation.
-   Simple student registration.
-   Efficient score-entry workflows.
-   Accessible forms and readable contrast.
-   Helpful validation and error messages.
-   Confirmation for destructive or high-impact actions.
-   Clear loading, empty, success, and failure states.
-   Design for users with varying levels of technical experience.

## 12.5 Reliability and Availability

-   Define uptime targets before production launch.
-   Monitor application and infrastructure health.
-   Maintain backup and disaster-recovery procedures.
-   Log errors without exposing sensitive information.
-   Provide a process for reporting and resolving incidents.
-   Test recovery from failed deployments and database issues.

## 12.6 Data Protection and Privacy

The platform should comply with applicable data protection requirements,
including the Nigeria Data Protection Act (NDPA), and other laws
applicable to future markets.

Requirements include:

-   Clear privacy notices.
-   Appropriate lawful basis and consent processes where required.
-   Data minimization.
-   Purpose limitation.
-   Access controls for children's information.
-   Data retention and deletion policies.
-   Secure data export.
-   Procedures for school account closure.
-   Data subject request handling.
-   Appropriate processor/controller contractual arrangements.
-   Incident response and breach management.
-   Review of cross-border hosting and data transfers.

Legal and compliance requirements should be reviewed with qualified
professionals before launch.

------------------------------------------------------------------------

# 13. Suggested Technical Architecture

The product should use a modular architecture with clear separation
between the frontend, backend, database, file storage, and external
services.

## 13.1 High-Level Architecture

``` text
Users
  |
  v
Responsive Web Application
  |
  v
Backend API / Application Services
  |
  +---- Authentication and Authorization
  |
  +---- Tenant / School Management
  |
  +---- Student and Staff Management
  |
  +---- Academic and Report Card Services
  |
  +---- E-Library Services
  |
  +---- Finance and Payment Services
  |
  +---- Reporting and Notifications
  |
  v
PostgreSQL Database
  |
  +---- Secure File/Object Storage
  |
  +---- Payment Gateway
  |
  +---- Email / SMS / WhatsApp Providers
  |
  +---- Monitoring, Logging and Backups
```

## 13.2 Recommended Technology Stack

  Layer              Suggested technology
  ------------------ -------------------------------------------------
  Frontend           Next.js / React
  UI styling         Tailwind CSS
  Backend            NestJS / Node.js
  Database           PostgreSQL
  Authentication     Auth.js or a suitable managed identity provider
  File storage       AWS S3 or compatible object storage
  Hosting            AWS, Azure, or equivalent
  PDF generation     Server-side PDF generation
  Charts             Recharts
  Payments           Paystack / Flutterwave
  Notifications      Email and SMS providers
  Error monitoring   Suitable application monitoring service
  Source control     GitHub or equivalent
  CI/CD              Automated build, test, and deployment pipeline

The final stack should be selected based on the development team's
expertise, expected scale, hosting costs, and operational requirements.

## 13.3 Architecture Requirements

-   Use a modular codebase with clear domain boundaries.
-   Enforce tenant context on every school-specific request.
-   Use database constraints and policies to reinforce tenant isolation.
-   Use background jobs for large imports, exports, PDF generation, and
    bulk notifications.
-   Store uploaded files in private object storage.
-   Use signed or authorized access for private files.
-   Keep secrets out of source code.
-   Separate development, staging, and production environments.
-   Maintain automated tests for critical workflows.
-   Maintain database migration scripts.
-   Log important business events and security events.

------------------------------------------------------------------------

# 14. Proposed Database Structure

The database should be relational and designed around tenant isolation,
historical records, and auditability.

  Table / Entity          Purpose
  ----------------------- ------------------------------------------
  schools                 Registered schools and tenant profile
  campuses                School branches, in a later release
  users                   User accounts
  school_memberships      User membership of schools
  roles                   Role definitions
  permissions             Permission definitions
  role_permissions        Permissions assigned to roles
  user_roles              User role assignments
  students                Student profiles
  parents                 Parent and guardian profiles
  student_guardians       Student-to-guardian relationships
  staff                   Staff profiles
  departments             School departments
  classes                 Class levels
  class_arms              Class streams or arms
  student_enrollments     Student class/session enrollment history
  subjects                Academic subjects
  academic_sessions       Academic sessions
  terms                   Terms within sessions
  teacher_assignments     Teacher, class, and subject assignments
  assessments             Assessment definitions
  assessment_components   Test, assignment, exam components
  student_scores          Student assessment scores
  grade_scales            School grading scales
  grade_boundaries        Grade ranges and descriptions
  report_cards            Generated report records
  report_card_subjects    Subject-level report details
  report_approvals        Approval history
  report_publications     Publication records
  books                   Central and school e-book metadata
  book_files              Stored resource files
  book_permissions        Resource access rules
  attendance_records      Student and staff attendance
  fee_structures          Fee configurations
  invoices                Student invoices
  invoice_items           Invoice line items
  payments                Payment transactions
  payment_allocations     Payment-to-invoice allocations
  income_categories       Other income categories
  income_transactions     Other income transactions
  expense_categories      Expense categories
  expense_transactions    Expense records
  cash_accounts           Cash and bank accounts
  account_transactions    Account movements
  reconciliations         Reconciliation records
  subscriptions           School subscription records
  subscription_plans      Available plans
  notifications           In-app notification records
  audit_logs              Sensitive action and change history

**Database rules:**

1.  School-specific records must include a `school_id` or an equivalent
    tenant relationship.
2.  Tenant relationships must be validated by the backend and, where
    appropriate, enforced at database level.
3.  Historical academic records must not be overwritten when a student
    is promoted.
4.  Published report card versions must be preserved.
5.  Financial transactions should use controlled reversal/correction
    records rather than silent deletion.
6.  Important changes must be auditable.
7.  Sensitive personal information should be protected and
    access-controlled.
8.  Database indexes should support common searches by school, student,
    class, session, term, and transaction date.

------------------------------------------------------------------------

# 15. Monetization and Subscription Model

The platform will generate recurring revenue through school
subscriptions.

The following prices are initial planning assumptions and must be
validated with target schools.

## 15.1 Starter Plan

**Illustrative price: ₦15,000 per month**

Potential inclusions:

-   Student management.
-   Teacher management.
-   Class management.
-   Basic academic records.
-   Report card generation.
-   Basic dashboard.
-   Standard support.

## 15.2 Professional Plan

**Illustrative price: ₦35,000 per month**

Potential inclusions:

-   Everything in Starter.
-   Financial management.
-   Cash-flow monitoring.
-   Fee and invoice management.
-   E-book library access.
-   Attendance management.
-   Advanced reporting.
-   Additional staff accounts.
-   Enhanced support.

## 15.3 Enterprise Plan

**Pricing: Custom**

Potential inclusions:

-   Everything in Professional.
-   Advanced permissions.
-   Multiple campuses.
-   Custom report card templates.
-   Advanced analytics.
-   Custom integrations.
-   Priority support.
-   Dedicated onboarding where applicable.

## 15.4 Additional Revenue Opportunities

-   Annual subscriptions.
-   Additional storage.
-   SMS notification credits.
-   Premium resource access.
-   Additional campuses.
-   Custom branding.
-   Premium integrations.
-   Training and onboarding.
-   Advanced reporting.

Subscription limits should be transparent. Schools should be able to see
their plan, usage, renewal date, and upgrade options.

------------------------------------------------------------------------

# 16. MVP Development Roadmap

The product should be released in stages. The first goal is to validate
the core school workflows with a small group of pilot schools.

The estimates below are preliminary and assume an experienced team. They
are not delivery commitments.

## Phase 1 --- Platform Foundation

**Estimated duration: 4--6 weeks**

Deliverables:

-   Public website.
-   School registration and onboarding.
-   Multi-tenant architecture.
-   Authentication.
-   Role-based permissions.
-   School profile and settings.
-   Super administrator dashboard.
-   Student management.
-   Class and department management.
-   Subject management.

## Phase 2 --- Academic Management

**Estimated duration: 3--5 weeks**

Deliverables:

-   Teacher management.
-   Teacher-class-subject assignments.
-   Academic sessions and terms.
-   Assessment configuration.
-   Grade configuration.
-   Score entry.
-   Score submission.
-   Management review and approval.
-   Report card generation.
-   PDF download and printing.
-   Report card publication and archive.

## Phase 3 --- Financial Management

**Estimated duration: 3--4 weeks**

Deliverables:

-   Fee configuration.
-   Student invoices.
-   Payment records.
-   Receipts.
-   Income management.
-   Expense management.
-   Cash and bank account configuration.
-   Cash-flow dashboard.
-   Financial reporting.
-   Outstanding balance reporting.

## Phase 4 --- Teaching Resources

**Estimated duration: 2--3 weeks**

Deliverables:

-   Central e-book catalogue.
-   School-uploaded resource library.
-   Resource categorization.
-   Search and filtering.
-   Online reader.
-   Teacher resource permissions.
-   Resource management.

## Phase 5 --- Expansion

**Estimated duration: Ongoing**

Potential deliverables:

-   Parent portal.
-   Enhanced attendance.
-   Notifications and messaging.
-   Multiple campuses.
-   Mobile application.
-   Online examinations.
-   Payroll.
-   Transport management.
-   Advanced analytics.
-   Learning management features.

------------------------------------------------------------------------

# 17. Acceptance Criteria

The product should not be considered ready for launch until the critical
acceptance tests pass.

  -----------------------------------------------------------------------
  Test                                Expected result
  ----------------------------------- -----------------------------------
  School registration                 A school can register and create
                                      its workspace

  Tenant isolation                    A school cannot access another
                                      school's data

  Authentication                      Users can securely sign in and sign
                                      out

  Staff permissions                   Users can only perform authorized
                                      actions

  Student registration                Students can be created and
                                      assigned to classes

  Class management                    Schools can configure their own
                                      class structure

  Teacher assignment                  Teachers see only assigned classes
                                      and subjects

  Score submission                    Teachers can submit assigned
                                      subject scores

  Report approval                     Only authorized management can
                                      approve results

  Report publication                  Only authorized management can
                                      publish official reports

  Report calculations                 Grades and totals match configured
                                      rules

  Report history                      Published reports remain
                                      retrievable

  Financial records                   Income and expenses are recorded
                                      accurately

  Fee tracking                        Full and partial payments update
                                      balances correctly

  Cash-flow reporting                 Period movements are calculated
                                      correctly

  Refunds and reversals               Corrections are recorded and
                                      auditable

  E-book access                       Users can access only permitted
                                      resources

  File security                       Private files cannot be accessed
                                      through unauthorized links

  Audit logs                          Sensitive changes can be traced

  Data export                         Authorized users can export
                                      permitted records

  Backup recovery                     A tested backup can be restored
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 18. Risks and Mitigation

## 18.1 Data Security and Children's Privacy

**Risk:** The platform stores sensitive information about children,
families, and school staff.

**Mitigation:**

-   Apply strict role-based permissions.
-   Enforce tenant isolation.
-   Encrypt sensitive information.
-   Restrict access to medical and other sensitive records.
-   Maintain audit logs.
-   Establish data retention and deletion policies.
-   Conduct security testing.
-   Review privacy compliance before launch.

## 18.2 Incorrect Academic Calculations

**Risk:** Incorrect assessment weights or grade calculations may produce
inaccurate report cards.

**Mitigation:**

-   Make grading rules configurable.
-   Validate assessment totals.
-   Test calculation edge cases.
-   Preserve historical grading configurations.
-   Flag missing and out-of-range scores.
-   Require management review before publication.

## 18.3 Unauthorized Report Card Changes

**Risk:** Published results could be altered without proper
authorization.

**Mitigation:**

-   Separate score submission from report approval.
-   Restrict approval and publication permissions.
-   Lock published reports against ordinary editing.
-   Require a reason for corrections.
-   Maintain before/after audit information.
-   Preserve previous published versions.

## 18.4 Financial Inaccuracy

**Risk:** Incorrect transaction records could misrepresent school
finances.

**Mitigation:**

-   Use transaction references.
-   Record refunds and reversals explicitly.
-   Support opening balances and reconciliation.
-   Separate invoices from payments.
-   Separate receivables from cash received.
-   Restrict transaction editing and deletion.
-   Maintain financial audit logs.

## 18.5 E-Book Copyright

**Risk:** Unauthorized distribution of copyrighted textbooks may expose
the platform and schools to legal claims.

**Mitigation:**

-   Use licensed resources.
-   Accept school-owned or authorized uploads.
-   Support open educational resources.
-   Record licensing and ownership information.
-   Provide a takedown and rights-complaint process.

## 18.6 Internet Connectivity

**Risk:** Some schools may have inconsistent connectivity.

**Mitigation:**

-   Keep pages lightweight.
-   Optimize images and file sizes.
-   Support efficient data loading.
-   Provide clear save and submission status.
-   Consider controlled offline workflows in a later release.

## 18.7 School Adoption

**Risk:** Schools moving from manual systems may need support.

**Mitigation:**

-   Provide onboarding guidance.
-   Support spreadsheet imports.
-   Provide training materials.
-   Offer pilot onboarding.
-   Keep common workflows simple.
-   Provide responsive customer support.

## 18.8 Data Ownership and Portability

**Risk:** Schools may be concerned about losing access to their records.

**Mitigation:**

-   Define school data ownership in the terms of service.
-   Provide authorized exports.
-   Define account closure procedures.
-   Provide appropriate data retention periods.
-   Avoid unnecessary vendor lock-in.

------------------------------------------------------------------------

# 19. Key Performance Indicators (KPIs)

  -----------------------------------------------------------------------
  KPI                                 Definition
  ----------------------------------- -----------------------------------
  Registered schools                  Total schools registered

  Verified schools                    Schools that completed verification

  Active schools                      Schools using the platform during
                                      the measurement period

  Monthly recurring revenue           Recurring subscription revenue per
                                      month

  Subscription renewal rate           Percentage of subscriptions renewed

  School retention                    Percentage of schools continuing to
                                      use the product

  Student records                     Total student records managed

  Active teachers                     Teachers using the platform

  Score submission rate               Percentage of expected score
                                      submissions completed

  Report completion rate              Percentage of required report cards
                                      completed

  Report publication timeliness       Reports published by the school's
                                      deadline

  Fee collection rate                 Amount collected compared with
                                      amount due

  Outstanding fees                    Total unpaid invoice balance

  Platform uptime                     Availability of the platform

  Support resolution time             Time taken to resolve support
                                      requests
  -----------------------------------------------------------------------

KPIs should be measurable, clearly defined, and available in the
relevant platform dashboard.

------------------------------------------------------------------------

# 20. Future Product Expansion

After the core product has been validated, SchoolHub may expand into a
broader school operating system.

Potential future modules:

1.  Online admission applications.
2.  Parent and guardian portal.
3.  Online fee payments.
4.  School bus and transportation management.
5.  Library inventory management.
6.  Staff payroll.
7.  Online examinations.
8.  Homework and assignments.
9.  Learning management system.
10. Timetable automation.
11. AI-assisted academic insights.
12. Multiple school branches and campuses.
13. Mobile applications.
14. School inventory and procurement.
15. Alumni records.
16. School event and calendar management.

These should be prioritized based on feedback from pilot schools,
customer demand, implementation cost, and business value.

------------------------------------------------------------------------

# 21. Branding and Product Identity

The product will need a new brand identity.

**Working name:** SchoolHub

The name is provisional and must be checked for domain availability,
company-name conflicts, and trademark availability before adoption.

**Suggested brand positioning:**

> One platform. Every school operation. Better school management.

**Brand characteristics:**

-   Trustworthy
-   Professional
-   Modern
-   Accessible
-   Secure
-   Education-focused
-   Simple to use

**Potential visual direction:**

-   Clean and modern interface.
-   Clear dashboard hierarchy.
-   Calm, professional colors.
-   Readable typography.
-   Consistent icons.
-   Accessible contrast.
-   Responsive layouts.
-   School-specific branding within each tenant workspace.

------------------------------------------------------------------------

# 22. Launch Strategy

## 22.1 Pilot Launch

Start with a small group of private schools in Nigeria.

The pilot should test:

-   School registration.
-   Student onboarding.
-   Staff setup.
-   Class configuration.
-   Teacher score submission.
-   Management report card approval.
-   PDF report generation.
-   Fee and payment tracking.
-   Expense recording.
-   Financial reporting.
-   E-book access.

## 22.2 Feedback Collection

Collect feedback from:

-   School owners.
-   Principals.
-   Administrators.
-   Teachers.
-   Bursars and accountants.
-   Parents, if included in pilot testing.

## 22.3 Launch Readiness

Before public launch:

-   Complete security testing.
-   Test tenant isolation.
-   Test academic calculations.
-   Test financial calculations.
-   Test PDF report generation.
-   Test payment integrations.
-   Test backups and restoration.
-   Prepare user documentation.
-   Prepare support processes.
-   Complete privacy and legal reviews.
-   Confirm hosting and monitoring readiness.

------------------------------------------------------------------------

# 23. Product Success Definition

The initial product will be considered successful when a private school
can independently:

1.  Register and configure its school workspace.
2.  Add and manage students.
3.  Configure classes, arms, departments, and subjects.
4.  Add staff and assign teachers.
5.  Configure academic sessions and grading rules.
6.  Allow teachers to submit scores for assigned classes and subjects.
7.  Allow authorized management staff to review, approve, generate, and
    publish report cards.
8.  Manage school fees, invoices, and payments.
9.  Record income and expenses.
10. Monitor financial performance and cash movement.
11. Provide teachers with access to permitted e-books and learning
    resources.
12. Retrieve historical academic and financial records securely.

The platform must do all of this while ensuring that one school cannot
access another school's information.

------------------------------------------------------------------------

# 24. Recommended Next Deliverables

The PRD should be followed by these product and engineering documents:

  -----------------------------------------------------------------------
  Deliverable                         Purpose
  ----------------------------------- -----------------------------------
  Product sitemap                     Defines all pages and navigation

  User flow diagrams                  Maps each role's workflows

  UI/UX wireframes                    Defines page layouts and
                                      interactions

  High-fidelity UI designs            Establishes the visual design
                                      system

  Design system                       Defines colors, typography,
                                      spacing, components

  Database schema                     Defines tables, relationships,
                                      constraints

  API specification                   Defines backend endpoints and
                                      contracts

  Permission matrix                   Defines role-by-role access

  Technical architecture document     Defines implementation and
                                      infrastructure

  Test plan                           Defines functional, security, and
                                      performance tests

  Deployment plan                     Defines environments and release
                                      procedures
  -----------------------------------------------------------------------

## 25. Final Product Recommendation

Build SchoolHub as a responsive, multi-tenant SaaS web application,
initially targeting private schools in Nigeria.

The first release should prioritize:

1.  Secure school registration and tenant isolation.
2.  Student, staff, class, and subject management.
3.  Academic session and assessment configuration.
4.  Teacher score submission.
5.  Management-controlled report card approval and publication.
6.  Full financial management, including fees, invoices, payments,
    income, expenses, and cash-flow reporting.
7.  Centralized and school-uploaded e-book resources.

The platform should be modular, secure, auditable, and scalable from the
beginning. It should be validated with pilot schools before investing
heavily in later modules.

**The long-term vision is to make SchoolHub the central digital
operating system for private schools.**
