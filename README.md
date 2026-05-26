# MediQueue Server

Express + MongoDB backend for MediQueue tutor booking platform.

## Setup

```bash
npm install
cp .env.example .env   # fill in MongoDB URI and JWT secret
npm run dev
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /jwt | No | Generate JWT token |
| GET | /tutors | No | Get all tutors (search, filter, limit) |
| GET | /tutors/:id | No | Get single tutor |
| POST | /tutors | Yes | Add new tutor |
| PUT | /tutors/:id | Yes | Update tutor |
| DELETE | /tutors/:id | Yes | Delete tutor |
| PATCH | /tutors/:id/decrease-slot | Yes | Decrease slot count |
| GET | /my-tutors?email= | Yes | Get user's tutors |
| POST | /bookings | Yes | Create booking |
| GET | /my-bookings?email= | Yes | Get user's bookings |
| PATCH | /bookings/:id/cancel | Yes | Cancel booking |
