import 'dotenv/config';
import { buildApp } from "./app";
import { loadEnv } from "./config/env";

const env = loadEnv();
const port = env.PORT;

buildApp()
  .then(app => app.listen({ port, host: "0.0.0.0" }))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
