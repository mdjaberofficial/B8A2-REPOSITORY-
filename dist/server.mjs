
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// src/utils/AppError.ts
var AppError, AppError_default;
var init_AppError = __esm({
  "src/utils/AppError.ts"() {
    "use strict";
    AppError = class _AppError extends Error {
      statusCode;
      errors;
      // Step 3: Initialize error properties and stack trace
      constructor(statusCode, message, errors) {
        super(message);
        this.statusCode = statusCode;
        if (errors && errors.length > 0) {
          this.errors = errors;
        }
        this.name = "AppError";
        Object.setPrototypeOf(this, _AppError.prototype);
        Error.captureStackTrace(this, this.constructor);
      }
    };
    AppError_default = AppError;
  }
});

// src/utils/sendResponse.ts
var sendResponse, sendResponse_default;
var init_sendResponse = __esm({
  "src/utils/sendResponse.ts"() {
    "use strict";
    sendResponse = (res, payload) => {
      if (res.headersSent) {
        return;
      }
      const isSuccess = payload.success ?? payload.statusCode < 400;
      return res.status(payload.statusCode).json({
        success: isSuccess,
        message: payload.message,
        data: payload.data ?? null,
        ...!isSuccess && payload.errors && payload.errors.length > 0 ? { errors: payload.errors } : {}
      });
    };
    sendResponse_default = sendResponse;
  }
});

// src/middleware/globalErrorHandler.ts
var globalErrorHandler, globalErrorHandler_default;
var init_globalErrorHandler = __esm({
  "src/middleware/globalErrorHandler.ts"() {
    "use strict";
    init_AppError();
    init_sendResponse();
    globalErrorHandler = (err, req, res, next) => {
      console.error("Error:", err);
      if (err instanceof AppError_default) {
        return sendResponse_default(res, {
          statusCode: err.statusCode,
          success: false,
          message: err.message,
          errors: err.errors
        });
      }
      if (err?.code === "23505") {
        return sendResponse_default(res, {
          statusCode: 409,
          success: false,
          message: "Resource already exists"
        });
      }
      if (err?.code === "22P02") {
        return sendResponse_default(res, {
          statusCode: 400,
          success: false,
          message: "Invalid input syntax"
        });
      }
      if (err?.code === "23503" || err?.code === "23514") {
        return sendResponse_default(res, {
          statusCode: 400,
          success: false,
          message: "Invalid reference or constraint violation"
        });
      }
      if (err instanceof SyntaxError && "body" in err) {
        return sendResponse_default(res, {
          statusCode: 400,
          success: false,
          message: "Invalid JSON payload"
        });
      }
      const statusCode = typeof err?.statusCode === "number" ? err.statusCode : 500;
      return sendResponse_default(res, {
        statusCode,
        success: false,
        message: statusCode === 500 ? "Internal Server Error" : err?.message || "Request Failed"
      });
    };
    globalErrorHandler_default = globalErrorHandler;
  }
});

// src/middleware/logger.ts
import fs from "fs";
var logger, logger_default;
var init_logger = __esm({
  "src/middleware/logger.ts"() {
    "use strict";
    logger = (req, res, next) => {
      const log = `
Method: ${req.method} | URL: ${req.originalUrl} | Time: ${(/* @__PURE__ */ new Date()).toISOString()}
`;
      fs.appendFile("logger.txt", log, (error) => {
        if (error) {
          console.error("Logger error:", error);
        }
      });
      next();
    };
    logger_default = logger;
  }
});

// src/middleware/validateRequest.ts
var validateRequest, validateRequest_default;
var init_validateRequest = __esm({
  "src/middleware/validateRequest.ts"() {
    "use strict";
    init_AppError();
    validateRequest = (schema) => {
      return async (req, res, next) => {
        const parsed = await schema.safeParseAsync({
          body: req.body,
          query: req.query,
          params: req.params
        });
        if (!parsed.success) {
          const formattedErrors = parsed.error.issues.map((issue) => {
            const lastSegment = issue.path[issue.path.length - 1];
            const field = typeof lastSegment === "string" || typeof lastSegment === "number" ? lastSegment : issue.path.join(".");
            return {
              field,
              message: issue.message
            };
          });
          next(new AppError_default(400, "Validation Error", formattedErrors));
          return;
        }
        if (typeof parsed.data === "object" && parsed.data !== null && "body" in parsed.data && parsed.data.body !== void 0) {
          req.body = parsed.data.body;
        }
        next();
      };
    };
    validateRequest_default = validateRequest;
  }
});

// src/config/index.ts
import dotenv from "dotenv";
import path from "path";
var config, config_default;
var init_config = __esm({
  "src/config/index.ts"() {
    "use strict";
    dotenv.config({
      path: path.join(process.cwd(), ".env")
    });
    config = {
      port: process.env.PORT ? Number(process.env.PORT) : 5e3,
      connection_string: process.env.DATABASE_URL,
      jwt_secret: process.env.JWT_SECRET,
      jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d"
    };
    config_default = config;
  }
});

// src/db/index.ts
import { Pool } from "pg";
var pool, initDB;
var init_db = __esm({
  "src/db/index.ts"() {
    "use strict";
    init_config();
    pool = new Pool({
      connectionString: config_default.connection_string
    });
    initDB = async () => {
      try {
        await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
        await pool.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        date TIMESTAMPTZ NOT NULL,
        location VARCHAR(255) NOT NULL,
        total_seats INT NOT NULL CHECK (total_seats > 0),
        available_seats INT NOT NULL CHECK (available_seats >= 0),
        price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
        organizer_id INT NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
        await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INT NOT NULL REFERENCES users(id),
        tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
        console.log("Database Connected & Tables Verified!!");
      } catch (error) {
        console.error("Error initializing database:", error);
      }
    };
  }
});

// src/types/index.ts
var USER_ROLE;
var init_types = __esm({
  "src/types/index.ts"() {
    "use strict";
    USER_ROLE = {
      attendee: "attendee",
      organizer: "organizer"
    };
  }
});

// src/module/auth/auth.service.ts
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
var signupUser, loginUser, authService;
var init_auth_service = __esm({
  "src/module/auth/auth.service.ts"() {
    "use strict";
    init_config();
    init_db();
    init_types();
    init_AppError();
    signupUser = async (payload) => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const role = payload.role ?? USER_ROLE.attendee;
      const existingUser = await pool.query(
        `
    SELECT id
    FROM users
    WHERE email = $1
    `,
        [normalizedEmail]
      );
      if (existingUser.rowCount && existingUser.rowCount > 0) {
        throw new AppError_default(409, "User with this email already exists");
      }
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(payload.password, saltRounds);
      const inserted = await pool.query(
        `
    INSERT INTO users (name, email, password, role)
    VALUES ($1, $2, $3, $4)
    RETURNING id, name, email, role, created_at, updated_at
    `,
        [payload.name.trim(), normalizedEmail, hashedPassword, role]
      );
      const user = inserted.rows[0];
      return user;
    };
    loginUser = async (payload) => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const result = await pool.query(
        `
    SELECT id, name, email, password, role, created_at, updated_at
    FROM users
    WHERE email = $1
    `,
        [normalizedEmail]
      );
      const dbUser = result.rows[0];
      if (!dbUser) {
        throw new AppError_default(401, "Invalid email or password");
      }
      const isPasswordMatch = await bcrypt.compare(payload.password, dbUser.password);
      if (!isPasswordMatch) {
        throw new AppError_default(401, "Invalid email or password");
      }
      if (!config_default.jwt_secret) {
        throw new AppError_default(500, "Internal Server Error");
      }
      const signOptions = {
        expiresIn: config_default.jwt_expires_in
      };
      const token = jwt.sign(
        {
          id: dbUser.id,
          role: dbUser.role
        },
        config_default.jwt_secret,
        signOptions
      );
      const { password: _password, ...safeUser } = dbUser;
      return {
        token,
        user: safeUser
      };
    };
    authService = {
      signupUser,
      loginUser
    };
  }
});

// src/module/auth/auth.controller.ts
var signup, login, authController;
var init_auth_controller = __esm({
  "src/module/auth/auth.controller.ts"() {
    "use strict";
    init_sendResponse();
    init_auth_service();
    signup = async (req, res, next) => {
      try {
        const user = await authService.signupUser(req.body);
        sendResponse_default(res, {
          statusCode: 201,
          success: true,
          message: "User registered successfully",
          data: user
        });
      } catch (error) {
        next(error);
      }
    };
    login = async (req, res, next) => {
      try {
        const result = await authService.loginUser(req.body);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Login successful",
          data: result
        });
      } catch (error) {
        next(error);
      }
    };
    authController = {
      signup,
      login
    };
  }
});

// src/module/auth/auth.validation.ts
import { z } from "zod";
var signupZodSchema, loginZodSchema;
var init_auth_validation = __esm({
  "src/module/auth/auth.validation.ts"() {
    "use strict";
    init_types();
    signupZodSchema = z.object({
      body: z.object({
        name: z.string({ message: "Name is required" }).trim().min(1, "Name cannot be empty"),
        email: z.string({ message: "Email is required" }).trim().toLowerCase().email("Invalid email address"),
        password: z.string({ message: "Password is required" }).min(6, "Password must be at least 6 characters"),
        role: z.enum([USER_ROLE.attendee, USER_ROLE.organizer], {
          message: "Role must be either attendee or organizer"
        }).optional()
      })
    });
    loginZodSchema = z.object({
      body: z.object({
        email: z.string({ message: "Email is required" }).trim().toLowerCase().email("Invalid email address"),
        password: z.string({ message: "Password is required" }).min(1, "Password is required")
      })
    });
  }
});

// src/module/auth/auth.route.ts
import { Router } from "express";
var router, authRoutes;
var init_auth_route = __esm({
  "src/module/auth/auth.route.ts"() {
    "use strict";
    init_validateRequest();
    init_auth_controller();
    init_auth_validation();
    router = Router();
    router.post("/signup", validateRequest_default(signupZodSchema), authController.signup);
    router.post("/login", validateRequest_default(loginZodSchema), authController.login);
    authRoutes = router;
  }
});

// src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
var auth, auth_default;
var init_auth = __esm({
  "src/middleware/auth.ts"() {
    "use strict";
    init_config();
    init_db();
    init_AppError();
    auth = (...allowedRoles) => {
      return async (req, res, next) => {
        try {
          const authHeader = req.headers.authorization;
          if (!authHeader || !authHeader.trim()) {
            throw new AppError_default(401, "Unauthorized access! No token provided.");
          }
          if (!config_default.jwt_secret) {
            throw new AppError_default(500, "Internal Server Error");
          }
          const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : authHeader.trim();
          if (!token) {
            throw new AppError_default(401, "Unauthorized access! Invalid token format.");
          }
          let decoded;
          try {
            decoded = jwt2.verify(token, config_default.jwt_secret);
          } catch {
            throw new AppError_default(401, "Unauthorized access! Invalid or expired token.");
          }
          const userId = Number(decoded.id);
          if (!decoded.id || Number.isNaN(userId) || !decoded.role) {
            throw new AppError_default(401, "Unauthorized access! Invalid token payload.");
          }
          const result = await pool.query(
            `
        SELECT id, role
        FROM users
        WHERE id = $1
        `,
            [userId]
          );
          if (result.rowCount === 0 || !result.rows[0]) {
            throw new AppError_default(401, "Unauthorized access! User not found.");
          }
          const dbUser = result.rows[0];
          if (allowedRoles.length > 0 && !allowedRoles.includes(dbUser.role)) {
            throw new AppError_default(403, "Forbidden! You do not have permission to access this resource.");
          }
          req.user = {
            id: dbUser.id,
            role: dbUser.role
          };
          next();
        } catch (error) {
          next(error);
        }
      };
    };
    auth_default = auth;
  }
});

// src/module/booking/booking.service.ts
var createBooking, getMyBookings, cancelBooking, bookingService;
var init_booking_service = __esm({
  "src/module/booking/booking.service.ts"() {
    "use strict";
    init_db();
    init_AppError();
    createBooking = async (attendeeId, payload) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const eventResult = await client.query(
          `
      SELECT
        id,
        date,
        available_seats,
        price,
        organizer_id
      FROM events
      WHERE id = $1
      FOR UPDATE
      `,
          [payload.event_id]
        );
        if (eventResult.rowCount === 0 || !eventResult.rows[0]) {
          throw new AppError_default(404, "Event not found");
        }
        const event = eventResult.rows[0];
        if (event.organizer_id === attendeeId) {
          throw new AppError_default(403, "Forbidden! Organizers cannot book their own event");
        }
        const eventDate = new Date(event.date);
        if (Number.isNaN(eventDate.getTime()) || eventDate.getTime() <= Date.now()) {
          throw new AppError_default(400, "Cannot book tickets for a past or already started event");
        }
        if (event.available_seats < payload.tickets_booked) {
          throw new AppError_default(400, "Not enough available seats for this event");
        }
        const unitPrice = Number(event.price);
        const totalPrice = Number((unitPrice * payload.tickets_booked).toFixed(2));
        await client.query(
          `
      UPDATE events
      SET
        available_seats = available_seats - $1,
        updated_at = NOW()
      WHERE id = $2
      `,
          [payload.tickets_booked, event.id]
        );
        const bookingResult = await client.query(
          `
      INSERT INTO bookings (
        event_id,
        attendee_id,
        tickets_booked,
        total_price,
        status
      )
      VALUES ($1, $2, $3, $4, 'confirmed')
      RETURNING
        id,
        event_id,
        attendee_id,
        tickets_booked,
        total_price,
        status,
        created_at,
        updated_at
      `,
          [event.id, attendeeId, payload.tickets_booked, totalPrice]
        );
        await client.query("COMMIT");
        return bookingResult.rows[0];
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    };
    getMyBookings = async (userId) => {
      const result = await pool.query(
        `
    SELECT
      b.id,
      b.event_id,
      b.attendee_id,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at,
      b.updated_at,
      json_build_object(
        'id', e.id,
        'title', e.title,
        'category', e.category,
        'date', e.date,
        'location', e.location,
        'price', e.price
      ) AS event
    FROM bookings b
    INNER JOIN events e ON e.id = b.event_id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC, b.id DESC
    `,
        [userId]
      );
      return result.rows;
    };
    cancelBooking = async (bookingId, userId) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const bookingResult = await client.query(
          `
      SELECT
        b.id,
        b.event_id,
        b.attendee_id,
        b.tickets_booked,
        b.total_price,
        b.status,
        b.created_at,
        b.updated_at,
        e.date AS event_date
      FROM bookings b
      INNER JOIN events e ON e.id = b.event_id
      WHERE b.id = $1
      FOR UPDATE OF b
      `,
          [bookingId]
        );
        if (bookingResult.rowCount === 0 || !bookingResult.rows[0]) {
          throw new AppError_default(404, "Booking not found");
        }
        const bookingRow = bookingResult.rows[0];
        if (bookingRow.attendee_id !== userId) {
          throw new AppError_default(403, "Forbidden! You can only cancel your own bookings");
        }
        if (bookingRow.status === "cancelled") {
          throw new AppError_default(409, "Booking is already cancelled");
        }
        const eventDate = new Date(bookingRow.event_date);
        if (Number.isNaN(eventDate.getTime()) || eventDate.getTime() <= Date.now()) {
          throw new AppError_default(400, "Cannot cancel a booking after the event date has passed");
        }
        await client.query(
          `
      UPDATE events
      SET
        available_seats = available_seats + $1,
        updated_at = NOW()
      WHERE id = $2
      `,
          [bookingRow.tickets_booked, bookingRow.event_id]
        );
        const updatedBookingResult = await client.query(
          `
      UPDATE bookings
      SET
        status = 'cancelled',
        updated_at = NOW()
      WHERE id = $1
      RETURNING
        id,
        event_id,
        attendee_id,
        tickets_booked,
        total_price,
        status,
        created_at,
        updated_at
      `,
          [bookingId]
        );
        await client.query("COMMIT");
        return updatedBookingResult.rows[0];
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    };
    bookingService = {
      createBooking,
      getMyBookings,
      cancelBooking
    };
  }
});

// src/module/booking/booking.controller.ts
var createBooking2, getMyBookings2, cancelBooking2, bookingController;
var init_booking_controller = __esm({
  "src/module/booking/booking.controller.ts"() {
    "use strict";
    init_sendResponse();
    init_booking_service();
    createBooking2 = async (req, res, next) => {
      try {
        const userId = req.user.id;
        const booking = await bookingService.createBooking(userId, req.body);
        sendResponse_default(res, {
          statusCode: 201,
          success: true,
          message: "Booking created successfully",
          data: booking
        });
      } catch (error) {
        next(error);
      }
    };
    getMyBookings2 = async (req, res, next) => {
      try {
        const userId = req.user.id;
        const bookings = await bookingService.getMyBookings(userId);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Bookings retrieved successfully",
          data: bookings
        });
      } catch (error) {
        next(error);
      }
    };
    cancelBooking2 = async (req, res, next) => {
      try {
        const bookingId = Number(req.params.id);
        const userId = req.user.id;
        const updatedBooking = await bookingService.cancelBooking(bookingId, userId);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Booking cancelled successfully",
          data: updatedBooking
        });
      } catch (error) {
        next(error);
      }
    };
    bookingController = {
      createBooking: createBooking2,
      getMyBookings: getMyBookings2,
      cancelBooking: cancelBooking2
    };
  }
});

// src/module/booking/booking.validation.ts
import { z as z2 } from "zod";
var createBookingZodSchema, bookingIdParamZodSchema;
var init_booking_validation = __esm({
  "src/module/booking/booking.validation.ts"() {
    "use strict";
    createBookingZodSchema = z2.object({
      body: z2.object({
        event_id: z2.coerce.number({ message: "Event ID must be a number" }).int("Event ID must be an integer").positive("Event ID must be a positive integer"),
        tickets_booked: z2.coerce.number({ message: "Tickets booked must be a number" }).int("Tickets booked must be an integer").positive("Tickets booked must be greater than 0")
      })
    });
    bookingIdParamZodSchema = z2.object({
      params: z2.object({
        id: z2.string().regex(/^\d+$/, "Booking ID must be a valid positive integer")
      })
    });
  }
});

// src/module/booking/booking.route.ts
import { Router as Router2 } from "express";
var router2, bookingRoutes;
var init_booking_route = __esm({
  "src/module/booking/booking.route.ts"() {
    "use strict";
    init_auth();
    init_validateRequest();
    init_types();
    init_booking_controller();
    init_booking_validation();
    router2 = Router2();
    router2.post(
      "/",
      auth_default(USER_ROLE.attendee, USER_ROLE.organizer),
      validateRequest_default(createBookingZodSchema),
      bookingController.createBooking
    );
    router2.get(
      "/",
      auth_default(USER_ROLE.attendee, USER_ROLE.organizer),
      bookingController.getMyBookings
    );
    router2.patch(
      "/:id/cancel",
      auth_default(USER_ROLE.attendee, USER_ROLE.organizer),
      validateRequest_default(bookingIdParamZodSchema),
      bookingController.cancelBooking
    );
    bookingRoutes = router2;
  }
});

// src/module/event/event.service.ts
var createEvent, getAllEvents, getEventById, updateEvent, deleteEvent, eventService;
var init_event_service = __esm({
  "src/module/event/event.service.ts"() {
    "use strict";
    init_db();
    init_AppError();
    createEvent = async (organizerId, payload) => {
      const result = await pool.query(
        `
    INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at
    `,
        [
          payload.title.trim(),
          payload.description.trim(),
          payload.category.trim(),
          payload.date,
          payload.location.trim(),
          payload.total_seats,
          payload.total_seats,
          payload.price,
          organizerId
        ]
      );
      return result.rows[0];
    };
    getAllEvents = async (query) => {
      const search = query.search?.trim();
      if (search) {
        const result2 = await pool.query(
          `
      SELECT
        id,
        title,
        description,
        category,
        date,
        location,
        total_seats,
        available_seats,
        price,
        organizer_id,
        created_at,
        updated_at
      FROM events
      WHERE title ILIKE $1 OR description ILIKE $1
      ORDER BY created_at DESC, id DESC
      `,
          [`%${search}%`]
        );
        return result2.rows;
      }
      const result = await pool.query(
        `
    SELECT
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at
    FROM events
    ORDER BY created_at DESC, id DESC
    `
      );
      return result.rows;
    };
    getEventById = async (eventId) => {
      const result = await pool.query(
        `
    SELECT
      e.id,
      e.title,
      e.description,
      e.category,
      e.date,
      e.location,
      e.total_seats,
      e.available_seats,
      e.price,
      e.organizer_id,
      e.created_at,
      e.updated_at,
      json_build_object(
        'id', u.id,
        'name', u.name,
        'email', u.email
      ) AS organizer
    FROM events e
    INNER JOIN users u ON u.id = e.organizer_id
    WHERE e.id = $1
    `,
        [eventId]
      );
      if (result.rowCount === 0 || !result.rows[0]) {
        throw new AppError_default(404, "Event not found");
      }
      return result.rows[0];
    };
    updateEvent = async (eventId, userId, payload) => {
      const existingResult = await pool.query(
        `
    SELECT
      id,
      total_seats,
      available_seats,
      organizer_id
    FROM events
    WHERE id = $1
    `,
        [eventId]
      );
      if (existingResult.rowCount === 0 || !existingResult.rows[0]) {
        throw new AppError_default(404, "Event not found");
      }
      const currentEvent = existingResult.rows[0];
      if (currentEvent.organizer_id !== userId) {
        throw new AppError_default(403, "Forbidden! You can only update your own events");
      }
      let nextAvailableSeats;
      if (payload.total_seats !== void 0) {
        const confirmedSold = currentEvent.total_seats - currentEvent.available_seats;
        const recalculatedAvailableSeats = payload.total_seats - confirmedSold;
        if (recalculatedAvailableSeats < 0) {
          throw new AppError_default(
            400,
            "Cannot reduce total_seats below already confirmed ticket bookings"
          );
        }
        nextAvailableSeats = recalculatedAvailableSeats;
      }
      const setClauses = [];
      const values = [];
      let paramIndex = 1;
      if (payload.title !== void 0) {
        setClauses.push(`title = $${paramIndex++}`);
        values.push(payload.title.trim());
      }
      if (payload.description !== void 0) {
        setClauses.push(`description = $${paramIndex++}`);
        values.push(payload.description.trim());
      }
      if (payload.category !== void 0) {
        setClauses.push(`category = $${paramIndex++}`);
        values.push(payload.category.trim());
      }
      if (payload.date !== void 0) {
        setClauses.push(`date = $${paramIndex++}`);
        values.push(payload.date);
      }
      if (payload.location !== void 0) {
        setClauses.push(`location = $${paramIndex++}`);
        values.push(payload.location.trim());
      }
      if (payload.total_seats !== void 0 && nextAvailableSeats !== void 0) {
        setClauses.push(`total_seats = $${paramIndex++}`);
        values.push(payload.total_seats);
        setClauses.push(`available_seats = $${paramIndex++}`);
        values.push(nextAvailableSeats);
      }
      if (payload.price !== void 0) {
        setClauses.push(`price = $${paramIndex++}`);
        values.push(payload.price);
      }
      setClauses.push(`updated_at = NOW()`);
      values.push(eventId);
      const idParam = paramIndex;
      const updatedResult = await pool.query(
        `
    UPDATE events
    SET ${setClauses.join(", ")}
    WHERE id = $${idParam}
    RETURNING
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at
    `,
        values
      );
      return updatedResult.rows[0];
    };
    deleteEvent = async (eventId, userId) => {
      const existingResult = await pool.query(
        `
    SELECT id, organizer_id
    FROM events
    WHERE id = $1
    `,
        [eventId]
      );
      if (existingResult.rowCount === 0 || !existingResult.rows[0]) {
        throw new AppError_default(404, "Event not found");
      }
      const event = existingResult.rows[0];
      if (event.organizer_id !== userId) {
        throw new AppError_default(403, "Forbidden! You can only delete your own events");
      }
      const confirmedBookingsResult = await pool.query(
        `
    SELECT id
    FROM bookings
    WHERE event_id = $1 AND status = 'confirmed'
    LIMIT 1
    `,
        [eventId]
      );
      if (confirmedBookingsResult.rowCount && confirmedBookingsResult.rowCount > 0) {
        throw new AppError_default(
          400,
          "Cannot delete event with active confirmed bookings"
        );
      }
      await pool.query(
        `
    DELETE FROM events
    WHERE id = $1
    `,
        [eventId]
      );
      return null;
    };
    eventService = {
      createEvent,
      getAllEvents,
      getEventById,
      updateEvent,
      deleteEvent
    };
  }
});

// src/module/event/event.controller.ts
var createEvent2, getAllEvents2, getEventById2, updateEvent2, deleteEvent2, eventController;
var init_event_controller = __esm({
  "src/module/event/event.controller.ts"() {
    "use strict";
    init_sendResponse();
    init_event_service();
    createEvent2 = async (req, res, next) => {
      try {
        const organizerId = req.user.id;
        const event = await eventService.createEvent(organizerId, req.body);
        sendResponse_default(res, {
          statusCode: 201,
          success: true,
          message: "Event created successfully",
          data: event
        });
      } catch (error) {
        next(error);
      }
    };
    getAllEvents2 = async (req, res, next) => {
      try {
        const search = typeof req.query.search === "string" ? req.query.search : void 0;
        const events = await eventService.getAllEvents({ search });
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Events retrieved successfully",
          data: events
        });
      } catch (error) {
        next(error);
      }
    };
    getEventById2 = async (req, res, next) => {
      try {
        const eventId = Number(req.params.id);
        const event = await eventService.getEventById(eventId);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Event retrieved successfully",
          data: event
        });
      } catch (error) {
        next(error);
      }
    };
    updateEvent2 = async (req, res, next) => {
      try {
        const eventId = Number(req.params.id);
        const userId = req.user.id;
        const updatedEvent = await eventService.updateEvent(eventId, userId, req.body);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Event updated successfully",
          data: updatedEvent
        });
      } catch (error) {
        next(error);
      }
    };
    deleteEvent2 = async (req, res, next) => {
      try {
        const eventId = Number(req.params.id);
        const userId = req.user.id;
        await eventService.deleteEvent(eventId, userId);
        sendResponse_default(res, {
          statusCode: 200,
          success: true,
          message: "Event deleted successfully",
          data: null
        });
      } catch (error) {
        next(error);
      }
    };
    eventController = {
      createEvent: createEvent2,
      getAllEvents: getAllEvents2,
      getEventById: getEventById2,
      updateEvent: updateEvent2,
      deleteEvent: deleteEvent2
    };
  }
});

// src/module/event/event.validation.ts
import { z as z3 } from "zod";
var createEventZodSchema, updateEventZodSchema, eventIdParamZodSchema;
var init_event_validation = __esm({
  "src/module/event/event.validation.ts"() {
    "use strict";
    createEventZodSchema = z3.object({
      body: z3.object({
        title: z3.string({ message: "Title is required" }).trim().min(1, "Title cannot be empty"),
        description: z3.string({ message: "Description is required" }).trim().min(1, "Description cannot be empty"),
        category: z3.string({ message: "Category is required" }).trim().min(1, "Category cannot be empty"),
        date: z3.string({ message: "Date is required" }).trim().refine((val) => !Number.isNaN(Date.parse(val)), {
          message: "Date must be a valid ISO date string"
        }),
        location: z3.string({ message: "Location is required" }).trim().min(1, "Location cannot be empty"),
        total_seats: z3.coerce.number({ message: "Total seats must be a number" }).int("Total seats must be an integer").positive("Total seats must be greater than 0"),
        price: z3.coerce.number({ message: "Price must be a number" }).min(0, "Price cannot be negative")
      })
    });
    updateEventZodSchema = z3.object({
      params: z3.object({
        id: z3.string().regex(/^\d+$/, "Event ID must be a valid positive integer")
      }),
      body: z3.object({
        title: z3.string().trim().min(1, "Title cannot be empty").optional(),
        description: z3.string().trim().min(1, "Description cannot be empty").optional(),
        category: z3.string().trim().min(1, "Category cannot be empty").optional(),
        date: z3.string().trim().refine((val) => !Number.isNaN(Date.parse(val)), {
          message: "Date must be a valid ISO date string"
        }).optional(),
        location: z3.string().trim().min(1, "Location cannot be empty").optional(),
        total_seats: z3.coerce.number({ message: "Total seats must be a number" }).int("Total seats must be an integer").positive("Total seats must be greater than 0").optional(),
        price: z3.coerce.number({ message: "Price must be a number" }).min(0, "Price cannot be negative").optional()
      }).refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided for update"
      })
    });
    eventIdParamZodSchema = z3.object({
      params: z3.object({
        id: z3.string().regex(/^\d+$/, "Event ID must be a valid positive integer")
      })
    });
  }
});

// src/module/event/event.route.ts
import { Router as Router3 } from "express";
var router3, eventRoutes;
var init_event_route = __esm({
  "src/module/event/event.route.ts"() {
    "use strict";
    init_auth();
    init_validateRequest();
    init_types();
    init_event_controller();
    init_event_validation();
    router3 = Router3();
    router3.get("/", eventController.getAllEvents);
    router3.get(
      "/:id",
      validateRequest_default(eventIdParamZodSchema),
      eventController.getEventById
    );
    router3.post(
      "/",
      auth_default(USER_ROLE.organizer),
      validateRequest_default(createEventZodSchema),
      eventController.createEvent
    );
    router3.patch(
      "/:id",
      auth_default(USER_ROLE.organizer),
      validateRequest_default(updateEventZodSchema),
      eventController.updateEvent
    );
    router3.delete(
      "/:id",
      auth_default(USER_ROLE.organizer),
      validateRequest_default(eventIdParamZodSchema),
      eventController.deleteEvent
    );
    eventRoutes = router3;
  }
});

// src/app.ts
import express from "express";
var app, app_default;
var init_app = __esm({
  "src/app.ts"() {
    "use strict";
    init_globalErrorHandler();
    init_logger();
    init_auth_route();
    init_booking_route();
    init_event_route();
    init_sendResponse();
    app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use(logger_default);
    app.get("/", (req, res) => {
      sendResponse_default(res, {
        statusCode: 200,
        success: true,
        message: "EventHive API is running!",
        data: null
      });
    });
    app.use("/api/v1/auth", authRoutes);
    app.use("/api/v1/events", eventRoutes);
    app.use("/api/v1/bookings", bookingRoutes);
    app.use((req, res, next) => {
      sendResponse_default(res, {
        statusCode: 404,
        success: false,
        message: "Route not found",
        errors: [
          {
            field: "path",
            message: `Cannot ${req.method} ${req.originalUrl}`
          }
        ]
      });
    });
    app.use(globalErrorHandler_default);
    app_default = app;
  }
});

// src/server.ts
var require_server = __commonJS({
  "src/server.ts"() {
    init_app();
    init_config();
    init_db();
    var startServer = async () => {
      try {
        await initDB();
        app_default.listen(config_default.port, () => {
          console.log(`Server is running on port ${config_default.port}`);
        });
      } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
      }
    };
    startServer();
  }
});
export default require_server();
//# sourceMappingURL=server.mjs.map