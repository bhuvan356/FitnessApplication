import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// Better Auth core + admin + twoFactor tables
// Row Level Security (RLS) is enabled on EVERY table with no permissive
// anon/authenticated policies (default-deny for direct Supabase PostgREST
// access). All app queries run server-side through Drizzle with Better Auth
// session checks, userId scoping, and server-side admin role checks.
// ============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  // Admin plugin fields
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  // Two-Factor plugin field
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  // DPDPA explicit privacy & terms consent audit fields
  privacyConsentAcceptedAt: timestamp("privacy_consent_accepted_at"),
  privacyConsentVersion: text("privacy_consent_version"),
}).enableRLS();

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Admin plugin field
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
).enableRLS();

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
).enableRLS();

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
).enableRLS();

export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until"),
  },
  (table) => [
    index("twoFactor_secret_idx").on(table.secret),
    index("twoFactor_userId_idx").on(table.userId),
  ]
).enableRLS();

// ============================================================================
// Fitness application domain tables
// ============================================================================

export const mealTypeEnum = pgEnum("meal_type", [
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
]);

export const healthProfile = pgTable("health_profile", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  age: integer("age"),
  gender: text("gender"),
  heightCm: numeric("height_cm", { precision: 5, scale: 1 }),
  currentWeightKg: numeric("current_weight_kg", { precision: 5, scale: 2 }),
  targetWeightKg: numeric("target_weight_kg", { precision: 5, scale: 2 }),
  activityLevel: text("activity_level"),
  goal: text("goal"),
  dailyCalorieTarget: integer("daily_calorie_target"),
  dailyProteinTargetG: integer("daily_protein_target_g"),
  dailyCarbsTargetG: integer("daily_carbs_target_g"),
  dailyFatTargetG: integer("daily_fat_target_g"),
  medicalNotes: text("medical_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
}).enableRLS();

// Admin-managed food library (users can search via server endpoint, cannot browse or edit)
export const foodItem = pgTable(
  "food_item",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    brand: text("brand"),
    servingSize: numeric("serving_size", { precision: 7, scale: 2 }).notNull(),
    servingUnit: text("serving_unit").notNull().default("g"),
    calories: numeric("calories", { precision: 7, scale: 2 }).notNull(),
    proteinG: numeric("protein_g", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    carbsG: numeric("carbs_g", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    fatG: numeric("fat_g", { precision: 6, scale: 2 }).notNull().default("0"),
    fiberG: numeric("fiber_g", { precision: 6, scale: 2 }).default("0"),
    category: text("category"),
    isActive: boolean("is_active").default(true).notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("food_item_name_idx").on(table.name)]
).enableRLS();

// Admin-managed exercise library (users can search via server endpoint, cannot browse or edit)
export const exercise = pgTable(
  "exercise",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    muscleGroup: text("muscle_group").notNull(),
    secondaryMuscles: text("secondary_muscles"),
    equipment: text("equipment"),
    instructions: text("instructions"),
    isActive: boolean("is_active").default(true).notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("exercise_name_idx").on(table.name),
    index("exercise_muscle_group_idx").on(table.muscleGroup),
  ]
).enableRLS();

// User food logs (breakfast, lunch, dinner, snacks) with snapshot values
export const foodLog = pgTable(
  "food_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    foodItemId: uuid("food_item_id").references(() => foodItem.id, {
      onDelete: "set null",
    }),
    loggedDate: date("logged_date").notNull(),
    mealType: mealTypeEnum("meal_type").notNull(),
    foodName: text("food_name").notNull(),
    servings: numeric("servings", { precision: 6, scale: 2 })
      .notNull()
      .default("1"),
    calories: numeric("calories", { precision: 7, scale: 2 }).notNull(),
    proteinG: numeric("protein_g", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    carbsG: numeric("carbs_g", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    fatG: numeric("fat_g", { precision: 6, scale: 2 }).notNull().default("0"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("food_log_user_date_idx").on(table.userId, table.loggedDate)]
).enableRLS();

// User workout sessions grouped by calendar date
export const workoutSession = pgTable(
  "workout_session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    loggedDate: date("logged_date").notNull(),
    title: text("title"),
    durationMinutes: integer("duration_minutes"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("workout_session_user_date_idx").on(table.userId, table.loggedDate),
  ]
).enableRLS();

// Individual workout sets (sets, reps, weight) with exercise snapshot
export const workoutSet = pgTable(
  "workout_set",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workoutSessionId: uuid("workout_session_id")
      .notNull()
      .references(() => workoutSession.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").references(() => exercise.id, {
      onDelete: "set null",
    }),
    exerciseName: text("exercise_name").notNull(),
    setNumber: integer("set_number").notNull(),
    reps: integer("reps").notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 })
      .notNull()
      .default("0"),
    rpe: numeric("rpe", { precision: 3, scale: 1 }),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("workout_set_session_set_idx").on(
      table.workoutSessionId,
      table.setNumber
    ),
    index("workout_set_user_exercise_idx").on(table.userId, table.exerciseId),
    index("workout_set_user_exercise_name_idx").on(
      table.userId,
      table.exerciseName
    ),
  ]
).enableRLS();

// ============================================================================
// Subscriptions, webhook idempotency, and admin/system audit log
// All tables have RLS enabled with default-deny for direct Supabase PostgREST
// so users can never modify their own role, dates, or billing tokens.
// ============================================================================

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "inactive",
  "active",
  "cancelled",
  "expired",
  "refunded",
]);

export const subscriptionSourceEnum = pgEnum("subscription_source", [
  "payment",
  "manual",
]);

export const subscription = pgTable(
  "subscription",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    status: subscriptionStatusEnum("status").notNull().default("inactive"),
    startsAt: timestamp("starts_at"),
    expiresAt: timestamp("expires_at"),
    source: subscriptionSourceEnum("source").notNull().default("payment"),
    planCode: text("plan_code"),
    provider: text("provider"),
    providerPaymentId: text("provider_payment_id"),
    providerSubscriptionId: text("provider_subscription_id"),
    // Server-side encrypted billing token (AES-256-GCM). Never logged or sent to browser.
    billingTokenEncrypted: text("billing_token_encrypted"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("subscription_status_expires_idx").on(table.status, table.expiresAt),
    index("subscription_provider_payment_idx").on(table.providerPaymentId),
    index("subscription_provider_sub_idx").on(table.providerSubscriptionId),
  ]
).enableRLS();

export const webhookEvent = pgTable(
  "webhook_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull().unique(),
    eventType: text("event_type").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status").notNull().default("processed"),
    processedAt: timestamp("processed_at").defaultNow().notNull(),
  },
  (table) => [index("webhook_event_provider_idx").on(table.provider)]
).enableRLS();

export const subscriptionAuditLog = pgTable(
  "subscription_audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetUserId: text("target_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorLabel: text("actor_label").notNull(),
    action: text("action").notNull(),
    oldValue: text("old_value").notNull(),
    newValue: text("new_value").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("subscription_audit_target_idx").on(
      table.targetUserId,
      table.createdAt
    ),
  ]
).enableRLS();

// ============================================================================
// Trainer-client relationships (invite/accept + granular medical notes consent),
// assigned workouts, scoped messaging, and bodyweight tracking.
// All tables have RLS enabled with default-deny for direct Supabase PostgREST.
// ============================================================================

export const trainerClientStatusEnum = pgEnum("trainer_client_status", [
  "pending",
  "active",
  "revoked",
]);

export const trainerClient = pgTable(
  "trainer_client",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trainerId: text("trainer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: trainerClientStatusEnum("status").notNull().default("pending"),
    // Explicit client choice (DPDPA S.6); server defaults false until client opts in
    shareMedicalNotes: boolean("share_medical_notes").notNull().default(false),
    shareMedicalNotesUpdatedAt: timestamp("share_medical_notes_updated_at"),
    invitedAt: timestamp("invited_at").defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at"),
    revokedAt: timestamp("revoked_at"),
    revokedByUserId: text("revoked_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("trainer_client_pair_uidx").on(table.trainerId, table.clientId),
    index("trainer_client_trainer_status_idx").on(table.trainerId, table.status),
    index("trainer_client_client_status_idx").on(table.clientId, table.status),
  ]
).enableRLS();

export const assignedWorkout = pgTable(
  "assigned_workout",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trainerId: text("trainer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    scheduledDate: date("scheduled_date"),
    notes: text("notes"),
    // JSON array of { exerciseId?, exerciseName, sets, reps, targetWeightKg?, notes? }
    exercisesJson: text("exercises_json").notNull(),
    // JSON array of client-logged actual { exerciseId?, exerciseName, sets, reps, actualWeightKg?, notes? }
    actualExercisesJson: text("actual_exercises_json"),
    isCompleted: boolean("is_completed").notNull().default(false),
    loggedSessionId: uuid("logged_session_id").references(
      () => workoutSession.id,
      { onDelete: "set null" }
    ),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("assigned_workout_client_date_idx").on(
      table.clientId,
      table.scheduledDate
    ),
    index("assigned_workout_trainer_client_idx").on(
      table.trainerId,
      table.clientId
    ),
  ]
).enableRLS();

export const assignedDiet = pgTable(
  "assigned_diet",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trainerId: text("trainer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    scheduledDate: date("scheduled_date"),
    notes: text("notes"),
    // JSON array of assigned { foodItemId?, mealType, foodName, assignedGrams, per100g?, servings?, calories, proteinG, carbsG, fatG }
    itemsJson: text("items_json").notNull(),
    // JSON array of client-logged actual { foodItemId?, mealType, foodName, actualGrams, calories, proteinG, carbsG, fatG }
    actualItemsJson: text("actual_items_json"),
    isCompleted: boolean("is_completed").notNull().default(false),
    // JSON array of food_log IDs auto-inserted when client marks this plan completed
    loggedFoodIdsJson: text("logged_food_ids_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("assigned_diet_client_date_idx").on(
      table.clientId,
      table.scheduledDate
    ),
    index("assigned_diet_trainer_client_idx").on(
      table.trainerId,
      table.clientId
    ),
  ]
).enableRLS();

export const message = pgTable(
  "message",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trainerId: text("trainer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    senderUserId: text("sender_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("message_thread_created_idx").on(
      table.trainerId,
      table.clientId,
      table.createdAt
    ),
  ]
).enableRLS();

export const bodyWeightLog = pgTable(
  "body_weight_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    loggedDate: date("logged_date").notNull(),
    weightKg: numeric("weight_kg", { precision: 5, scale: 2 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("body_weight_log_user_date_idx").on(table.userId, table.loggedDate),
  ]
).enableRLS();
