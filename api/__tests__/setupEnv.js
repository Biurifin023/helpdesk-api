process.env.JWT_SECRET ??= "test-secret-helpdesk";
process.env.JWT_EXPIRES_IN ??= "1h";
process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5433/helpdesk?schema=public";
