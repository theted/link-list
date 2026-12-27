// The container and nginx expect 8080 on every interface; both can be set for local runs
export const port = Number(process.env.PORT) || 8080;
export const host = process.env.HOST || "0.0.0.0";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`The ${name} environment variable must be defined`);
  }
  return value;
};

export const authSecret = required("AUTH_SECRET");
// The same id the frontend is built with; locally one .env serves both
export const googleClientId = process.env.GOOGLE_CLIENT_ID || required("VITE_AUTH_ID");
