# EventHive — Event Management & Ticket Booking REST API

A modular, production-ready backend REST API for managing events, seat inventory, and ticket bookings with role-based access control (`organizer` and `attendee`).

- **Live API Base URL:** `https://b8-a2.vercel.app`

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js, TypeScript
- **Database:** PostgreSQL (NeonDB) using raw SQL queries with parameterized inputs (`pg`)
- **Authentication & Security:** JWT (`jsonwebtoken`), Password Hashing (`bcryptjs`), Role-Based Access Control (RBAC)
- **Validation:** Zod
- **Build & Deployment:** `tsup`, Vercel Serverless (`@vercel/node`)

---

## Project Architecture

```text
src/
├── config/          # Environment variable configuration
├── db/              # PostgreSQL connection pool & schema initialization
├── middleware/      # Auth (JWT), RBAC, Zod validation, and global error handling
├── module/          # Modular feature layers (Auth, Events, Bookings)
├── types/           # Custom TypeScript definitions
├── utils/           # Reusable helper utilities
├── app.ts           # Express app setup, middleware, and route mounting
└── server.ts        # Server entry point (local & Vercel serverless compatible)