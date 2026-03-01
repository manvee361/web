# Notepad + Image Tool (React frontend + Node.js backend + MySQL)

Run instructions


1. Prepare MySQL database: ensure MySQL server is running and you have credentials. You can set these environment variables (optional):

- `DB_HOST` (default: localhost)
- `DB_USER` (default: root)
- `DB_PASS` (default: empty)
- `DB_NAME` (default: notepad_app_db)

Quick MySQL setup (example):

```sql
CREATE DATABASE IF NOT EXISTS notepad_app_db;
-- optionally create a dedicated user
-- CREATE USER 'notepad_user'@'localhost' IDENTIFIED BY 'strongpassword';
-- GRANT ALL ON notepad_app_db.* TO 'notepad_user'@'localhost';
```

2. Start backend:

```powershell
cd backend
npm install
set DB_USER=root
set DB_PASS=yourpassword
npm start
```

3. Start frontend (development):

```powershell
cd frontend
npm install
npm run dev
```

Notes:
- Backend default port: 3000. Frontend default Vite port: 5173.
- API endpoints: `POST /api/save`, `GET /api/list`, `GET /api/item/:id`.
- The backend will create the database and `entries` table automatically if it can connect.

