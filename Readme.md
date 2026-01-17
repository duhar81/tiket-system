# Support Ticket System - Short Process Guide 📝

---

## 🎯 **Project Overview**

**Kya Hai?** Ek web app jisme user:
- Login kar sakta hai
- Support tickets create/view/update kar sakta hai
- Tickets ko filter aur search kar sakta hai

---

## 🛠️ **Tech Stack**

```
Frontend: React (Port 5173)
Backend: PHP (Port 8000)
Database: MySQL
API: REST (JSON)
```

---

## 📦 **Setup (5 Minutes)**

### 1. Database Setup

```bash
mysql -u root -p
CREATE DATABASE support_tickets_db;
USE support_tickets_db;

# Paste all SQL from database/support_tickets.sql

INSERT INTO users (email, name, password) VALUES 
('ghanshyam@interview.com', 'Ghanshyam', '$2y$10$GvYHgD5JqP7r3T8xR2mQ6eZ9qL2sU5vW8xY3aB5cD6eF9gH2iJ');
EXIT;
```

### 2. Backend Start

```bash
cd backend
php -S localhost:8000
```

### 3. Frontend Start

```bash
cd frontend
npm install
npm run dev
```

**Open:** `http://localhost:5173`

---

## 🗂️ **Code Structure**

### Backend (api.php)

```php
┌─ Database Class
│  └─ MySQL connection
│
├─ AuthManager Class
│  ├─ login()
│  ├─ verifyToken()
│  └─ logout()
│
├─ TicketManager Class
│  ├─ createTicket()
│  ├─ getTickets()
│  ├─ getTicket()
│  └─ updateTicket()
│
└─ handleRequest()
   └─ Route handler
```

### Frontend (App.jsx)

```jsx
┌─ LoginPage
│  └─ Email/Password login
│
├─ TicketList
│  ├─ Filters (status, priority, search)
│  ├─ Pagination
│  └─ Click to view detail
│
├─ TicketDetail
│  ├─ Show ticket info
│  ├─ Update status/priority
│  └─ Back button
│
└─ CreateTicket
   ├─ Title input
   ├─ Description textarea
   ├─ Priority select
   └─ Create button
```

---

## 🔄 **Complete Flow**

### User Journey

```
1. USER LOGIN
   ├─ Email & Password enter karo
   ├─ API: POST /auth/login
   ├─ Backend: Password verify + Token generate
   ├─ Frontend: localStorage mein save
   └─ Dashboard show hota hai

2. VIEW TICKETS
   ├─ TicketList component render
   ├─ API: GET /tickets
   ├─ Backend: Database se fetch
   ├─ Filter/Search apply kar sakta hai
   └─ Pagination use kar sakta hai

3. CREATE TICKET
   ├─ "Create Ticket" click
   ├─ Form fill karo
   ├─ API: POST /tickets
   ├─ Backend: Validate + Insert DB
   ├─ Success message
   └─ List refresh hota hai

4. VIEW & UPDATE TICKET
   ├─ Ticket click karo
   ├─ API: GET /tickets/{id}
   ├─ Details show hote hain
   ├─ Status/Priority change karo
   ├─ API: PUT /tickets/{id}
   ├─ Backend: Update DB
   └─ List refresh hota hai

5. LOGOUT
   ├─ Logout click
   ├─ API: POST /auth/logout
   ├─ localStorage clear
   └─ Login page show hota hai
```

---

## 🔌 **API Endpoints**

### Login
```
POST /api.php?route=auth/login
Request: { email, password }
Response: { token, user }
Status: 200 ✅ | 401 ❌
```

### Create Ticket
```
POST /api.php?route=tickets
Headers: Authorization: Bearer {token}
Request: { title, description, priority }
Response: { id }
Status: 201 ✅ | 400/401 ❌
```

### Get Tickets List
```
GET /api.php?route=tickets?page=1&limit=10&status=open&priority=high&search=text
Headers: Authorization: Bearer {token}
Response: { data: [], pagination: {...} }
Status: 200 ✅ | 401 ❌
```

### Get Single Ticket
```
GET /api.php?route=tickets/{id}
Headers: Authorization: Bearer {token}
Response: { id, title, description, status, priority, ... }
Status: 200 ✅ | 401/404 ❌
```

### Update Ticket
```
PUT /api.php?route=tickets/{id}
Headers: Authorization: Bearer {token}
Request: { status?, priority? }
Response: { success: true }
Status: 200 ✅ | 400/401 ❌
```

### Logout
```
POST /api.php?route=auth/logout
Headers: Authorization: Bearer {token}
Response: { success: true }
Status: 200 ✅ | 401 ❌
```

---

## 🔐 **Authentication Flow**

```
LOGIN
├─ User enters credentials
├─ Backend: password_verify() check
├─ Token generate: bin2hex(random_bytes(32))
├─ Token save in DB + localStorage
└─ Next requests use token

PROTECTED CALLS
├─ Frontend: Header mein token bhejo
│  Authorization: Bearer {token}
├─ Backend: Token verify
│  - Token exist?
│  - Expired?
│  - User valid?
├─ ✅ Valid → Access allow
└─ ❌ Invalid → 401 return

LOGOUT
├─ Token delete from DB
├─ localStorage clear
└─ Login page show
```

---

## 📊 **Database Schema**

### users
```sql
id (PK) | email (UNIQUE) | password | name | created_at
```

### auth_tokens
```sql
id (PK) | user_id (FK) | token (UNIQUE) | expires_at | created_at
```

### tickets
```sql
id (PK) | user_id (FK) | title | description | status | priority | created_at | updated_at

Indexes:
- user_id (fast lookup)
- status (filtering)
- priority (filtering)
- created_at (sorting)
```

---

## 🎮 **Frontend State Management**

```javascript
App Level:
├─ user → Logged-in user info
├─ selectedTicket → Current viewing ticket
├─ showCreate → Create form visibility
└─ refreshKey → Force re-render

Component Level:
├─ tickets → List of tickets
├─ loading → Loading state
├─ error → Error message
├─ page → Current page
├─ filters → Active filters
└─ pagination → Page info
```

---

## 🔍 **Key Functions**

### Backend

**login()**
```php
1. Email से user find करो
2. password_verify() से password check करो
3. Token generate करो
4. Database में save करो
5. Return token + user info
```

**verifyToken()**
```php
1. Token को database में search करो
2. Expiry check करो
3. User info return करो
```

**createTicket()**
```php
1. Input validate करो
2. Database में insert करो
3. Return ticket ID
```

**getTickets()**
```php
1. Filters apply करो
2. Search करो
3. Count total records
4. LIMIT/OFFSET लगाओ
5. Return paginated results
```

**updateTicket()**
```php
1. Status/Priority validate करो
2. Database update करो
3. Return success/error
```

### Frontend

**apiService.request()**
```javascript
1. Token get करो localStorage से
2. Authorization header add करो
3. API call करो
4. Response check करो
5. ❌ 401 → Logout + Reload
6. Return data या throw error
```

**useEffect in TicketList**
```javascript
1. Page/Filters change होने पर
2. loadTickets() call हो
3. API से tickets fetch करो
4. State update करो
```

---

## ✅ **Demo Credentials**

```
Email:    ghanshyam@interview.com
Password: ghanshyam@2026
```

---

## 🐛 **Troubleshooting**

| Problem | Fix |
|---------|-----|
| "Invalid credentials" | User exists? Password hash correct? |
| "Failed to fetch" | Backend running? (php -S localhost:8000) |
| "Unauthorized" | Token valid? Expired? |
| "No tickets found" | Tickets exist? Filters correct? |
| "SQL syntax error" | LIMIT/OFFSET valid integers? |
| "Database connection failed" | MySQL running? Credentials correct? |

---

## 📝 **File Locations**

```
project/
├── backend/
│   └── api.php              (✅ All backend logic)
├── frontend/
│   └── src/
│       ├── App.jsx          (✅ All components & logic)
│       └── App.css          (✅ All styling)
└── database/
    └── support_tickets.sql  (✅ Schema)
```

---

## 🚀 **Summary**

| Layer | Technology | Port | Role |
|-------|-----------|------|------|
| **Frontend** | React (Vite) | 5173 | UI + State |
| **Backend** | PHP | 8000 | API + Logic |
| **Database** | MySQL | 3306 | Data Storage |
| **Protocol** | REST API | HTTP | Communication |

---

## 💡 **Key Concepts**

1. **Stateless API** - Token based, no session
2. **Prepared Statements** - SQL injection safe
3. **Password Hashing** - bcrypt for security
4. **CORS** - Cross-origin requests allowed
5. **Component Based** - Reusable React components
6. **Pagination** - Efficient data loading
7. **Filtering** - Dynamic query building

---

## 🎓 **How It Works (Simplified)**

```
User → Frontend
         ↓
      (React)
         ↓
    API Service
         ↓
      HTTP Request
         ↓
     Backend
         ↓
      (PHP)
         ↓
    Database Query
         ↓
      MySQL
         ↓
    Data ← Backend ← Frontend ← User
```

---

**Bas! Itna hi samajhne ke liye kaafi hai!** 🎉

Ye sab process ek dusre ko call kar rahe hain aur data pass kar rahe hain. Baki everything same framework follow kar rahe hai!