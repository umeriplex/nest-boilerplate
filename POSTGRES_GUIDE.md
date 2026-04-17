# PostgreSQL Quick Guide

A short, practical reference for working with PostgreSQL on your Mac.

---

## Start / Stop PostgreSQL

```bash
# Start (runs in background, auto-starts on reboot)
brew services start postgresql@16

# Stop
brew services stop postgresql@16

# Restart
brew services restart postgresql@16

# Check if running
brew services list | grep postgresql
```

---

## Database Management

```bash
# Create a new database
createdb my_database

# Delete (drop) a database — ⚠️ PERMANENT, all data lost
dropdb my_database

# List all databases
psql -l

# Open interactive shell for a specific database
psql -d nest_boilerplate
```

### Inside the `psql` shell

```sql
-- List all databases
\l

-- Switch to another database
\c other_database

-- List all tables
\dt

-- See table structure (columns, types)
\d users

-- View all data in a table
SELECT * FROM users;

-- Insert a row manually
INSERT INTO users ("firstName", "lastName", email, password, role)
VALUES ('John', 'Doe', 'john@test.com', 'hashed_pw', 'user');

-- Update a row
UPDATE users SET "firstName" = 'Jane' WHERE email = 'john@test.com';

-- Delete a row
DELETE FROM users WHERE email = 'john@test.com';

-- Delete ALL rows (keep table structure)
TRUNCATE TABLE users;

-- Drop (delete) an entire table — ⚠️ PERMANENT
DROP TABLE users;

-- Exit psql
\q
```

---

## Can I Use One Database for Multiple Projects?

**Yes, but don't.** Here's why:

| Approach | Pros | Cons |
|---|---|---|
| **One DB per project** (recommended) | Clean separation, no conflicts, safe to drop/reset | Uses a few extra MB (negligible) |
| **Shared DB** | Fewer databases to manage | Table name collisions, migrations from one project can break another, messy |

**Best practice:** Always create a separate database per project.

```bash
createdb project_a
createdb project_b
createdb project_c
```

Each project's `.env` points to its own `DB_NAME`. They all share the same PostgreSQL server — just different databases inside it. No extra memory or disk cost worth worrying about.

---

## Do Tables Auto-Create?

**Yes, in development.** Because of this setting in `database.config.ts`:

```typescript
synchronize: configService.get<string>('NODE_ENV') !== 'production',
```

- `NODE_ENV=development` → `synchronize: true` → TypeORM **auto-creates/updates** tables from your entities
- `NODE_ENV=production` → `synchronize: false` → Tables are **never** auto-modified (you use migrations)

---

## Flow: Adding a New Feature / Module

Example: Adding a `Products` module.

### Step 1: Create the entity

```typescript
// src/modules/products/product.entity.ts
@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;
}
```

### Step 2: Create DTOs

```typescript
// src/modules/products/dto/create-product.dto.ts
export class CreateProductDto {
  @ApiProperty({ example: 'MacBook Pro' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 1999.99 })
  @IsNumber()
  price: number;
}
```

### Step 3: Create service, controller, module (standard NestJS)

### Step 4: Import in `app.module.ts`

```typescript
imports: [
  // ...existing modules
  ProductsModule,
],
```

### Step 5: Run the app

```bash
npm run start:dev
```

**That's it.** TypeORM sees the new `Product` entity and auto-creates the `products` table in your database. No manual SQL needed in development.

---

## Flow: Updating an Existing Table Schema

Example: Adding a `description` column to the `products` table.

### In Development (simple)

Just edit the entity file:

```typescript
// product.entity.ts — add the new column
@Column({ nullable: true })
description: string;
```

Save. The dev server (`npm run start:dev`) auto-restarts and TypeORM auto-adds the column. Done.

### In Production (use migrations)

**Never rely on `synchronize` in production** — it can silently drop columns/data.

#### Step 1: Make your entity change

```typescript
@Column({ nullable: true })
description: string;
```

#### Step 2: Generate a migration

```bash
npm run migration:generate -- src/migrations/AddDescriptionToProducts
```

This creates a file like `src/migrations/1713360000000-AddDescriptionToProducts.ts` with:

```typescript
export class AddDescriptionToProducts1713360000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" ADD "description" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "description"`);
  }
}
```

- `up()` = apply the change
- `down()` = undo the change (rollback)

#### Step 3: Run the migration

```bash
npm run migration:run
```

#### Step 4: Made a mistake? Rollback

```bash
npm run migration:revert
```

---

## Quick Reference

| Task | Development | Production |
|---|---|---|
| New table (new entity) | Auto-created on app start | Generate + run migration |
| Add/rename column | Edit entity → auto-synced | Generate + run migration |
| Delete column | Remove from entity → auto-synced | Generate + run migration |
| Drop table | Remove entity → auto-synced | Write manual migration |
| Seed test data | Use psql or TablePlus | Use a seed script |

---

## Common Gotchas

1. **"relation does not exist"** → Table wasn't created. Check that your entity is in `src/modules/**/` and the module is imported in `app.module.ts`.

2. **"duplicate key value violates unique constraint"** → You're inserting a duplicate email (or other unique column). The `AllExceptionsFilter` handles this automatically and returns a clean 400 error.

3. **Column changes not reflected** → Restart the dev server. If still stuck, drop the database and recreate it (`dropdb nest_boilerplate && createdb nest_boilerplate`).

4. **Never use `synchronize: true` in production** → It can drop columns with data. Always use migrations.

---

## Production Deployment (e.g. Digital Ocean)

In production, `synchronize` is `false` — tables are **never** auto-created. You manage everything through migrations.

### First-Time Deployment

#### 1. Set up PostgreSQL on Digital Ocean
- Go to Digital Ocean → **Databases** → **Create Database Cluster** → choose PostgreSQL
- You'll get credentials like:
  ```
  DB_HOST=db-xxx.ondigitalocean.com
  DB_PORT=25060
  DB_USERNAME=doadmin
  DB_PASSWORD=abc123xyz
  DB_NAME=defaultdb
  DB_SSL=true
  ```

#### 2. Set your production `.env` on the server
```
NODE_ENV=production
DB_HOST=db-xxx.ondigitalocean.com
DB_PORT=25060
DB_USERNAME=doadmin
DB_PASSWORD=abc123xyz
DB_NAME=defaultdb
DB_SSL=true
```

#### 3. Build, migrate, then start
```bash
npm run build
npm run migration:run    # ← Creates all tables
npm start                # ← App starts, tables already exist
```

### Every Time You Add/Change a Table

**On your local machine (development):**

```bash
# 1. Make your entity changes (add column, new entity, etc.)

# 2. Generate a migration
npm run migration:generate -- src/migrations/AddProductsTable

# 3. Commit the migration file to git
git add .
git commit -m "add products table migration"
git push
```

**On Digital Ocean (production):**

```bash
# 4. Pull the new code
git pull

# 5. Build
npm run build

# 6. Run the new migration — applies your table changes
npm run migration:run

# 7. Restart the app
npm start
```

### Summary

| Environment | How tables are managed | Command |
|---|---|---|
| **Local (dev)** | Auto-created by `synchronize: true` | Just `npm run start:dev` |
| **Production** | Manually via migrations | `npm run migration:run` before `npm start` |

Migration files (`src/migrations/*.ts`) are committed to git, pushed with your code, and run on the server before the app starts. This ensures no data loss from accidental column drops.
