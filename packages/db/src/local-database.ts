/** The local database from docker-compose.yml, used when DATABASE_URL is not set. */
export const LOCAL_DATABASE_URL = 'postgresql://amplify:amplify@localhost:5432/amplify';

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? LOCAL_DATABASE_URL;
}
