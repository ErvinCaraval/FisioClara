import { expect, prueba } from "./playwright-api.js";

prueba("admin setup link keeps its token out of the URL and sends it in the OAuth start request", async ({ page }) => {
  const setupToken = "s".repeat(43);
  let requestStart = null;
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authenticated: false, configured: true })
    })
  );
  await page.route("**/api/auth/google", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    requestStart = route.request();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=test"
      })
    });
  });
  await page.route("https://accounts.google.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Google sign-in</title>" })
  );

  await page.goto(`/admin#setup=${setupToken}`);
  const activationLink = page.getByRole("link", { name: "Activar administración con Google" });
  await expect(activationLink).toBeVisible();
  await expect(page).toHaveURL(/\/admin$/);

  await activationLink.click();
  await expect(page).toHaveURL("https://accounts.google.com/o/oauth2/v2/auth?state=test");
  expect(requestStart).not.toBeNull();
  expect(requestStart.url()).not.toContain(setupToken);
  expect(requestStart.postDataJSON()).toMatchObject({
    returnTo: "/admin",
    setupToken
  });
});
