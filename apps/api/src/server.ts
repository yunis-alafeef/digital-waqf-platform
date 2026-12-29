import { env } from "./env.js";
import { createApp } from "./app.js";

export { createApp };

if (process.env.VITEST !== "true") {
  createApp().listen(env.API_PORT, () => console.log(`Waqf API (${env.DATA_SOURCE}) → http://localhost:${env.API_PORT}/api/v1`));
}
