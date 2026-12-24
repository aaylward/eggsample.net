import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: "http://127.0.0.1:8765", trace: "retain-on-failure" },
  webServer: {
    command: "python3 -m http.server 8765 --bind 127.0.0.1",
    url: "http://127.0.0.1:8765",
    stderr: "ignore",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "desktop chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "desktop safari", use: { ...devices["Desktop Safari"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "iphone landscape", use: { ...devices["iPhone 15 landscape"] } },
  ],
});
