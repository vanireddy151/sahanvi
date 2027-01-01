// Runs the website against the demo API (start that first: Backend, npm run demo).
import { spawn } from "node:child_process";

spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", process.env.PORT || "3111"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_API_BASE_URL: "http://localhost:5055" }
});
