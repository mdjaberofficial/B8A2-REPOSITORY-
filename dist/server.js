"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/app.ts
var import_express4 = __toESM(require("express"));

// src/utils/AppError.ts
var AppError = class _AppError extends Error {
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
var AppError_default = AppError;

// src/utils/sendResponse.ts
var sendResponse = (res, payload) => {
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
var sendResponse_default = sendResponse;

// src/middleware/globalErrorHandler.ts
var globalErrorHandler = (err, req, res, next) => {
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
var globalErrorHandler_default = globalErrorHandler;

// src/middleware/logger.ts
var import_fs = __toESM(require("fs"));
var logger = (req, res, next) => {
  const log = `
Method: ${req.method} | URL: ${req.originalUrl} | Time: ${(/* @__PURE__ */ new Date()).toISOString()}
`;
  import_fs.default.appendFile("logger.txt", log, (error) => {
    if (error) {
      console.error("Logger error:", error);
    }
  });
  next();
};
var logger_default = logger;

// src/module/auth/auth.route.ts
var import_express = require("express");

// src/middleware/validateRequest.ts
var validateRequest = (schema) => {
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
var validateRequest_default = validateRequest;

// src/module/auth/auth.service.ts
var import_bcrypt = __toESM(require("bcrypt"));
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));

// src/config/index.ts
var import_dotenv = __toESM(require("dotenv"));
var import_path = __toESM(require("path"));
import_dotenv.default.config({
  path: import_path.default.join(process.cwd(), ".env")
});
var config = {
  port: process.env.PORT ? Number(process.env.PORT) : 5e3,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d"
};
var config_default = config;

// src/db/index.ts
var import_pg = require("pg");
var pool = new import_pg.Pool({
  connectionString: config_default.connection_string,
  ssl: {
    rejectUnauthorized: false
  },
  max: 5,
  idleTimeoutMillis: 1e4,
  connectionTimeoutMillis: 1e4
});
pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});
var initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('organizer', 'attendee')),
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
        organizer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log("Database tables initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
};

// src/types/index.ts
var USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer"
};

// src/module/auth/auth.service.ts
var signupUser = async (payload) => {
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
  const hashedPassword = await import_bcrypt.default.hash(payload.password, saltRounds);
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
var loginUser = async (payload) => {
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
  const isPasswordMatch = await import_bcrypt.default.compare(payload.password, dbUser.password);
  if (!isPasswordMatch) {
    throw new AppError_default(401, "Invalid email or password");
  }
  if (!config_default.jwt_secret) {
    throw new AppError_default(500, "Internal Server Error");
  }
  const signOptions = {
    expiresIn: config_default.jwt_expires_in
  };
  const token = import_jsonwebtoken.default.sign(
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
var authService = {
  signupUser,
  loginUser
};

// src/module/auth/auth.controller.ts
var signup = async (req, res, next) => {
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
var login = async (req, res, next) => {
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
var authController = {
  signup,
  login
};

// src/module/auth/auth.validation.ts
var import_zod = require("zod");
var signupZodSchema = import_zod.z.object({
  body: import_zod.z.object({
    name: import_zod.z.string({ message: "Name is required" }).trim().min(1, "Name cannot be empty"),
    email: import_zod.z.string({ message: "Email is required" }).trim().toLowerCase().email("Invalid email address"),
    password: import_zod.z.string({ message: "Password is required" }).min(6, "Password must be at least 6 characters"),
    role: import_zod.z.enum([USER_ROLE.attendee, USER_ROLE.organizer], {
      message: "Role must be either attendee or organizer"
    }).optional()
  })
});
var loginZodSchema = import_zod.z.object({
  body: import_zod.z.object({
    email: import_zod.z.string({ message: "Email is required" }).trim().toLowerCase().email("Invalid email address"),
    password: import_zod.z.string({ message: "Password is required" }).min(1, "Password is required")
  })
});

// src/module/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", validateRequest_default(signupZodSchema), authController.signup);
router.post("/login", validateRequest_default(loginZodSchema), authController.login);
var authRoutes = router;

// src/module/booking/booking.route.ts
var import_express2 = require("express");

// src/middleware/auth.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"));
var auth = (...allowedRoles) => {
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
        decoded = import_jsonwebtoken2.default.verify(token, config_default.jwt_secret);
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
var auth_default = auth;

// src/module/booking/booking.service.ts
var createBooking = async (attendeeId, payload) => {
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
var getMyBookings = async (userId) => {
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
var cancelBooking = async (bookingId, userId) => {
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
var bookingService = {
  createBooking,
  getMyBookings,
  cancelBooking
};

// src/module/booking/booking.controller.ts
var createBooking2 = async (req, res, next) => {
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
var getMyBookings2 = async (req, res, next) => {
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
var cancelBooking2 = async (req, res, next) => {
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
var bookingController = {
  createBooking: createBooking2,
  getMyBookings: getMyBookings2,
  cancelBooking: cancelBooking2
};

// src/module/booking/booking.validation.ts
var import_zod2 = require("zod");
var createBookingZodSchema = import_zod2.z.object({
  body: import_zod2.z.object({
    event_id: import_zod2.z.coerce.number({ message: "Event ID must be a number" }).int("Event ID must be an integer").positive("Event ID must be a positive integer"),
    tickets_booked: import_zod2.z.coerce.number({ message: "Tickets booked must be a number" }).int("Tickets booked must be an integer").positive("Tickets booked must be greater than 0")
  })
});
var bookingIdParamZodSchema = import_zod2.z.object({
  params: import_zod2.z.object({
    id: import_zod2.z.string().regex(/^\d+$/, "Booking ID must be a valid positive integer")
  })
});

// src/module/booking/booking.route.ts
var router2 = (0, import_express2.Router)();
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
var bookingRoutes = router2;

// src/module/event/event.route.ts
var import_express3 = require("express");

// src/module/event/event.service.ts
var createEvent = async (organizerId, payload) => {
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
var getAllEvents = async (query) => {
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
var getEventById = async (eventId) => {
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
var updateEvent = async (eventId, userId, payload) => {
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
var deleteEvent = async (eventId, userId) => {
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
var eventService = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
};

// src/module/event/event.controller.ts
var createEvent2 = async (req, res, next) => {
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
var getAllEvents2 = async (req, res, next) => {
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
var getEventById2 = async (req, res, next) => {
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
var updateEvent2 = async (req, res, next) => {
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
var deleteEvent2 = async (req, res, next) => {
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
var eventController = {
  createEvent: createEvent2,
  getAllEvents: getAllEvents2,
  getEventById: getEventById2,
  updateEvent: updateEvent2,
  deleteEvent: deleteEvent2
};

// src/module/event/event.validation.ts
var import_zod3 = require("zod");
var createEventZodSchema = import_zod3.z.object({
  body: import_zod3.z.object({
    title: import_zod3.z.string({ message: "Title is required" }).trim().min(1, "Title cannot be empty"),
    description: import_zod3.z.string({ message: "Description is required" }).trim().min(1, "Description cannot be empty"),
    category: import_zod3.z.string({ message: "Category is required" }).trim().min(1, "Category cannot be empty"),
    date: import_zod3.z.string({ message: "Date is required" }).trim().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Date must be a valid ISO date string"
    }),
    location: import_zod3.z.string({ message: "Location is required" }).trim().min(1, "Location cannot be empty"),
    total_seats: import_zod3.z.coerce.number({ message: "Total seats must be a number" }).int("Total seats must be an integer").positive("Total seats must be greater than 0"),
    price: import_zod3.z.coerce.number({ message: "Price must be a number" }).min(0, "Price cannot be negative")
  })
});
var updateEventZodSchema = import_zod3.z.object({
  params: import_zod3.z.object({
    id: import_zod3.z.string().regex(/^\d+$/, "Event ID must be a valid positive integer")
  }),
  body: import_zod3.z.object({
    title: import_zod3.z.string().trim().min(1, "Title cannot be empty").optional(),
    description: import_zod3.z.string().trim().min(1, "Description cannot be empty").optional(),
    category: import_zod3.z.string().trim().min(1, "Category cannot be empty").optional(),
    date: import_zod3.z.string().trim().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Date must be a valid ISO date string"
    }).optional(),
    location: import_zod3.z.string().trim().min(1, "Location cannot be empty").optional(),
    total_seats: import_zod3.z.coerce.number({ message: "Total seats must be a number" }).int("Total seats must be an integer").positive("Total seats must be greater than 0").optional(),
    price: import_zod3.z.coerce.number({ message: "Price must be a number" }).min(0, "Price cannot be negative").optional()
  }).refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update"
  })
});
var eventIdParamZodSchema = import_zod3.z.object({
  params: import_zod3.z.object({
    id: import_zod3.z.string().regex(/^\d+$/, "Event ID must be a valid positive integer")
  })
});

// src/module/event/event.route.ts
var router3 = (0, import_express3.Router)();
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
var eventRoutes = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use(import_express4.default.json());
app.use(import_express4.default.urlencoded({ extended: true }));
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
var app_default = app;

// src/server.ts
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
