# Campus Placement Shortlisting (Phase 2)

Node.js, Express, MongoDB and Mongoose backend with a Bootstrap frontend. Two companies allocate limited seats; a student holds only one offer.

## Setup

Needs Node.js 20 or newer.
```bash
cd backend
npm install
copy .env.example .env      # Windows (use cp on Mac/Linux)
npm run seed                # reset to the sample data
npm start                   # http://localhost:3000 (or the PORT in .env)
```

Put your **MongoDB Atlas** connection string in `backend/.env` as `MONGODB_URI` before seeding. A plain local `mongod` without a replica set will not work, because allocation uses transactions.

| Command | What it does |
|---|---|
| `npm test` | Checks the expected output, same-time test, retries, soft delete, audit, errors and migration (uses a separate `placement_test` database) |
| `npm run explain` | Shows the eligibility query without and with the `cgpa + aptitude` index |
| `npm run seed` | Erases everything and loads the sample data |

## Demo steps

1. `npm run seed`
2. Click **Run allocation**: B selects Sneha 91.50 and Rahul 82.00; A selects Priya 71.00 and Meena 66.00.
3. In **Bulk import**, enter these two lines and click **Import rows** (0 added, 2 rejected):

```
107, Vikram, CSE, 11, 70, 70, 70
101, Anil, ECE, 8.0, 70, 70, 70
```

## API (all paths start with `/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| GET, POST | `/students` | List, create |
| GET, PATCH, DELETE | `/students/:id` | Read, update, soft delete (`:id` = `_id` or student ID) |
| POST | `/students/import` | Bulk import with rejected rows and reasons |
| GET, POST | `/companies` | List (selection order), create |
| GET, PATCH, DELETE | `/companies/:id` | Read, update, soft delete (`:id` = `_id` or key such as `companyA`) |
| GET | `/companies/:id/eligible` | Ranked eligible students and reasons for the others |
| POST | `/shortlists/allocate` | Allocate seats |
| GET | `/shortlists` | Current selections, not eligible, not selected |
| GET | `/reports/departments` | Eligibility and average score by department (Company A) |
| GET | `/reports/summary` | Total, placed, not placed |
| GET | `/auditlogs?recordId=` | History of one record (`_id`, student ID or company key) |
| POST | `/import` | One-time migration of Phase 1 LocalStorage data |

Success: `{ "success": true, "data": ... }`. Error: `{ "success": false, "error": { "code", "message" } }` with 400 `VALIDATION_ERROR`, 404 `NOT_FOUND`, 409 `DUPLICATE` or 500 `SERVER_ERROR`. Errors are logged to the console and `logs/error.log`.

## Folders

```
backend/             run all npm commands from here
  server.js          starts the app
  src/app.js         middleware order, serves the frontend
  src/routes/        URL to controller
  src/controllers/   request and response handling
  src/services/      allocation, audit, soft delete
  src/models/        Mongoose schemas and indexes
  src/middleware/    logger, idempotency, error handler
  src/utils/         validation, scoring rules, errors
  scripts/           seed, explain, test
  postman/           Postman collection
frontend/            HTML, CSS, JavaScript and Bootstrap files
```

## How it works

**Flow:** Run allocation button (`frontend/script.js`) → `POST /api/v1/shortlists/allocate` (`frontend/api.js`) → `routes/shortlists.js` → `controllers/shortlistController.js` → `services/placement.js` → MongoDB → `201` with `{ companyB, companyA }` → screen reloads.

**Allocation:** inside one transaction, each company in `order` ranks its eligible students (score, then CGPA, then lower ID), skips students already taken and fills its seats. Only the difference from the saved shortlist is written, so a second run changes nothing.

**Gender:** a company can shortlist `Any` (default), `Female`, `Male` or `Other` students. A student's gender is optional, and a student without one is eligible only for `Any` companies.

**Student details:** parent or guardian name and occupation, yearly family income and disability are optional. A company can set a maximum family income (students without an income are then not eligible) and can shortlist only students with a disability.

**Same-time requests:** the transaction first updates the company documents. Two allocations therefore conflict, and MongoDB retries one after the other. A unique index on `shortlists.studentId` is the second guard.

**Safe retries:** the `Idempotency-Key` is inserted into a collection with a unique index. A repeat gets the saved first response.

**Soft delete:** records get `isDeleted: true`. Every query filters it out, and unique indexes are partial so the ID can be reused.

**Audit:** the record and its audit log are written in the same transaction.

## Migrating Phase 1 data

The **Migrate Phase 1 data** button reads `localStorage.placementV2`. Browser storage is separate for each address, so if Phase 1 ran from a file, open it, run `copy(localStorage.placementV2)` in the console and paste it into the prompt.

Students match on student ID and companies on name, so importing twice adds nothing. Old manual shortlists are not copied, because allocation replaces them. A Phase 1 limit of 0 (no limit) becomes 10000 seats, and migrated companies get the 30/40/30 weights.
